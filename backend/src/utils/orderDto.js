import { paiseToRupees } from './money.js';

/**
 * Serializes a Mongoose Order document including integer paise snapshot + rupee display estimates.
 */
export function toOrderDTO(orderDoc) {
  if (!orderDoc) return null;
  const o = typeof orderDoc.toObject === 'function' ? orderDoc.toObject() : orderDoc;

  const isPopTask = o.taskId && typeof o.taskId === 'object' && o.taskId.title;
  const isPopClient = o.clientId && typeof o.clientId === 'object' && o.clientId.name;
  const isPopFreelancer = o.freelancerId && typeof o.freelancerId === 'object' && o.freelancerId.name;

  return {
    id: String(o._id || o.id),
    taskId: isPopTask ? String(o.taskId._id) : String(o.taskId),
    taskTitle: isPopTask ? o.taskId.title : o.taskTitle || '',
    category: isPopTask ? o.taskId.category : o.category || '',
    isPhysicalRequired: Boolean(isPopTask && o.taskId.isPhysicalRequired),
    pickupPoint:
      isPopTask && o.taskId.isPhysicalRequired && o.taskId.pickupPoint
        ? {
            locationName: o.taskId.pickupPoint.locationName || '',
            address: o.taskId.pickupPoint.address || '',
            city: o.taskId.pickupPoint.city || '',
            state: o.taskId.pickupPoint.state || '',
            pinCode: o.taskId.pickupPoint.pinCode || '',
            contactPhone: o.taskId.pickupPoint.contactPhone || '',
            instructions: o.taskId.pickupPoint.instructions || '',
            googleMapsUrl: o.taskId.pickupPoint.googleMapsUrl || '',
            coordinates:
              o.taskId.pickupPoint.coordinates &&
              o.taskId.pickupPoint.coordinates.lat != null &&
              o.taskId.pickupPoint.coordinates.lng != null
                ? {
                    lat: o.taskId.pickupPoint.coordinates.lat,
                    lng: o.taskId.pickupPoint.coordinates.lng,
                  }
                : null,
          }
        : null,
    proposalId: String(o.proposalId),
    clientId: isPopClient ? String(o.clientId._id) : String(o.clientId),
    clientName: isPopClient ? o.clientId.name : o.clientName || '',
    clientAvatar: isPopClient ? o.clientId.profilePicture?.url || '' : '',
    freelancerId: isPopFreelancer ? String(o.freelancerId._id) : String(o.freelancerId),
    freelancerName: isPopFreelancer ? o.freelancerId.name : o.freelancerName || '',
    freelancerAvatar: isPopFreelancer ? o.freelancerId.profilePicture?.url || '' : '',
    // Canonical integer paise fields
    agreedPricePaise: o.agreedPrice,
    currency: o.currency || 'INR',
    commissionRate: o.commissionRate,
    platformCommissionPaise: o.platformCommission,
    freelancerEarningsPaise: o.freelancerEarnings,
    // Rupee display helpers (clearly estimates; no real payments active)
    agreedPrice: paiseToRupees(o.agreedPrice),
    platformCommission: paiseToRupees(o.platformCommission),
    freelancerEarnings: paiseToRupees(o.freelancerEarnings),
    paymentStatus: o.paymentStatus || 'NOT_REQUIRED',
    payoutStatus: o.payoutStatus || 'NOT_STARTED',
    paymentProvider: o.paymentProvider || null,
    paymentReference: o.paymentReference || null,
    isEstimate: o.paymentStatus === 'NOT_REQUIRED',
    orderStatus: o.orderStatus,
    status: o.orderStatus,
    submittedFiles: Array.isArray(o.submittedFiles) ? o.submittedFiles : [],
    deliveryMessage: o.deliveryMessage || '',
    submission: o.deliveryMessage
      ? {
          message: o.deliveryMessage,
          files: Array.isArray(o.submittedFiles) ? o.submittedFiles : [],
          submittedAt: o.updatedAt,
        }
      : null,
    isReviewed: Boolean(o.clientReviewed || o.isReviewed),
    clientReviewed: Boolean(o.clientReviewed || o.isReviewed),
    clientReviewedAt: o.clientReviewedAt || null,
    freelancerReviewed: Boolean(o.freelancerReviewed),
    freelancerReviewedAt: o.freelancerReviewedAt || null,
    reviewWindowExpiresAt: o.reviewWindowExpiresAt || null,
    reviewsRevealedAt: o.reviewsRevealedAt || null,
    ...(o.reviewSummary ? { reviewSummary: o.reviewSummary } : {}),
    ...(o.review ? { review: o.review } : {}),
    completedAt: o.completedAt || null,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}
