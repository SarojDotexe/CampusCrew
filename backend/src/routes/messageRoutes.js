import { Router } from 'express';
import {
  getConversations,
  getMessages,
  getOrCreateOrderConversation,
  sendMessage,
} from '../controllers/messageController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  conversationIdParamSchema,
  messageOrderParamSchema,
  sendMessageSchema,
} from '../validators/messageValidators.js';

const router = Router();

// Must declare /conversations before /:conversationId
router.get('/conversations', requireAuth, getConversations);
router.post(
  '/conversations/order/:orderId',
  requireAuth,
  validate({ params: messageOrderParamSchema }),
  getOrCreateOrderConversation
);

router.get(
  '/:conversationId',
  requireAuth,
  validate({ params: conversationIdParamSchema }),
  getMessages
);

router.post('/', requireAuth, validate({ body: sendMessageSchema }), sendMessage);

export default router;
