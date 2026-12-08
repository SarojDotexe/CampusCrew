/**
 * Serializes Conversation and Message Mongoose documents into clean API DTOs.
 */
export function toConversationDTO(convDoc) {
  if (!convDoc) return null;
  const c = typeof convDoc.toObject === 'function' ? convDoc.toObject() : convDoc;

  const isPopTask = c.taskId && typeof c.taskId === 'object' && c.taskId.title;
  const isPopOrder = c.orderId && typeof c.orderId === 'object' && c.orderId.clientId;
  const participantsArr = Array.isArray(c.participants) ? c.participants : [];

  const getUserInfo = (targetId) => {
    const found = participantsArr.find(
      (p) => typeof p === 'object' && p.name && String(p._id) === String(targetId)
    );
    return found ? { id: String(found._id), name: found.name, role: found.role } : null;
  };

  let clientId = '';
  let clientName = 'Client';
  let freelancerId = '';
  let freelancerName = 'Freelancer';

  if (isPopOrder) {
    clientId = String(c.orderId.clientId);
    freelancerId = String(c.orderId.freelancerId);
    clientName = getUserInfo(clientId)?.name || 'Client';
    freelancerName = getUserInfo(freelancerId)?.name || 'Freelancer';
  } else {
    const clientParticipant = participantsArr.find((p) => typeof p === 'object' && p.role === 'client');
    const freelancerParticipant = participantsArr.find(
      (p) => typeof p === 'object' && p.role === 'freelancer'
    );
    clientId = clientParticipant ? String(clientParticipant._id) : String(participantsArr[0] || '');
    freelancerId = freelancerParticipant
      ? String(freelancerParticipant._id)
      : String(participantsArr[1] || '');
    clientName = clientParticipant?.name || 'Client';
    freelancerName = freelancerParticipant?.name || 'Freelancer';
  }

  return {
    id: String(c._id || c.id),
    orderId: isPopOrder ? String(c.orderId._id) : String(c.orderId),
    taskId: isPopTask ? String(c.taskId._id) : String(c.taskId),
    taskTitle: isPopTask ? c.taskId.title : c.taskTitle || 'Student Project',
    participants: participantsArr.map((p) => String(p?._id || p)),
    clientId,
    clientName,
    freelancerId,
    freelancerName,
    lastMessage: c.lastMessage || '',
    lastMessageAt: c.lastMessageAt || c.updatedAt,
    updatedAt: c.lastMessageAt || c.updatedAt,
  };
}

export function toMessageDTO(msgDoc) {
  if (!msgDoc) return null;
  const m = typeof msgDoc.toObject === 'function' ? msgDoc.toObject() : msgDoc;
  const isPopSender = m.senderId && typeof m.senderId === 'object' && m.senderId.name;
  const attachments = Array.isArray(m.attachments) ? m.attachments : [];

  return {
    id: String(m._id || m.id),
    conversationId: String(m.conversationId),
    senderId: isPopSender ? String(m.senderId._id) : String(m.senderId),
    senderName: isPopSender ? m.senderId.name : m.senderName || '',
    receiverId: String(m.receiverId),
    message: m.message || '',
    text: m.message || '',
    attachments,
    attachment: attachments[0] || null,
    createdAt: m.createdAt,
  };
}
