import { Router } from 'express';
import {
  downloadMessageAttachment,
  getConversations,
  getMessages,
  getOrCreateOrderConversation,
  getUnreadSummary,
  markConversationRead,
  sendMessage,
} from '../controllers/messageController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  attachmentDownloadParamSchema,
  conversationIdParamSchema,
  messageOrderParamSchema,
  sendMessageSchema,
} from '../validators/messageValidators.js';

const router = Router();

// Must declare static/specific routes before /:conversationId
router.get('/conversations', requireAuth, getConversations);
router.get('/unread-summary', requireAuth, getUnreadSummary);
router.post(
  '/conversations/order/:orderId',
  requireAuth,
  validate({ params: messageOrderParamSchema }),
  getOrCreateOrderConversation
);

router.patch(
  '/:conversationId/read',
  requireAuth,
  validate({ params: conversationIdParamSchema }),
  markConversationRead
);

router.get(
  '/:conversationId/attachments/:messageId/:attachmentIndex/download',
  requireAuth,
  validate({ params: attachmentDownloadParamSchema }),
  downloadMessageAttachment
);

router.get(
  '/:conversationId',
  requireAuth,
  validate({ params: conversationIdParamSchema }),
  getMessages
);

router.post('/', requireAuth, validate({ body: sendMessageSchema }), sendMessage);

export default router;
