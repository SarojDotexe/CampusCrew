import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { Order } from '../models/Order.js';
import { AppError } from '../utils/AppError.js';
import { toConversationDTO, toMessageDTO } from '../utils/messageDto.js';

function isParticipant(participants, userId) {
  return Array.isArray(participants) && participants.some((p) => String(p?._id || p) === String(userId));
}

export const messageService = {
  async getMyConversations(userId) {
    const docs = await Conversation.find({ participants: userId })
      .populate('taskId', 'title')
      .populate('orderId', 'clientId freelancerId orderStatus')
      .populate('participants', 'name role')
      .sort({ lastMessageAt: -1 });

    return docs.map(toConversationDTO);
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
        orderId: order._id,
        taskId: order.taskId,
        participants: [order.clientId, order.freelancerId],
        lastMessage: 'Order conversation started.',
        lastMessageAt: new Date(),
      });
    }

    await conversation.populate('taskId', 'title');
    await conversation.populate('orderId', 'clientId freelancerId orderStatus');
    await conversation.populate('participants', 'name role');

    return toConversationDTO(conversation);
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

    const messages = await Message.find({ conversationId })
      .populate('senderId', 'name')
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

    await created.populate('senderId', 'name');
    return toMessageDTO(created);
  },
};
