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

const TASK_POPULATE_FIELDS =
  'title description deadline budget status category clientId isPhysicalRequired pickupPoint.locationName pickupPoint.city pickupPoint.state pickupPoint.pinCode';
const FREELANCER_POPULATE_FIELDS =
  'name collegeName programEnrolled academicYear rating completedJobs profilePicture';

function makeParticipantKey(idA, idB) {
  return [String(idA), String(idB)].sort().join('_');
}

function canRunQuery(fn) {
  return mongoose.connection.readyState === 1 || typeof fn?.mock === 'object';
}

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

async function activateOrderAndConversation({
  proposal,
  task,
  finalPricePaise,
  welcomeText,
  sessionOpt,
}) {
  const financials = commissionService.calculateOrderFinancials(finalPricePaise);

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

  let conversation = null;
  if (canRunQuery(Conversation.findOne)) {
    conversation = await Conversation.findOne({ proposalId: proposal._id }, null, sessionOpt);
  }

  const now = new Date();
  if (conversation) {
    conversation = await Conversation.findByIdAndUpdate(
      conversation._id,
      {
        $set: {
          orderId: createdOrder._id,
          conversationType: 'order',
          lastMessage: welcomeText,
          lastMessageAt: now,
        },
      },
      { new: true, ...sessionOpt }
    );
  } else {
    const convDocs = await Conversation.create(
      [
        {
          conversationType: 'order',
          orderId: createdOrder._id,
          proposalId: proposal._id,
          taskId: task._id,
          participants: [task.clientId, proposal.freelancerId],
          participantKey: makeParticipantKey(task.clientId, proposal.freelancerId),
          lastMessage: welcomeText,
          lastMessageAt: now,
        },
      ],
      sessionOpt
    );
    conversation = Array.isArray(convDocs) ? convDocs[0] : convDocs;
  }

  const createdMsgs = await Message.create(
    [
      {
        conversationId: conversation._id,
        senderId: task.clientId,
        receiverId: proposal.freelancerId,
        message: welcomeText,
      },
    ],
    sessionOpt
  );
  const createdMessage = Array.isArray(createdMsgs) ? createdMsgs[0] : createdMsgs;

  return {
    createdOrder,
    conversationId: String(conversation._id),
    welcomeMessage: toMessageDTO(createdMessage),
  };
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

    if (task.moderationStatus === 'hidden' || task.moderationStatus === 'removed') {
      throw new AppError('This task is no longer available for proposals.', 400, 'TASK_UNAVAILABLE');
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
        agreementStatus: 'None',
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

  async acceptProposal(proposalId, clientId, { agreedPriceRupees } = {}) {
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

    if (proposal.agreementStatus === 'Pending Freelancer Confirmation') {
      throw new AppError(
        'This proposal is already awaiting freelancer confirmation.',
        409,
        'CONFIRMATION_ALREADY_PENDING'
      );
    }

    const finalPricePaise =
      agreedPriceRupees !== undefined
        ? rupeesToPaise(agreedPriceRupees)
        : proposal.proposedPrice;
    const negotiatedPricePaise =
      finalPricePaise !== proposal.proposedPrice ? finalPricePaise : null;

    const now = new Date();

    // Physical tasks require mutual confirmation before revealing full pickup details
    if (task.isPhysicalRequired) {
      return withOptionalTransaction(async (session) => {
        const sessionOpt = session ? { session } : {};

        const lockedTask = await Task.findOneAndUpdate(
          {
            _id: task._id,
            status: 'Open',
            acceptedProposalId: null,
          },
          {
            $set: {
              acceptedProposalId: proposal._id,
            },
          },
          { new: true, ...sessionOpt }
        );

        if (!lockedTask) {
          throw new AppError(
            'A proposal has already been selected or this task is closed.',
            409,
            'TASK_ALREADY_AWARDED'
          );
        }

        const pendingProposal = await Proposal.findByIdAndUpdate(
          proposal._id,
          {
            $set: {
              agreementStatus: 'Pending Freelancer Confirmation',
              negotiatedPrice: negotiatedPricePaise,
              clientConfirmedAt: now,
              freelancerSeenAt: null,
            },
          },
          { new: true, ...sessionOpt }
        );

        let conversationId = null;
        if (canRunQuery(Conversation.findOne)) {
          const existingConv = await Conversation.findOne({ proposalId: proposal._id }, null, sessionOpt);
          if (existingConv) conversationId = String(existingConv._id);
        }

        return {
          requiresFreelancerConfirmation: true,
          proposal: { ...toProposalDTO(pendingProposal), taskTitle: task.title },
          order: null,
          conversationId,
          welcomeMessage: null,
        };
      });
    }

    // Online tasks keep immediate acceptance and order activation
    return withOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};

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

      const acceptedProposal = await Proposal.findByIdAndUpdate(
        proposal._id,
        {
          $set: {
            status: 'Accepted',
            agreementStatus: 'Confirmed',
            negotiatedPrice: negotiatedPricePaise,
            clientConfirmedAt: now,
            freelancerConfirmedAt: now,
            agreedAt: now,
          },
        },
        { new: true, ...sessionOpt }
      );

      await Proposal.updateMany(
        {
          taskId: task._id,
          _id: { $ne: proposal._id },
          status: 'Pending',
        },
        { $set: { status: 'Rejected' } },
        sessionOpt
      );

      const welcomeText = `Proposal accepted for "${task.title}". Collaborating directly on CampusCrew.`;
      const { createdOrder, conversationId, welcomeMessage } = await activateOrderAndConversation({
        proposal,
        task,
        finalPricePaise,
        welcomeText,
        sessionOpt,
      });

      return {
        requiresFreelancerConfirmation: false,
        proposal: { ...toProposalDTO(acceptedProposal), taskTitle: task.title },
        order: { ...toOrderDTO(createdOrder), taskTitle: task.title },
        conversationId,
        welcomeMessage,
      };
    });
  },

  async confirmAgreement(proposalId, freelancerId) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) {
      throw new AppError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
    }

    if (String(proposal.freelancerId) !== String(freelancerId)) {
      throw new AppError('Only the assigned freelancer can confirm this agreement.', 403, 'FORBIDDEN');
    }

    if (proposal.agreementStatus !== 'Pending Freelancer Confirmation') {
      throw new AppError(
        'This proposal does not have a pending agreement request.',
        400,
        'NO_PENDING_AGREEMENT'
      );
    }

    const task = await Task.findById(proposal.taskId);
    if (!task) {
      throw new AppError('Associated task not found.', 404, 'TASK_NOT_FOUND');
    }

    const now = new Date();
    const finalPricePaise = proposal.negotiatedPrice ?? proposal.proposedPrice;

    return withOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};

      const confirmedProposal = await Proposal.findOneAndUpdate(
        {
          _id: proposal._id,
          status: 'Pending',
          agreementStatus: 'Pending Freelancer Confirmation',
        },
        {
          $set: {
            status: 'Accepted',
            agreementStatus: 'Confirmed',
            freelancerConfirmedAt: now,
            agreedAt: now,
            freelancerSeenAt: now,
          },
        },
        { new: true, ...sessionOpt }
      );

      if (!confirmedProposal) {
        throw new AppError('Agreement status changed concurrently.', 409, 'AGREEMENT_CONFLICT');
      }

      const activeTask = await Task.findOneAndUpdate(
        {
          _id: task._id,
          status: 'Open',
          acceptedProposalId: proposal._id,
        },
        {
          $set: {
            status: 'In Progress',
          },
        },
        { new: true, ...sessionOpt }
      );

      if (!activeTask) {
        throw new AppError(
          'Task lock is no longer valid for this agreement.',
          409,
          'TASK_ALREADY_AWARDED'
        );
      }

      await Proposal.updateMany(
        {
          taskId: task._id,
          _id: { $ne: proposal._id },
          status: 'Pending',
        },
        { $set: { status: 'Rejected' } },
        sessionOpt
      );

      const welcomeText = `Mutual agreement confirmed for "${task.title}". Order and pickup coordination are now active.`;
      const { createdOrder, conversationId, welcomeMessage } = await activateOrderAndConversation({
        proposal,
        task,
        finalPricePaise,
        welcomeText,
        sessionOpt,
      });

      return {
        proposal: { ...toProposalDTO(confirmedProposal), taskTitle: task.title },
        order: { ...toOrderDTO(createdOrder), taskTitle: task.title },
        conversationId,
        welcomeMessage,
      };
    });
  },

  async declineAgreement(proposalId, freelancerId) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) {
      throw new AppError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
    }

    if (String(proposal.freelancerId) !== String(freelancerId)) {
      throw new AppError('Only the assigned freelancer can decline this agreement.', 403, 'FORBIDDEN');
    }

    if (proposal.agreementStatus !== 'Pending Freelancer Confirmation') {
      throw new AppError(
        'This proposal does not have a pending agreement request.',
        400,
        'NO_PENDING_AGREEMENT'
      );
    }

    const task = await Task.findById(proposal.taskId);
    if (!task) {
      throw new AppError('Associated task not found.', 404, 'TASK_NOT_FOUND');
    }

    return withOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};

      const declinedProposal = await Proposal.findOneAndUpdate(
        {
          _id: proposal._id,
          agreementStatus: 'Pending Freelancer Confirmation',
        },
        {
          $set: {
            status: 'Rejected',
            agreementStatus: 'Declined',
            freelancerSeenAt: new Date(),
          },
        },
        { new: true, ...sessionOpt }
      );

      if (!declinedProposal) {
        throw new AppError('Agreement status changed concurrently.', 409, 'AGREEMENT_CONFLICT');
      }

      await Task.findOneAndUpdate(
        {
          _id: task._id,
          status: 'Open',
          acceptedProposalId: proposal._id,
        },
        { $set: { acceptedProposalId: null } },
        sessionOpt
      );

      return {
        proposal: { ...toProposalDTO(declinedProposal), taskTitle: task.title },
        clientId: String(task.clientId),
      };
    });
  },

  async markAcceptedProposalsSeen(freelancerId) {
    if (mongoose.connection.readyState === 1 || typeof Proposal.updateMany?.mock === 'object') {
      await Proposal.updateMany(
        {
          freelancerId,
          $or: [
            { status: 'Accepted', freelancerSeenAt: null },
            { agreementStatus: 'Pending Freelancer Confirmation', freelancerSeenAt: null },
          ],
        },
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

    if (proposal.agreementStatus === 'Pending Freelancer Confirmation') {
      await Task.findOneAndUpdate(
        { _id: task._id, status: 'Open', acceptedProposalId: proposal._id },
        { $set: { acceptedProposalId: null } }
      );
      proposal.agreementStatus = 'Declined';
    }

    proposal.status = 'Rejected';
    await proposal.save();
    await proposal.populate('taskId', TASK_POPULATE_FIELDS);
    await proposal.populate('freelancerId', FREELANCER_POPULATE_FIELDS);

    return toProposalDTO(proposal);
  },
};
