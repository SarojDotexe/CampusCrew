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
    return found
      ? {
          id: String(found._id),
          name: found.name,
          role: found.role,
          avatar: found.profilePicture?.url || '',
        }
      : null;
  };

  let clientId = '';
  let clientName = 'Client';
  let clientAvatar = '';
  let freelancerId = '';
  let freelancerName = 'Freelancer';
  let freelancerAvatar = '';

  if (isPopOrder) {
    clientId = String(c.orderId.clientId);
    freelancerId = String(c.orderId.freelancerId);
    const clientInfo = getUserInfo(clientId);
    const freelancerInfo = getUserInfo(freelancerId);
    clientName = clientInfo?.name || 'Client';
    clientAvatar = clientInfo?.avatar || '';
    freelancerName = freelancerInfo?.name || 'Freelancer';
    freelancerAvatar = freelancerInfo?.avatar || '';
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
    clientAvatar = clientParticipant?.profilePicture?.url || '';
    freelancerName = freelancerParticipant?.name || 'Freelancer';
    freelancerAvatar = freelancerParticipant?.profilePicture?.url || '';
  }

  return {
    id: String(c._id || c.id),
    orderId: isPopOrder ? String(c.orderId._id) : String(c.orderId),
    taskId: isPopTask ? String(c.taskId._id) : String(c.taskId),
    taskTitle: isPopTask ? c.taskId.title : c.taskTitle || 'Student Project',
    participants: participantsArr.map((p) => String(p?._id || p)),
    clientId,
    clientName,
    clientAvatar,
    freelancerId,
    freelancerName,
    freelancerAvatar,
    lastMessage: c.lastMessage || '',
    lastMessageAt: c.lastMessageAt || c.updatedAt,
    updatedAt: c.lastMessageAt || c.updatedAt,
    unreadCount: Number(c.unreadCount || 0),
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
    senderAvatar: isPopSender ? m.senderId.profilePicture?.url || '' : '',
    receiverId: String(m.receiverId),
    message: m.message || '',
    text: m.message || '',
    attachments,
    attachment: attachments[0] || null,
    readAt: m.readAt || null,
    createdAt: m.createdAt,
  };
}
