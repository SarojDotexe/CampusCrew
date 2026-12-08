/**
 * Serializes a Mongoose Review document with safe client summary and optional task title.
 */
export function toReviewDTO(reviewDoc) {
  if (!reviewDoc) return null;
  const r = typeof reviewDoc.toObject === 'function' ? reviewDoc.toObject() : reviewDoc;

  const isPopClient = r.clientId && typeof r.clientId === 'object' && r.clientId.name;
  const isPopOrder = r.orderId && typeof r.orderId === 'object';
  const taskTitle =
    isPopOrder && r.orderId.taskId && typeof r.orderId.taskId === 'object'
      ? r.orderId.taskId.title
      : r.taskTitle || '';

  return {
    id: String(r._id || r.id),
    orderId: isPopOrder ? String(r.orderId._id) : String(r.orderId),
    taskTitle,
    clientId: isPopClient ? String(r.clientId._id) : String(r.clientId),
    clientName: isPopClient ? r.clientId.name : r.clientName || 'Student Client',
    clientCollege: isPopClient ? r.clientId.collegeName || '' : r.clientCollege || '',
    freelancerId: String(r.freelancerId),
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt,
  };
}
