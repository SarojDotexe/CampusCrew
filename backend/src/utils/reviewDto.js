/**
 * Serializes a Mongoose Review document with safe reviewer/reviewee summary and task context.
 * Private feedback is unconditionally omitted.
 */
export function toReviewDTO(reviewDoc) {
  if (!reviewDoc) return null;
  const r = typeof reviewDoc.toObject === 'function' ? reviewDoc.toObject() : { ...reviewDoc };

  // Unconditional defense-in-depth strip of platform-only private feedback & internal moderation metadata
  delete r.privateFeedback;
  delete r.moderationReason;
  delete r.moderatedBy;

  const reviewerRole = r.reviewerRole || 'client';
  const isPopReviewer = r.reviewerId && typeof r.reviewerId === 'object' && r.reviewerId.name;
  const isPopClient = r.clientId && typeof r.clientId === 'object' && r.clientId.name;
  const isPopFreelancer = r.freelancerId && typeof r.freelancerId === 'object' && r.freelancerId.name;
  const isPopOrder = r.orderId && typeof r.orderId === 'object';
  const isPopTaskDirect = r.taskId && typeof r.taskId === 'object' && r.taskId.title;

  const popTask =
    (isPopOrder && r.orderId.taskId && typeof r.orderId.taskId === 'object'
      ? r.orderId.taskId
      : null) || (isPopTaskDirect ? r.taskId : null);

  const fallbackReviewerObj = reviewerRole === 'freelancer' ? isPopFreelancer : isPopClient;
  const reviewerObj = isPopReviewer ? r.reviewerId : fallbackReviewerObj ? (reviewerRole === 'freelancer' ? r.freelancerId : r.clientId) : null;

  const reviewerId = reviewerObj
    ? String(reviewerObj._id)
    : String(r.reviewerId || (reviewerRole === 'freelancer' ? r.freelancerId : r.clientId) || '');
  const revieweeId =
    r.revieweeId && typeof r.revieweeId === 'object'
      ? String(r.revieweeId._id)
      : String(r.revieweeId || (reviewerRole === 'freelancer' ? r.clientId?._id || r.clientId : r.freelancerId?._id || r.freelancerId) || '');

  const reviewerName = reviewerObj?.name || (reviewerRole === 'client' ? r.clientName || 'Student Client' : 'Student Freelancer');
  const reviewerCollege = reviewerObj?.collegeName || (reviewerRole === 'client' ? r.clientCollege || '' : '');
  const reviewerAvatar = reviewerObj?.profilePicture?.url || '';

  const overallRating = Number(r.overallRating ?? r.rating ?? 0);

  let categoryRatings = null;
  if (r.categoryRatings && typeof r.categoryRatings === 'object') {
    const cleaned = {};
    for (const [key, val] of Object.entries(r.categoryRatings)) {
      if (typeof val === 'number' && val >= 1 && val <= 5) {
        cleaned[key] = val;
      }
    }
    if (Object.keys(cleaned).length > 0) {
      categoryRatings = cleaned;
    }
  }

  return {
    id: String(r._id || r.id),
    orderId: isPopOrder ? String(r.orderId._id) : String(r.orderId),
    taskId: popTask ? String(popTask._id) : r.taskId ? String(r.taskId) : '',
    taskTitle: popTask ? popTask.title : r.taskTitle || '',
    taskCategory: popTask ? popTask.category || '' : '',
    taskIsPhysicalRequired: Boolean(popTask && popTask.isPhysicalRequired),
    reviewerId,
    revieweeId,
    reviewerRole,
    reviewerName,
    reviewerCollege,
    reviewerAvatar,
    // Legacy client/freelancer aliases for existing UI consumers
    clientId: isPopClient ? String(r.clientId._id) : String(r.clientId || ''),
    clientName: reviewerRole === 'client' ? reviewerName : isPopClient ? r.clientId.name : '',
    clientCollege: reviewerRole === 'client' ? reviewerCollege : isPopClient ? r.clientId.collegeName || '' : '',
    freelancerId: isPopFreelancer ? String(r.freelancerId._id) : String(r.freelancerId || ''),
    rating: overallRating,
    overallRating,
    categoryRatings,
    tags: Array.isArray(r.tags) ? r.tags : [],
    comment: r.comment || '',
    visibilityStatus: r.visibilityStatus || 'published',
    revealReason: r.revealReason || (r.visibilityStatus ? null : 'legacy'),
    submittedAt: r.submittedAt || r.createdAt,
    publishedAt: r.publishedAt || (r.visibilityStatus ? null : r.createdAt),
    editCount: Number(r.editCount || 0),
    lastEditedAt: r.lastEditedAt || null,
    createdAt: r.createdAt,
  };
}
