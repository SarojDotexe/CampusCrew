import mongoose from 'mongoose';
import { z } from 'zod';
import { attachmentMetadataSchema } from './commonSchemas.js';

export const orderIdParamSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid order ID format.',
  }),
});

// Strict whitelist prevents tampering with monetary or paymentStatus fields
export const submitWorkSchema = z
  .object({
    deliveryMessage: z
      .string()
      .trim()
      .min(10, 'Delivery message must be at least 10 characters.')
      .max(2000),
    submittedFiles: z.array(attachmentMetadataSchema).max(5).optional().default([]),
  })
  .transform((data) => ({
    deliveryMessage: data.deliveryMessage,
    submittedFiles: data.submittedFiles,
  }));
