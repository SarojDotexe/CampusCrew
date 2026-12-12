import { messageService } from '../services/messageService.js';
import { emitToUser } from '../socket/index.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function sanitizeDownloadFilename(name = 'attachment') {
  return String(name).replace(/["\r\n\\/]/g, '_').slice(0, 180) || 'attachment';
}

export const getConversations = asyncHandler(async (req, res) => {
  const conversations = await messageService.getMyConversations(req.user.id);
  res.status(200).json({
    success: true,
    conversations,
  });
});

export const getUnreadSummary = asyncHandler(async (req, res) => {
  const summary = await messageService.getUnreadSummary(req.user.id, req.user.role);
  res.status(200).json({
    success: true,
    ...summary,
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

export const openDirectConversation = asyncHandler(async (req, res) => {
  const conversation = await messageService.openDirectConversation(
    req.body.recipientId,
    req.user.id
  );
  res.status(200).json({
    success: true,
    conversation,
  });
});

export const openProposalConversation = asyncHandler(async (req, res) => {
  const conversation = await messageService.openProposalConversation(
    req.params.proposalId,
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

export const markConversationRead = asyncHandler(async (req, res) => {
  const result = await messageService.markConversationRead(req.params.conversationId, req.user.id);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const message = await messageService.sendMessage(req.body, req.user.id);
  const payload = {
    message,
    conversationId: message.conversationId,
  };

  emitToUser(message.senderId, 'message:new', payload);
  emitToUser(message.receiverId, 'message:new', payload);

  res.status(201).json({
    success: true,
    message,
  });
});

export const downloadMessageAttachment = asyncHandler(async (req, res) => {
  const attachment = await messageService.getAttachmentForDownload(req.params, req.user.id);

  const upstream = await fetch(attachment.url);
  if (!upstream.ok) {
    throw new AppError('Unable to fetch attachment from cloud storage.', 502, 'UPSTREAM_FETCH_ERROR');
  }

  const arrayBuf = await upstream.arrayBuffer();
  const buffer = Buffer.from(arrayBuf);
  const safeName = sanitizeDownloadFilename(attachment.fileName);

  res.setHeader(
    'Content-Type',
    attachment.mimeType || upstream.headers.get('content-type') || 'application/octet-stream'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.status(200).send(buffer);
});
