import { messageService } from '../services/messageService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getConversations = asyncHandler(async (req, res) => {
  const conversations = await messageService.getMyConversations(req.user.id);
  res.status(200).json({
    success: true,
    conversations,
  });
});

export const getOrCreateOrderConversation = asyncHandler(async (req, res) => {
  const conversation = await messageService.getOrCreateOrderConversation(
    req.params.orderId,
    req.user.id
  );
  res.status(200).json({
    success: true,
    conversation,
  });
});

export const getMessages = asyncHandler(async (req, res) => {
  const messages = await messageService.getMessages(req.params.conversationId, req.user.id);
  res.status(200).json({
    success: true,
    messages,
  });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const message = await messageService.sendMessage(req.body, req.user.id);
  res.status(201).json({
    success: true,
    message,
  });
});
