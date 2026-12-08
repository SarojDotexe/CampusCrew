import { getDb, saveDb } from './mockDb';

const delay = (ms = 140) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Messaging service structured for future Socket.IO + REST /api/messages integration.
 * Conversations only exist between clients and freelancers who have an accepted order.
 */
export const messageService = {
  async getConversations(userId) {
    await delay(140);
    const db = getDb();
    return db.conversations
      .filter((c) => (c.participants || []).includes(userId))
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  },

  async getMessages(conversationId) {
    await delay(100);
    const db = getDb();
    return db.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  },

  async sendMessage({ conversationId, text, attachment = null }, currentUser) {
    await delay(150);
    const db = getDb();
    const convIdx = db.conversations.findIndex((c) => c.id === conversationId);
    if (convIdx === -1) throw new Error('Conversation not found.');

    const conv = db.conversations[convIdx];
    if (!(conv.participants || []).includes(currentUser?.id)) {
      throw new Error('You do not have access to this conversation.');
    }

    const now = new Date().toISOString();
    const newMsg = {
      id: `msg_${Date.now()}`,
      conversationId,
      senderId: currentUser.id,
      senderName: currentUser.fullName,
      text: text.trim(),
      attachment: attachment
        ? { fileName: attachment.fileName, fileSize: attachment.fileSize }
        : null,
      createdAt: now,
    };

    const nextConversations = [...db.conversations];
    nextConversations[convIdx] = {
      ...conv,
      lastMessage: text.trim() || `Sent attachment: ${attachment?.fileName}`,
      updatedAt: now,
    };

    saveDb({
      ...db,
      conversations: nextConversations,
      messages: [...db.messages, newMsg],
    });

    return newMsg;
  },
};
