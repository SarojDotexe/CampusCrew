import mongoose from 'mongoose';
import { z } from 'zod';

export const proposalIdParamSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid proposal ID format.',
  }),
});

export const proposalTaskParamSchema = z.object({
  taskId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid task ID format.',
  }),
});

export const createProposalSchema = z
  .object({
    taskId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
      message: 'Valid taskId is required.',
    }),
    proposedPrice: z.coerce
      .number({ invalid_type_error: 'Proposed price must be a valid number.' })
      .min(100, 'Minimum proposed price is ₹100.')
      .max(500000, 'Proposed price exceeds maximum allowed amount.'),
    estimatedDelivery: z.coerce.number().int().min(1).max(90).optional(),
    deliveryDays: z.coerce.number().int().min(1).max(90).optional(),
    coverMessage: z
      .string()
      .trim()
      .min(20, 'Cover message must be at least 20 characters.')
      .max(2000),
  })
  .superRefine((data, ctx) => {
    const days = data.estimatedDelivery ?? data.deliveryDays;
    if (!days || !Number.isInteger(days) || days < 1 || days > 90) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['estimatedDelivery'],
        message: 'Estimated delivery must be between 1 and 90 days.',
      });
    }
  })
  .transform((data) => ({
    taskId: data.taskId,
    proposedPriceRupees: data.proposedPrice,
    estimatedDelivery: data.estimatedDelivery ?? data.deliveryDays,
    coverMessage: data.coverMessage,
  }));

export const acceptProposalBodySchema = z
  .object({
    agreedPrice: z.coerce
      .number({ invalid_type_error: 'Agreed price must be a valid number.' })
      .min(100, 'Minimum agreed price is ₹100.')
      .max(500000, 'Agreed price exceeds maximum allowed amount.')
      .optional(),
  })
  .transform((data) => ({
    agreedPriceRupees: data.agreedPrice,
  }));
