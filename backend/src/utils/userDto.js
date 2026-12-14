/**
 * Serializes a Mongoose User document into a safe public/session DTO.
 * Never includes passwordHash and keeps both canonical and existing frontend field names.
 */
export function toUserDTO(userDoc) {
  if (!userDoc) return null;
  const user = typeof userDoc.toObject === 'function' ? userDoc.toObject() : userDoc;
  const id = String(user._id || user.id);

  const dist = user.rating?.distribution || {};
  const ratingDistribution = {
    5: Number(dist[5] ?? dist['5'] ?? 0),
    4: Number(dist[4] ?? dist['4'] ?? 0),
    3: Number(dist[3] ?? dist['3'] ?? 0),
    2: Number(dist[2] ?? dist['2'] ?? 0),
    1: Number(dist[1] ?? dist['1'] ?? 0),
  };
  const categoryAverages =
    user.rating?.categoryAverages && typeof user.rating.categoryAverages === 'object'
      ? { ...user.rating.categoryAverages }
      : {};
  const ratingAverage = user.rating?.average ?? 0;
  const ratingCount = user.rating?.count ?? 0;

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
    ratingAvg: ratingAverage,
    ratingCount,
    ratingDistribution,
    categoryAverages,
    rating: {
      average: ratingAverage,
      count: ratingCount,
      distribution: ratingDistribution,
      categoryAverages,
    },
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
