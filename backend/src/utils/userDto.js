/**
 * Serializes a Mongoose User document into a safe public/session DTO.
 * Never includes passwordHash and keeps both canonical and existing frontend field names.
 */
export function toUserDTO(userDoc) {
  if (!userDoc) return null;
  const user = typeof userDoc.toObject === 'function' ? userDoc.toObject() : userDoc;
  const id = String(user._id || user.id);

  return {
    id,
    name: user.name,
    fullName: user.name,
    email: user.email,
    role: user.role,
    collegeName: user.collegeName || '',
    college: user.collegeName || '',
    programEnrolled: user.programEnrolled || '',
    program: user.programEnrolled || '',
    academicYear: user.academicYear || '',
    skills: Array.isArray(user.skills) ? user.skills : [],
    bio: user.bio || '',
    avatar: user.profilePicture?.url || '',
    profilePicture: user.profilePicture || { url: '', publicId: '' },
    portfolio: Array.isArray(user.portfolio) ? user.portfolio : [],
    ratingAvg: user.rating?.average ?? 0,
    ratingCount: user.rating?.count ?? 0,
    rating: user.rating || { average: 0, count: 0 },
    completedProjects: user.completedJobs ?? 0,
    completedJobs: user.completedJobs ?? 0,
    hasAcknowledgedChatSafety: Boolean(user.hasAcknowledgedChatSafety),
    chatSafetyAcknowledgedAt: user.chatSafetyAcknowledgedAt || null,
    createdAt: user.createdAt,
  };
}

/**
 * Public-safe freelancer DTO (omits private email address).
 */
export function toPublicFreelancerDTO(userDoc) {
  const full = toUserDTO(userDoc);
  if (!full) return null;
  const {
    email: _omitted,
    hasAcknowledgedChatSafety: _ackOmitted,
    chatSafetyAcknowledgedAt: _ackAtOmitted,
    ...publicProfile
  } = full;
  return publicProfile;
}
