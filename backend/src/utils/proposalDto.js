import { paiseToRupees } from './money.js';

/**
 * Serializes a Mongoose Proposal document (with optional populated taskId & freelancerId).
 * Only safe approximate pickupPreview fields are exposed before mutual confirmation.
 */
export function toProposalDTO(proposalDoc) {
  if (!proposalDoc) return null;
  const p = typeof proposalDoc.toObject === 'function' ? proposalDoc.toObject() : proposalDoc;

  const isPopTask = p.taskId && typeof p.taskId === 'object' && p.taskId.title;
  const isPopFreelancer = p.freelancerId && typeof p.freelancerId === 'object' && p.freelancerId.name;

  const isPhysicalRequired = Boolean(isPopTask && p.taskId.isPhysicalRequired);
  const rawPickup = isPopTask && p.taskId.pickupPoint ? p.taskId.pickupPoint : null;
  const taskPickupPreview =
    isPhysicalRequired && rawPickup
      ? {
          locationName: rawPickup.locationName || '',
          city: rawPickup.city || '',
          state: rawPickup.state || '',
          pinCode: rawPickup.pinCode || '',
        }
      : null;

  const hasNegotiated = p.negotiatedPrice !== null && p.negotiatedPrice !== undefined;
  const effectivePricePaise = hasNegotiated ? p.negotiatedPrice : p.proposedPrice;

  return {
    id: String(p._id || p.id),
    taskId: isPopTask ? String(p.taskId._id) : String(p.taskId),
    taskTitle: isPopTask ? p.taskId.title : undefined,
    taskDescription: isPopTask ? p.taskId.description : undefined,
    taskDeadline: isPopTask ? p.taskId.deadline : undefined,
    taskBudget: isPopTask && p.taskId.budget ? paiseToRupees(p.taskId.budget) : undefined,
    taskBudgetPaise: isPopTask ? p.taskId.budget : undefined,
    taskStatus: isPopTask ? p.taskId.status : undefined,
    taskCategory: isPopTask ? p.taskId.category : undefined,
    taskIsPhysicalRequired: isPhysicalRequired,
    taskPickupPreview,
    clientId: isPopTask && p.taskId.clientId ? String(p.taskId.clientId) : undefined,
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
    negotiatedPricePaise: hasNegotiated ? p.negotiatedPrice : null,
    negotiatedPrice: hasNegotiated ? paiseToRupees(p.negotiatedPrice) : null,
    agreedPricePaise: effectivePricePaise,
    agreedPrice: paiseToRupees(effectivePricePaise),
    estimatedDelivery: p.estimatedDelivery,
    deliveryDays: p.estimatedDelivery,
    coverMessage: p.coverMessage,
    status: p.status,
    agreementStatus: p.agreementStatus || 'None',
    clientConfirmedAt: p.clientConfirmedAt || null,
    freelancerConfirmedAt: p.freelancerConfirmedAt || null,
    agreedAt: p.agreedAt || null,
    freelancerSeenAt: p.freelancerSeenAt || null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
