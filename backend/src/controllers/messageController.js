import { messageService } from '../services/messageService.js';
import { emitToUser } from '../socket/index.js';
import { AppError } from '../utils/AppError.js';
import {
  buildContentDispositionHeader,
  ensureFilenameWithExtension,
  resolveAttachmentMimeType,
} from '../utils/attachmentFilename.js';
import { asyncHandler } from '../utils/asyncHandler.js';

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

  let parsedUrl;
  try {
    parsedUrl = new URL(attachment.url);
  } catch {
    throw new AppError('Attachment URL is invalid.', 502, 'UPSTREAM_FETCH_ERROR');
  }
  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new AppError('Attachment URL protocol is not allowed.', 502, 'UPSTREAM_FETCH_ERROR');
  }

  const upstream = await fetch(attachment.url);
  if (!upstream.ok) {
    throw new AppError('Unable to fetch attachment from cloud storage.', 502, 'UPSTREAM_FETCH_ERROR');
  }

  const upstreamContentType = upstream.headers.get('content-type') || '';
  const contentType = resolveAttachmentMimeType(
    attachment.fileName,
    attachment.mimeType,
    upstreamContentType
  );
  const downloadFilename = ensureFilenameWithExtension(
    attachment.fileName,
    contentType,
    attachment.url
  );
  const finalContentType = resolveAttachmentMimeType(
    downloadFilename,
    attachment.mimeType,
    upstreamContentType
  );

  const normalizedUpstreamType = upstreamContentType.split(';')[0].trim().toLowerCase();
  if (normalizedUpstreamType === 'text/html' && !finalContentType.startsWith('text/html')) {
    throw new AppError(
      'Unable to download attachment file from cloud storage.',
      502,
      'UPSTREAM_FETCH_ERROR'
    );
  }

  const arrayBuf = await upstream.arrayBuffer();
  const buffer = Buffer.from(arrayBuf);
  if (buffer.length === 0) {
    throw new AppError('Downloaded attachment file is empty.', 502, 'UPSTREAM_FETCH_ERROR');
  }

  res.setHeader('Content-Type', finalContentType);
  res.setHeader('Content-Disposition', buildContentDispositionHeader(downloadFilename));
  res.setHeader('Content-Length', String(buffer.length));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(buffer);
});
