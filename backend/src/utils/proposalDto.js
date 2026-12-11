import { paiseToRupees } from './money.js';

/**
 * Serializes a Mongoose Proposal document (with optional populated taskId & freelancerId).
 */
export function toProposalDTO(proposalDoc) {
  if (!proposalDoc) return null;
  const p = typeof proposalDoc.toObject === 'function' ? proposalDoc.toObject() : proposalDoc;

  const isPopTask = p.taskId && typeof p.taskId === 'object' && p.taskId.title;
  const isPopFreelancer = p.freelancerId && typeof p.freelancerId === 'object' && p.freelancerId.name;

  return {
    id: String(p._id || p.id),
    taskId: isPopTask ? String(p.taskId._id) : String(p.taskId),
    taskTitle: isPopTask ? p.taskId.title : undefined,
    taskBudget: isPopTask && p.taskId.budget ? paiseToRupees(p.taskId.budget) : undefined,
    taskBudgetPaise: isPopTask ? p.taskId.budget : undefined,
    taskStatus: isPopTask ? p.taskId.status : undefined,
    taskCategory: isPopTask ? p.taskId.category : undefined,
    freelancerId: isPopFreelancer ? String(p.freelancerId._id) : String(p.freelancerId),
    freelancerName: isPopFreelancer ? p.freelancerId.name : undefined,
    freelancerAvatar: isPopFreelancer ? p.freelancerId.profilePicture?.url || '' : undefined,
    freelancerCollege: isPopFreelancer ? p.freelancerId.collegeName || '' : undefined,
    freelancerProgram: isPopFreelancer ? p.freelancerId.programEnrolled || '' : undefined,
    freelancerYear: isPopFreelancer ? p.freelancerId.academicYear || '' : undefined,
    freelancerRating: isPopFreelancer ? p.freelancerId.rating?.average ?? 0 : undefined,
    freelancerCompleted: isPopFreelancer ? p.freelancerId.completedJobs ?? 0 : undefined,
    proposedPricePaise: p.proposedPrice,
    proposedPrice: paiseToRupees(p.proposedPrice),
    estimatedDelivery: p.estimatedDelivery,
    deliveryDays: p.estimatedDelivery,
    coverMessage: p.coverMessage,
    status: p.status,
    freelancerSeenAt: p.freelancerSeenAt || null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
