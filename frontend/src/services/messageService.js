import api from './api';
import { uploadService } from './uploadService';

const MIME_TO_EXTENSION = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'text/plain': '.txt',
  'application/zip': '.zip',
  'application/x-zip-compressed': '.zip',
};

function sanitizeClientFilename(rawName, fallback = 'attachment') {
  const normalized = String(rawName || '')
    .replace(/\\/g, '/')
    .split('/')
    .pop();
  const cleaned = (normalized || '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .trim()
    .replace(/^\.+/, '');
  return cleaned || fallback;
}

function extractFilenameFromDisposition(disposition) {
  if (!disposition || typeof disposition !== 'string') return '';

  // Prefer RFC 5987 UTF-8 encoded filename*
  const utf8Match = disposition.match(/filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/i);
  if (utf8Match?.[1]) {
    const rawValue = utf8Match[1].trim().replace(/^"(.*)"$/, '$1');
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }

  // Fallback to quoted filename="..."
  const quotedMatch = disposition.match(/filename\s*=\s*"((?:\\.|[^"\\])*)"/i);
  if (quotedMatch?.[1]) {
    return quotedMatch[1].replace(/\\(.)/g, '$1').trim();
  }

  // Fallback to unquoted filename=...
  const unquotedMatch = disposition.match(/filename\s*=\s*([^;\s]+)/i);
  if (unquotedMatch?.[1]) {
    return unquotedMatch[1].trim();
  }

  return '';
}

function ensureExtensionFromMime(fileName, contentType) {
  const safe = sanitizeClientFilename(fileName, 'attachment');
  if (/\.[a-z0-9]{1,10}$/i.test(safe)) {
    return safe;
  }
  const normalizedMime = String(contentType || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const ext = MIME_TO_EXTENSION[normalizedMime];
  return ext ? `${safe}${ext}` : safe;
}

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

    const headers = response.headers || {};
    const disposition = headers['content-disposition'] || headers['Content-Disposition'] || '';
    const headerContentType = (headers['content-type'] || headers['Content-Type'] || '')
      .split(';')[0]
      .trim()
      .toLowerCase();

    const rawBlobType = response.data instanceof Blob ? response.data.type : '';
    const resolvedType =
      headerContentType && headerContentType !== 'application/octet-stream'
        ? headerContentType
        : rawBlobType || headerContentType || 'application/octet-stream';

    const extractedName = extractFilenameFromDisposition(disposition);
    const resolvedName = ensureExtensionFromMime(extractedName || fileName || 'attachment', resolvedType);

    const blob =
      response.data instanceof Blob && response.data.type === resolvedType
        ? response.data
        : new Blob([response.data], { type: resolvedType });

    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = resolvedName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
  },
};
