import { PROPOSAL_STATUSES, TASK_STATUSES, USER_ROLES } from '../utils/constants';
import { getDb, saveDb } from './mockDb';

// Future Express integration:
// import api from './api';

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Proposal service enforcing CampusCrew business rules in localStorage mockDb:
 * - No self-bidding on own task
 * - No duplicate proposals per (taskId, freelancerId)
 * - Only task owner can accept/reject
 * - Only one proposal accepted per task (auto-rejects others + creates Order & Conversation)
 */
export const proposalService = {
  async getByFreelancerAndTask(freelancerId, taskId) {
    await delay(100);
    if (!freelancerId) return null;
    const db = getDb();
    return (
      db.proposals.find((p) => p.freelancerId === freelancerId && p.taskId === taskId) || null
    );
  },

  async submitProposal({ taskId, proposedPrice, deliveryDays, coverMessage }, currentUser) {
    await delay(300);
    if (!currentUser) throw new Error('Please log in to submit a proposal.');
    if (currentUser.role !== USER_ROLES.FREELANCER) {
      throw new Error('Only student freelancers can submit proposals.');
    }

    const db = getDb();
    const taskIndex = db.tasks.findIndex((t) => t.id === taskId);
    if (taskIndex === -1) throw new Error('Task not found.');

    const task = db.tasks[taskIndex];
    if (task.clientId === currentUser.id) {
      throw new Error('You cannot submit a proposal to your own task.');
    }
    if (task.status !== TASK_STATUSES.OPEN) {
      throw new Error('This task is no longer accepting proposals.');
    }

    const duplicate = db.proposals.some(
      (p) => p.taskId === taskId && p.freelancerId === currentUser.id
    );
    if (duplicate) {
      throw new Error('You have already submitted a proposal for this task.');
    }

    const newProposal = {
      id: `prop_${Date.now()}`,
      taskId,
      freelancerId: currentUser.id,
      freelancerName: currentUser.fullName,
      freelancerCollege: currentUser.college || 'University Student',
      freelancerRating: currentUser.ratingAvg || 0,
      proposedPrice: Number(proposedPrice),
      deliveryDays: Number(deliveryDays),
      coverMessage: coverMessage.trim(),
      status: PROPOSAL_STATUSES.PENDING,
      createdAt: new Date().toISOString(),
    };

    const nextTasks = [...db.tasks];
    nextTasks[taskIndex] = {
      ...task,
      proposalCount: (task.proposalCount || 0) + 1,
    };

    saveDb({
      ...db,
      tasks: nextTasks,
      proposals: [newProposal, ...db.proposals],
    });

    return newProposal;
  },

  async getProposalsByFreelancer(freelancerId) {
    await delay(150);
    const db = getDb();
    return db.proposals
      .filter((p) => p.freelancerId === freelancerId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((proposal) => {
        const task = db.tasks.find((t) => t.id === proposal.taskId);
        return {
          ...proposal,
          taskTitle: task?.title || 'Student Task',
          taskBudget: task?.budget || proposal.proposedPrice,
          taskStatus: task?.status || 'Open',
          taskCategory: task?.category || '',
          clientName: task?.clientName || 'Student Client',
        };
      });
  },

  async getProposalsForClient(clientId) {
    await delay(150);
    const db = getDb();
    const clientTasks = db.tasks.filter((t) => t.clientId === clientId);
    const taskMap = new Map(clientTasks.map((t) => [t.id, t]));

    return db.proposals
      .filter((p) => taskMap.has(p.taskId))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((proposal) => {
        const task = taskMap.get(proposal.taskId);
        const freelancer = db.users.find((u) => u.id === proposal.freelancerId);
        return {
          ...proposal,
          taskTitle: task?.title || 'Student Task',
          taskBudget: task?.budget || proposal.proposedPrice,
          taskStatus: task?.status || 'Open',
          taskCategory: task?.category || '',
          freelancerProgram: freelancer?.program || '',
          freelancerYear: freelancer?.academicYear || '',
          freelancerCompleted: freelancer?.completedProjects ?? 0,
          freelancerRating: freelancer?.ratingAvg ?? proposal.freelancerRating ?? 0,
        };
      });
  },

  async acceptProposal(proposalId, currentUser) {
    await delay(300);
    const db = getDb();
    const proposal = db.proposals.find((p) => p.id === proposalId);
    if (!proposal) throw new Error('Proposal not found.');

    const taskIndex = db.tasks.findIndex((t) => t.id === proposal.taskId);
    if (taskIndex === -1) throw new Error('Associated task not found.');
    const task = db.tasks[taskIndex];

    if (task.clientId !== currentUser?.id) {
      throw new Error('Only the task owner can accept proposals.');
    }
    if (task.status !== TASK_STATUSES.OPEN) {
      throw new Error('A proposal has already been accepted or this task is closed.');
    }

    const alreadyAccepted = db.proposals.some(
      (p) => p.taskId === task.id && p.status === PROPOSAL_STATUSES.ACCEPTED
    );
    if (alreadyAccepted) {
      throw new Error('Only one proposal can be accepted per task.');
    }

    // 1. Accept winning proposal and reject all other pending proposals for the same task
    const nextProposals = db.proposals.map((p) => {
      if (p.taskId !== task.id) return p;
      if (p.id === proposalId) {
        return { ...p, status: PROPOSAL_STATUSES.ACCEPTED };
      }
      return p.status === PROPOSAL_STATUSES.PENDING
        ? { ...p, status: PROPOSAL_STATUSES.REJECTED }
        : p;
    });

    // 2. Update task status to In Progress
    const nextTasks = [...db.tasks];
    nextTasks[taskIndex] = {
      ...task,
      status: TASK_STATUSES.IN_PROGRESS,
      acceptedProposalId: proposalId,
    };

    // 3. Automatically create an Order
    const now = new Date().toISOString();
    const newOrder = {
      id: `ord_${Date.now()}`,
      taskId: task.id,
      taskTitle: task.title,
      category: task.category,
      clientId: task.clientId,
      clientName: task.clientName,
      freelancerId: proposal.freelancerId,
      freelancerName: proposal.freelancerName,
      proposalId: proposal.id,
      agreedPrice: Number(proposal.proposedPrice),
      deliveryDays: Number(proposal.deliveryDays),
      status: 'In Progress',
      submission: null,
      isReviewed: false,
      createdAt: now,
    };

    // 4. Create initial conversation so messaging unlocks immediately
    const newConversation = {
      id: `conv_${Date.now()}`,
      orderId: newOrder.id,
      taskId: task.id,
      taskTitle: task.title,
      participants: [task.clientId, proposal.freelancerId],
      clientId: task.clientId,
      clientName: task.clientName,
      freelancerId: proposal.freelancerId,
      freelancerName: proposal.freelancerName,
      lastMessage: `Order started for "${task.title}"`,
      updatedAt: now,
    };

    const welcomeMessage = {
      id: `msg_${Date.now()}`,
      conversationId: newConversation.id,
      senderId: task.clientId,
      senderName: task.clientName,
      text: `Hi ${proposal.freelancerName}, I accepted your proposal (${proposal.deliveryDays} days, ₹${proposal.proposedPrice}). Looking forward to working together!`,
      createdAt: now,
    };

    saveDb({
      ...db,
      tasks: nextTasks,
      proposals: nextProposals,
      orders: [newOrder, ...db.orders],
      conversations: [newConversation, ...db.conversations],
      messages: [...db.messages, welcomeMessage],
    });

    return { order: newOrder, conversation: newConversation };
  },

  async rejectProposal(proposalId, currentUser) {
    await delay(200);
    const db = getDb();
    const idx = db.proposals.findIndex((p) => p.id === proposalId);
    if (idx === -1) throw new Error('Proposal not found.');

    const proposal = db.proposals[idx];
    const task = db.tasks.find((t) => t.id === proposal.taskId);
    if (!task || task.clientId !== currentUser?.id) {
      throw new Error('Only the task owner can reject proposals.');
    }
    if (proposal.status !== PROPOSAL_STATUSES.PENDING) {
      throw new Error('Only pending proposals can be rejected.');
    }

    const nextProposals = [...db.proposals];
    nextProposals[idx] = { ...proposal, status: PROPOSAL_STATUSES.REJECTED };

    saveDb({ ...db, proposals: nextProposals });
    return nextProposals[idx];
  },
};
