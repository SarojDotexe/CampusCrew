import { paiseToRupees } from './money.js';

/**
 * Serializes a Mongoose Task document (with optional populated clientId)
 * into a clean API DTO. Stores paise internally while exposing rupee display + paise.
 */
export function toTaskDTO(taskDoc) {
  if (!taskDoc) return null;
  const task = typeof taskDoc.toObject === 'function' ? taskDoc.toObject() : taskDoc;

  const isPopulatedClient =
    task.clientId && typeof task.clientId === 'object' && task.clientId.name;

  const clientId = isPopulatedClient ? String(task.clientId._id) : String(task.clientId);
  const clientProfile = isPopulatedClient
    ? {
        id: clientId,
        fullName: task.clientId.name,
        college: task.clientId.collegeName || '',
        program: task.clientId.programEnrolled || '',
        academicYear: task.clientId.academicYear || '',
        bio: task.clientId.bio || '',
      }
    : undefined;

  return {
    id: String(task._id || task.id),
    clientId,
    clientName: isPopulatedClient ? task.clientId.name : task.clientName || 'Student Client',
    clientCollege: isPopulatedClient
      ? task.clientId.collegeName || ''
      : task.clientCollege || '',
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
    proposalCount: task.proposalCount ?? 0,
    acceptedProposalId: task.acceptedProposalId ? String(task.acceptedProposalId) : null,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}
