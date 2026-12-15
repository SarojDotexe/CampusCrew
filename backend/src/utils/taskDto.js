import { paiseToRupees } from './money.js';

/**
 * Serializes a Mongoose Task document (with optional populated clientId)
 * into a clean API DTO. Full pickup address/phone are stripped unless explicitly authorized.
 */
export function toTaskDTO(taskDoc, { includePickupDetails = false } = {}) {
  if (!taskDoc) return null;
  const task = typeof taskDoc.toObject === 'function' ? taskDoc.toObject() : taskDoc;

  const isPopulatedClient =
    task.clientId && typeof task.clientId === 'object' && task.clientId.name;

  const clientId = isPopulatedClient ? String(task.clientId._id) : String(task.clientId);
  const clientAvatar = isPopulatedClient
    ? task.clientId.profilePicture?.url || ''
    : task.clientAvatar || '';

  const clientRatingAvg = isPopulatedClient
    ? task.clientId.rating?.average ?? 0
    : task.clientRatingAvg ?? 0;
  const clientRatingCount = isPopulatedClient
    ? task.clientId.rating?.count ?? 0
    : task.clientRatingCount ?? 0;
  const clientCompletedProjects = isPopulatedClient
    ? task.clientId.completedJobs ?? 0
    : task.clientCompletedProjects ?? 0;

  const clientProfile = isPopulatedClient
    ? {
        id: clientId,
        fullName: task.clientId.name,
        avatar: clientAvatar,
        college: task.clientId.collegeName || '',
        program: task.clientId.programEnrolled || '',
        academicYear: task.clientId.academicYear || '',
        bio: task.clientId.bio || '',
        ratingAvg: clientRatingAvg,
        ratingCount: clientRatingCount,
        completedProjects: clientCompletedProjects,
      }
    : undefined;

  const isPhysicalRequired = Boolean(task.isPhysicalRequired);
  const rawPickup = task.pickupPoint && typeof task.pickupPoint === 'object' ? task.pickupPoint : null;

  const pickupPreview =
    isPhysicalRequired && rawPickup
      ? {
          locationName: rawPickup.locationName || '',
          city: rawPickup.city || '',
          state: rawPickup.state || '',
          pinCode: rawPickup.pinCode || '',
        }
      : null;

  const pickupPoint =
    isPhysicalRequired && includePickupDetails && rawPickup
      ? {
          locationName: rawPickup.locationName || '',
          address: rawPickup.address || '',
          city: rawPickup.city || '',
          state: rawPickup.state || '',
          pinCode: rawPickup.pinCode || '',
          contactPhone: rawPickup.contactPhone || '',
          instructions: rawPickup.instructions || '',
          googleMapsUrl: rawPickup.googleMapsUrl || '',
          coordinates:
            rawPickup.coordinates &&
            rawPickup.coordinates.lat != null &&
            rawPickup.coordinates.lng != null
              ? { lat: rawPickup.coordinates.lat, lng: rawPickup.coordinates.lng }
              : null,
        }
      : null;

  return {
    id: String(task._id || task.id),
    clientId,
    clientName: isPopulatedClient ? task.clientId.name : task.clientName || 'Student Client',
    clientAvatar,
    clientCollege: isPopulatedClient
      ? task.clientId.collegeName || ''
      : task.clientCollege || '',
    clientRatingAvg,
    clientRatingCount,
    clientCompletedProjects,
    ...(clientProfile ? { clientProfile } : {}),
    title: task.title,
    description: task.description,
    category: task.category,
    requiredSkills: Array.isArray(task.requiredSkills) ? task.requiredSkills : [],
    budgetPaise: task.budget,
    budget: paiseToRupees(task.budget),
    currency: 'INR',
    deadline: task.deadline,
    attachments: Array.isArray(task.attachments) ? task.attachments : [],
    status: task.status,
    moderationStatus: task.moderationStatus || 'visible',
    proposalCount: task.proposalCount ?? 0,
    acceptedProposalId: task.acceptedProposalId ? String(task.acceptedProposalId) : null,
    isPhysicalRequired,
    pickupPreview,
    pickupPoint,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}
