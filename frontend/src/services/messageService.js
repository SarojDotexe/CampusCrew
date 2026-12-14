import api from './api';
import { uploadService } from './uploadService';

export const messageService = {
  async getConversations() {
    const { data } = await api.get('/messages/conversations');
    return data.conversations || [];
  },

  async openDirectConversation(recipientId) {
    const { data } = await api.post('/messages/conversations/direct', { recipientId });
    return data.conversation;
  },

  async openProposalConversation(proposalId) {
    const { data } = await api.post(`/messages/conversations/proposal/${proposalId}`);
    return data.conversation;
  },

  async getUnreadSummary() {
    const { data } = await api.get('/messages/unread-summary');
    return {
      unreadMessagesCount: Number(data.unreadMessagesCount || 0),
      unreadByConversation: data.unreadByConversation || {},
      acceptedProposalsCount: Number(data.acceptedProposalsCount || 0),
      recentAcceptedProposals: Array.isArray(data.recentAcceptedProposals)
        ? data.recentAcceptedProposals
        : [],
      pendingReviewsCount: Number(data.pendingReviewsCount || 0),
      pendingReviews: Array.isArray(data.pendingReviews) ? data.pendingReviews : [],
    };
  },

  async getMessages(conversationId) {
    const { data } = await api.get(`/messages/${conversationId}`);
    return data.messages || [];
  },

  async markConversationRead(conversationId) {
    const { data } = await api.patch(`/messages/${conversationId}/read`);
    return data;
  },

  async sendMessage({ conversationId, text, attachment = null }) {
    let attachments = [];
    if (attachment?.rawFile) {
      attachments = await uploadService.uploadFiles([attachment], 'messages');
    } else if (attachment?.url) {
      attachments = [attachment];
    }

    const { data } = await api.post('/messages', {
      conversationId,
      message: (text || '').trim(),
      attachments,
    });
    return data.message;
  },

  async downloadAttachment(conversationId, messageId, attachmentIndex = 0, fileName = 'attachment') {
    const response = await api.get(
      `/messages/${conversationId}/attachments/${messageId}/${attachmentIndex}/download`,
      { responseType: 'blob' }
    );
    const blobUrl = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName || 'attachment';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  },
};
