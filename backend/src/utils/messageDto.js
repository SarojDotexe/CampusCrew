/**
 * Serializes Conversation and Message Mongoose documents into clean API DTOs.
 */
export function toConversationDTO(convDoc) {
  if (!convDoc) return null;
  const c = typeof convDoc.toObject === 'function' ? convDoc.toObject() : convDoc;

  const isPopTask = Boolean(c.taskId && typeof c.taskId === 'object' && c.taskId.title);
  const isPopOrder = Boolean(c.orderId && typeof c.orderId === 'object' && c.orderId.clientId);
  const participantsArr = Array.isArray(c.participants) ? c.participants : [];

  const participantProfiles = participantsArr.map((p) =>
    typeof p === 'object' && p.name
      ? {
          id: String(p._id),
          name: p.name,
          role: p.role || 'client',
          avatar: p.profilePicture?.url || '',
        }
      : {
          id: String(p?._id || p),
          name: 'Student',
          role: 'client',
          avatar: '',
        }
  );

  const getUserInfo = (targetId) =>
    participantProfiles.find((p) => String(p.id) === String(targetId)) || null;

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
    const clientParticipant = participantProfiles.find((p) => p.role === 'client');
    const freelancerParticipant = participantProfiles.find((p) => p.role === 'freelancer');
    clientId = clientParticipant?.id || participantProfiles[0]?.id || '';
    freelancerId = freelancerParticipant?.id || participantProfiles[1]?.id || '';
    clientName = clientParticipant?.name || participantProfiles[0]?.name || 'Client';
    clientAvatar = clientParticipant?.avatar || participantProfiles[0]?.avatar || '';
    freelancerName = freelancerParticipant?.name || participantProfiles[1]?.name || 'Freelancer';
    freelancerAvatar = freelancerParticipant?.avatar || participantProfiles[1]?.avatar || '';
  }

  const conversationType = c.conversationType || (c.orderId ? 'order' : 'direct');

  return {
    id: String(c._id || c.id),
    conversationType,
    orderId: isPopOrder ? String(c.orderId._id) : c.orderId ? String(c.orderId) : null,
    proposalId: c.proposalId ? String(c.proposalId?._id || c.proposalId) : null,
    taskId: isPopTask ? String(c.taskId._id) : c.taskId ? String(c.taskId) : null,
    taskTitle: isPopTask
      ? c.taskId.title
      : c.taskTitle || (conversationType === 'direct' ? 'Direct Conversation' : 'Student Project'),
    participants: participantProfiles.map((p) => p.id),
    participantProfiles,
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
