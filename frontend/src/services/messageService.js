import api from './api';
import { uploadService } from './uploadService';

export const messageService = {
  async getConversations() {
    const { data } = await api.get('/messages/conversations');
    return data.conversations || [];
  },

  async getMessages(conversationId) {
    const { data } = await api.get(`/messages/${conversationId}`);
    return data.messages || [];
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
};
