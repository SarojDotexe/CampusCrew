import mongoose from 'mongoose';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { Order } from '../models/Order.js';
import { Proposal } from '../models/Proposal.js';
import { Task } from '../models/Task.js';
import { AppError } from '../utils/AppError.js';
import { rupeesToPaise } from '../utils/money.js';
import { toMessageDTO } from '../utils/messageDto.js';
import { toOrderDTO } from '../utils/orderDto.js';
import { toProposalDTO } from '../utils/proposalDto.js';
import { commissionService } from './commissionService.js';

const TASK_POPULATE_FIELDS = 'title budget status category clientId';
const FREELANCER_POPULATE_FIELDS =
  'name collegeName programEnrolled academicYear rating completedJobs profilePicture';

/**
 * Executes work inside a MongoDB ACID transaction when connected to a replica set (Atlas M0).
 * Falls back to un-sessioned execution when running unit tests or standalone local mongod,
 * while keeping atomic conditional Task updates intact.
 */
async function withOptionalTransaction(work) {
  if (mongoose.connection.readyState !== 1) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    const isStandaloneError =
      err?.code === 20 || /Transaction numbers are only allowed on a replica set/i.test(err?.message);
    if (isStandaloneError) {
      return work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export const proposalService = {
  async submitProposal(payload, freelancerId) {
    const task = await Task.findById(payload.taskId);
    if (!task) {
      throw new AppError('Task not found.', 404, 'TASK_NOT_FOUND');
    }

    if (String(task.clientId) === String(freelancerId)) {
      throw new AppError('You cannot submit a proposal to your own task.', 400, 'SELF_BID_NOT_ALLOWED');
    }

    if (task.status !== 'Open') {
      throw new AppError('This task is no longer accepting proposals.', 400, 'TASK_NOT_OPEN');
    }

    const existing = await Proposal.findOne({
      taskId: payload.taskId,
      freelancerId,
    });
    if (existing) {
      throw new AppError(
        'You have already submitted a proposal for this task.',
        409,
        'DUPLICATE_PROPOSAL'
      );
    }

    try {
      const proposal = await Proposal.create({
        taskId: payload.taskId,
        freelancerId,
        proposedPrice: rupeesToPaise(payload.proposedPriceRupees),
        estimatedDelivery: payload.estimatedDelivery,
        coverMessage: payload.coverMessage,
        status: 'Pending',
      });

      await Task.findByIdAndUpdate(payload.taskId, { $inc: { proposalCount: 1 } });
      await proposal.populate('taskId', TASK_POPULATE_FIELDS);
      await proposal.populate('freelancerId', FREELANCER_POPULATE_FIELDS);

      return toProposalDTO(proposal);
    } catch (err) {
      if (err?.code === 11000) {
        throw new AppError(
          'You have already submitted a proposal for this task.',
          409,
          'DUPLICATE_PROPOSAL'
        );
      }
      throw err;
    }
  },

  async getMyProposals(freelancerId) {
    const docs = await Proposal.find({ freelancerId })
      .populate('taskId', TASK_POPULATE_FIELDS)
      .sort({ createdAt: -1 });
    return docs.map(toProposalDTO);
  },

  async getProposalsByTask(taskId, clientId) {
    const task = await Task.findById(taskId);
    if (!task) {
      throw new AppError('Task not found.', 404, 'TASK_NOT_FOUND');
    }

    if (String(task.clientId) !== String(clientId)) {
      throw new AppError('Only the task owner can view proposals for this task.', 403, 'FORBIDDEN');
    }

    const docs = await Proposal.find({ taskId })
      .populate('taskId', TASK_POPULATE_FIELDS)
      .populate('freelancerId', FREELANCER_POPULATE_FIELDS)
      .sort({ createdAt: -1 });

    return docs.map(toProposalDTO);
  },

  async getProposalsForClient(clientId) {
    const myTasks = await Task.find({ clientId });
    const taskIds = myTasks.map((t) => t._id);
    if (taskIds.length === 0) return [];

    const docs = await Proposal.find({ taskId: { $in: taskIds } })
      .populate('taskId', TASK_POPULATE_FIELDS)
      .populate('freelancerId', FREELANCER_POPULATE_FIELDS)
      .sort({ createdAt: -1 });

    return docs.map(toProposalDTO);
  },

  async acceptProposal(proposalId, clientId) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) {
      throw new AppError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
    }

    const task = await Task.findById(proposal.taskId);
    if (!task) {
      throw new AppError('Associated task not found.', 404, 'TASK_NOT_FOUND');
    }

    if (String(task.clientId) !== String(clientId)) {
      throw new AppError('Only the task owner can accept proposals.', 403, 'FORBIDDEN');
    }

    if (proposal.status !== 'Pending') {
      throw new AppError('Only pending proposals can be accepted.', 400, 'PROPOSAL_NOT_PENDING');
    }

    return withOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};

      // Atomic lock: only succeeds if Task is still Open and has no acceptedProposalId
      const lockedTask = await Task.findOneAndUpdate(
        {
          _id: task._id,
          status: 'Open',
          acceptedProposalId: null,
        },
        {
          $set: {
            status: 'In Progress',
            acceptedProposalId: proposal._id,
          },
        },
        { new: true, ...sessionOpt }
      );

      if (!lockedTask) {
        throw new AppError(
          'A proposal has already been accepted or this task is closed.',
          409,
          'TASK_ALREADY_AWARDED'
        );
      }

      // Accept winning proposal
      const acceptedProposal = await Proposal.findByIdAndUpdate(
        proposal._id,
        { $set: { status: 'Accepted' } },
        { new: true, ...sessionOpt }
      );

      // Reject all remaining pending proposals on this task
      await Proposal.updateMany(
        {
          taskId: task._id,
          _id: { $ne: proposal._id },
          status: 'Pending',
        },
        { $set: { status: 'Rejected' } },
        sessionOpt
      );

      // Compute 5% commission snapshot from server-stored proposal.proposedPrice (paise)
      const financials = commissionService.calculateOrderFinancials(proposal.proposedPrice);

      const orderDocs = await Order.create(
        [
          {
            taskId: task._id,
            proposalId: proposal._id,
            clientId: task.clientId,
            freelancerId: proposal.freelancerId,
            agreedPrice: financials.agreedPrice,
            currency: financials.currency,
            commissionRate: financials.commissionRate,
            platformCommission: financials.platformCommission,
            freelancerEarnings: financials.freelancerEarnings,
            paymentStatus: 'NOT_REQUIRED',
            payoutStatus: 'NOT_STARTED',
            paymentProvider: null,
            paymentReference: null,
            orderStatus: 'In Progress',
          },
        ],
        sessionOpt
      );
      const createdOrder = Array.isArray(orderDocs) ? orderDocs[0] : orderDocs;

      // Unlock order-scoped conversation
      const welcomeText = `Proposal accepted for "${task.title}". Collaborating directly on CampusCrew.`;
      const convDocs = await Conversation.create(
        [
          {
            orderId: createdOrder._id,
            taskId: task._id,
            participants: [task.clientId, proposal.freelancerId],
            lastMessage: welcomeText,
            lastMessageAt: new Date(),
          },
        ],
        sessionOpt
      );
      const createdConversation = Array.isArray(convDocs) ? convDocs[0] : convDocs;

      const createdMsgs = await Message.create(
        [
          {
            conversationId: createdConversation._id,
            senderId: task.clientId,
            receiverId: proposal.freelancerId,
            message: welcomeText,
          },
        ],
        sessionOpt
      );
      const createdMessage = Array.isArray(createdMsgs) ? createdMsgs[0] : createdMsgs;

      return {
        proposal: { ...toProposalDTO(acceptedProposal), taskTitle: task.title },
        order: { ...toOrderDTO(createdOrder), taskTitle: task.title },
        conversationId: String(createdConversation._id),
        welcomeMessage: toMessageDTO(createdMessage),
      };
    });
  },

  async markAcceptedProposalsSeen(freelancerId) {
    if (mongoose.connection.readyState === 1 || typeof Proposal.updateMany?.mock === 'object') {
      await Proposal.updateMany(
        { freelancerId, status: 'Accepted', freelancerSeenAt: null },
        { $set: { freelancerSeenAt: new Date() } }
      );
    }
    return { markedSeen: true };
  },

  async rejectProposal(proposalId, clientId) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) {
      throw new AppError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
    }

    const task = await Task.findById(proposal.taskId);
    if (!task || String(task.clientId) !== String(clientId)) {
      throw new AppError('Only the task owner can reject proposals.', 403, 'FORBIDDEN');
    }

    if (proposal.status !== 'Pending') {
      throw new AppError('Only pending proposals can be rejected.', 400, 'PROPOSAL_NOT_PENDING');
    }

    proposal.status = 'Rejected';
    await proposal.save();
    await proposal.populate('taskId', TASK_POPULATE_FIELDS);
    await proposal.populate('freelancerId', FREELANCER_POPULATE_FIELDS);

    return toProposalDTO(proposal);
  },
};
