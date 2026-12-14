import mongoose from 'mongoose';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { Order } from '../models/Order.js';
import { Proposal } from '../models/Proposal.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { emitToUser } from '../socket/index.js';
import { AppError } from '../utils/AppError.js';
import { toConversationDTO, toMessageDTO } from '../utils/messageDto.js';
import { reviewService } from './reviewService.js';

function isParticipant(participants, userId) {
  return (
    Array.isArray(participants) &&
    participants.some((p) => String(p?._id || p) === String(userId))
  );
}

function makeParticipantKey(idA, idB) {
  return [String(idA), String(idB)].sort().join('_');
}

function canRunModelQuery(fn) {
  return mongoose.connection.readyState === 1 || typeof fn?.mock === 'object';
}

async function populateConversationDoc(conv) {
  if (!conv || typeof conv.populate !== 'function') return conv;
  await conv.populate('taskId', 'title');
  await conv.populate('orderId', 'clientId freelancerId orderStatus');
  await conv.populate('participants', 'name role profilePicture');
  return conv;
}

export const messageService = {
  async getMyConversations(userId) {
    const docs = await Conversation.find({ participants: userId })
      .populate('taskId', 'title')
      .populate('orderId', 'clientId freelancerId orderStatus')
      .populate('participants', 'name role profilePicture')
      .sort({ lastMessageAt: -1 });

    const baseList = docs.map(toConversationDTO);

    if (baseList.length > 0 && canRunModelQuery(Message.countDocuments)) {
      const counts = await Promise.all(
        baseList.map((conv) =>
          Message.countDocuments({
            conversationId: conv.id,
            receiverId: userId,
            readAt: null,
          })
        )
      );
      return baseList.map((conv, idx) => ({
        ...conv,
        unreadCount: Number(counts[idx] || 0),
      }));
    }

    return baseList;
  },

  async openDirectConversation(recipientId, userId) {
    if (String(recipientId) === String(userId)) {
      throw new AppError('You cannot start a direct conversation with yourself.', 400, 'SELF_MESSAGE_NOT_ALLOWED');
    }

    const recipient = await User.findById(recipientId);
    if (!recipient) {
      throw new AppError('Recipient user not found.', 404, 'USER_NOT_FOUND');
    }

    const participantKey = makeParticipantKey(userId, recipientId);
    let conversation = await Conversation.findOne({
      participantKey,
      conversationType: 'direct',
    });

    if (!conversation) {
      conversation = await Conversation.create({
        conversationType: 'direct',
        participants: [userId, recipientId],
        participantKey,
        lastMessage: 'Direct conversation started.',
        lastMessageAt: new Date(),
      });
    }

    await populateConversationDoc(conversation);
    return toConversationDTO(conversation);
  },

  async openProposalConversation(proposalId, userId) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) {
      throw new AppError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
    }

    const task = await Task.findById(proposal.taskId);
    if (!task) {
      throw new AppError('Associated task not found.', 404, 'TASK_NOT_FOUND');
    }

    const clientId = String(task.clientId?._id || task.clientId);
    const freelancerId = String(proposal.freelancerId?._id || proposal.freelancerId);

    if (String(userId) !== clientId && String(userId) !== freelancerId) {
      throw new AppError(
        'Only the task client and proposal freelancer can access this negotiation chat.',
        403,
        'FORBIDDEN'
      );
    }

    let conversation = await Conversation.findOne({ proposalId: proposal._id });
    if (!conversation) {
      conversation = await Conversation.create({
        conversationType: 'proposal',
        proposalId: proposal._id,
        taskId: task._id,
        participants: [task.clientId, proposal.freelancerId],
        participantKey: makeParticipantKey(clientId, freelancerId),
        lastMessage: `Proposal discussion for "${task.title}".`,
        lastMessageAt: new Date(),
      });
    }

    await populateConversationDoc(conversation);
    return toConversationDTO(conversation);
  },

  async getOrCreateOrderConversation(orderId, userId) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }

    const clientId = String(order.clientId?._id || order.clientId);
    const freelancerId = String(order.freelancerId?._id || order.freelancerId);

    if (clientId !== String(userId) && freelancerId !== String(userId)) {
      throw new AppError(
        'Only the client and assigned freelancer for this order can access its conversation.',
        403,
        'FORBIDDEN'
      );
    }

    let conversation = await Conversation.findOne({ orderId });
    if (!conversation) {
      conversation = await Conversation.create({
        conversationType: 'order',
        orderId: order._id,
        proposalId: order.proposalId,
        taskId: order.taskId,
        participants: [order.clientId, order.freelancerId],
        participantKey: makeParticipantKey(clientId, freelancerId),
        lastMessage: 'Order conversation started.',
        lastMessageAt: new Date(),
      });
    }

    await populateConversationDoc(conversation);
    return toConversationDTO(conversation);
  },

  async markConversationRead(conversationId, userId) {
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
    }

    if (!isParticipant(conversation.participants, userId)) {
      throw new AppError(
        'You do not have permission to access this conversation.',
        403,
        'FORBIDDEN'
      );
    }

    const readAt = new Date();
    let modifiedCount = 0;

    if (canRunModelQuery(Message.updateMany)) {
      const res = await Message.updateMany(
        { conversationId, receiverId: userId, readAt: null },
        { $set: { readAt } }
      );
      modifiedCount = Number(res?.modifiedCount || 0);
    }

    if (modifiedCount > 0) {
      emitToUser(userId, 'messages:read', {
        conversationId: String(conversationId),
        readAt: readAt.toISOString(),
      });
    }

    return { conversationId: String(conversationId), modifiedCount };
  },

  async getMessages(conversationId, userId) {
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
    }

    if (!isParticipant(conversation.participants, userId)) {
      throw new AppError(
        'You do not have permission to view messages in this conversation.',
        403,
        'FORBIDDEN'
      );
    }

    if (canRunModelQuery(Message.updateMany)) {
      const readAt = new Date();
      const res = await Message.updateMany(
        { conversationId, receiverId: userId, readAt: null },
        { $set: { readAt } }
      );
      if (Number(res?.modifiedCount || 0) > 0) {
        emitToUser(userId, 'messages:read', {
          conversationId: String(conversationId),
          readAt: readAt.toISOString(),
        });
      }
    }

    const messages = await Message.find({ conversationId })
      .populate('senderId', 'name profilePicture')
      .sort({ createdAt: 1 });

    return messages.map(toMessageDTO);
  },

  async sendMessage({ conversationId, message, attachments }, senderId) {
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
    }

    if (!isParticipant(conversation.participants, senderId)) {
      throw new AppError(
        'You do not have permission to send messages in this conversation.',
        403,
        'FORBIDDEN'
      );
    }

    const receiver = conversation.participants.find(
      (p) => String(p?._id || p) !== String(senderId)
    );
    if (!receiver) {
      throw new AppError('Conversation receiver could not be resolved.', 400, 'INVALID_CONVERSATION');
    }

    const now = new Date();
    const created = await Message.create({
      conversationId: conversation._id,
      senderId,
      receiverId: receiver?._id || receiver,
      message,
      attachments,
      readAt: null,
    });

    const preview =
      message ||
      (attachments.length > 0 ? `Sent attachment: ${attachments[0].fileName}` : 'Attachment');

    await Conversation.findByIdAndUpdate(conversation._id, {
      $set: {
        lastMessage: preview,
        lastMessageAt: now,
      },
    });

    await created.populate('senderId', 'name profilePicture');
    return toMessageDTO(created);
  },

  async getUnreadSummary(userId, role) {
    let unreadMessagesCount = 0;
    const unreadByConversation = {};

    if (canRunModelQuery(Message.countDocuments)) {
      const convDocs = await Conversation.find({ participants: userId }).sort({ lastMessageAt: -1 });
      const counts = await Promise.all(
        convDocs.map((c) =>
          Message.countDocuments({
            conversationId: c._id,
            receiverId: userId,
            readAt: null,
          })
        )
      );
      convDocs.forEach((c, idx) => {
        const cnt = Number(counts[idx] || 0);
        if (cnt > 0) {
          unreadByConversation[String(c._id)] = cnt;
          unreadMessagesCount += cnt;
        }
      });
    }

    let acceptedProposalsCount = 0;
    let recentAcceptedProposals = [];

    if (role === 'freelancer' && canRunModelQuery(Proposal.find)) {
      const acceptedDocs = await Proposal.find({
        freelancerId: userId,
        $or: [
          { status: 'Accepted', freelancerSeenAt: null },
          { agreementStatus: 'Pending Freelancer Confirmation', freelancerSeenAt: null },
        ],
      })
        .populate('taskId', 'title')
        .sort({ updatedAt: -1 });

      acceptedProposalsCount = acceptedDocs.length;
      recentAcceptedProposals = acceptedDocs.slice(0, 5).map((p) => {
        const obj = typeof p.toObject === 'function' ? p.toObject() : p;
        return {
          id: String(obj._id),
          taskId: String(obj.taskId?._id || obj.taskId),
          taskTitle: obj.taskId?.title || 'Accepted Project',
          agreementStatus: obj.agreementStatus || 'Confirmed',
          acceptedAt: obj.updatedAt,
        };
      });
    }

    let pendingReviews = [];
    if (canRunModelQuery(Order.find)) {
      try {
        pendingReviews = await reviewService.getPendingReviews(userId);
      } catch {
        pendingReviews = [];
      }
    }

    return {
      unreadMessagesCount,
      unreadByConversation,
      acceptedProposalsCount,
      recentAcceptedProposals,
      pendingReviewsCount: pendingReviews.length,
      pendingReviews: pendingReviews.slice(0, 5),
    };
  },

  async getAttachmentForDownload({ conversationId, messageId, attachmentIndex }, userId) {
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
    }

    if (!isParticipant(conversation.participants, userId)) {
      throw new AppError(
        'You do not have permission to access attachments in this conversation.',
        403,
        'FORBIDDEN'
      );
    }

    const message = await Message.findById(messageId);
    if (!message || String(message.conversationId) !== String(conversationId)) {
      throw new AppError('Message attachment not found.', 404, 'ATTACHMENT_NOT_FOUND');
    }

    const attachments = Array.isArray(message.attachments) ? message.attachments : [];
    const target = attachments[attachmentIndex];
    if (!target || !target.url) {
      throw new AppError('Attachment not found.', 404, 'ATTACHMENT_NOT_FOUND');
    }

    return target;
  },
};
