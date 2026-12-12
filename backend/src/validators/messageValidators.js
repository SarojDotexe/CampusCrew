import mongoose from 'mongoose';
import { z } from 'zod';
import { attachmentMetadataSchema } from './commonSchemas.js';

export const conversationIdParamSchema = z.object({
  conversationId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid conversation ID format.',
  }),
});

export const messageOrderParamSchema = z.object({
  orderId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid order ID format.',
  }),
});

export const proposalConversationParamSchema = z.object({
  proposalId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid proposal ID format.',
  }),
});

export const directConversationBodySchema = z.object({
  recipientId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Valid recipientId is required.',
  }),
});

export const attachmentDownloadParamSchema = z.object({
  conversationId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid conversation ID format.',
  }),
  messageId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid message ID format.',
  }),
  attachmentIndex: z.coerce.number().int().min(0).max(10),
});

export const sendMessageSchema = z
  .object({
    conversationId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
      message: 'Valid conversationId is required.',
    }),
    message: z.string().trim().max(2000).optional(),
    text: z.string().trim().max(2000).optional(),
    attachments: z.array(attachmentMetadataSchema).max(3).optional(),
    attachment: attachmentMetadataSchema.nullable().optional(),
  })
  .superRefine((data, ctx) => {
    const resolvedText = (data.message ?? data.text ?? '').trim();
    const resolvedFiles = data.attachments ?? (data.attachment ? [data.attachment] : []);
    if (!resolvedText && resolvedFiles.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['message'],
        message: 'Message text or an attachment is required.',
      });
    }
  })
  .transform((data) => ({
    conversationId: data.conversationId,
    message: (data.message ?? data.text ?? '').trim(),
    attachments: data.attachments ?? (data.attachment ? [data.attachment] : []),
  }));
