import mongoose from 'mongoose';
import { z } from 'zod';
import {
  ALL_CATEGORY_KEYS,
  MAX_PRIVATE_FEEDBACK_LENGTH,
  MAX_REPORT_DETAILS_LENGTH,
  MAX_REVIEW_COMMENT_LENGTH,
  MAX_REVIEW_TAGS,
  PRIVATE_FEEDBACK_REASONS,
  REPORT_REASON_ENUM,
} from '../config/reviews.js';

const objectIdString = (label = 'ID') =>
  z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: `Invalid ${label} format.`,
  });

const categoryStarSchema = z.coerce
  .number({ invalid_type_error: 'Category rating must be a number from 1 to 5.' })
  .int('Category rating must be a whole star from 1 to 5.')
  .min(1, 'Minimum rating is 1 star.')
  .max(5, 'Maximum rating is 5 stars.');

const categoryRatingsObjectSchema = z.object(
  ALL_CATEGORY_KEYS.reduce((acc, key) => {
    acc[key] = categoryStarSchema.optional();
    return acc;
  }, {})
);

const privateFeedbackSchema = z
  .object({
    reason: z.enum(PRIVATE_FEEDBACK_REASONS).optional().default(''),
    note: z.string().trim().max(MAX_PRIVATE_FEEDBACK_LENGTH).optional().default(''),
  })
  .optional();

export const freelancerIdParamSchema = z.object({
  freelancerId: objectIdString('freelancer ID'),
});

export const publicFreelancerParamSchema = z.object({
  id: objectIdString('user ID'),
});

export const userIdParamSchema = z.object({
  userId: objectIdString('user ID'),
});

export const reviewIdParamSchema = z.object({
  id: objectIdString('review ID'),
});

export const orderIdParamSchema = z.object({
  orderId: objectIdString('order ID'),
});

export const createReviewSchema = z.object({
  orderId: objectIdString('orderId'),
  categoryRatings: categoryRatingsObjectSchema,
  tags: z
    .array(z.string().trim().min(1).max(60))
    .max(MAX_REVIEW_TAGS, `You can select up to ${MAX_REVIEW_TAGS} quick feedback tags.`)
    .optional()
    .default([]),
  comment: z
    .string()
    .trim()
    .max(MAX_REVIEW_COMMENT_LENGTH, `Written feedback cannot exceed ${MAX_REVIEW_COMMENT_LENGTH} characters.`)
    .optional()
    .default(''),
  privateFeedback: privateFeedbackSchema,
});

export const editReviewSchema = z
  .object({
    categoryRatings: categoryRatingsObjectSchema.optional(),
    tags: z
      .array(z.string().trim().min(1).max(60))
      .max(MAX_REVIEW_TAGS, `You can select up to ${MAX_REVIEW_TAGS} quick feedback tags.`)
      .optional(),
    comment: z
      .string()
      .trim()
      .max(MAX_REVIEW_COMMENT_LENGTH, `Written feedback cannot exceed ${MAX_REVIEW_COMMENT_LENGTH} characters.`)
      .optional(),
    privateFeedback: privateFeedbackSchema,
  })
  .refine(
    (data) =>
      data.categoryRatings !== undefined ||
      data.tags !== undefined ||
      data.comment !== undefined ||
      data.privateFeedback !== undefined,
    { message: 'At least one field must be provided to edit your review.' }
  );

export const reportReviewSchema = z.object({
  reason: z.enum(REPORT_REASON_ENUM, {
    errorMap: () => ({ message: 'Please select a valid report reason.' }),
  }),
  details: z
    .string()
    .trim()
    .max(MAX_REPORT_DETAILS_LENGTH, `Details cannot exceed ${MAX_REPORT_DETAILS_LENGTH} characters.`)
    .optional()
    .default(''),
});

export const listUserReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
  star: z.coerce.number().int().min(1).max(5).optional(),
  withComment: z.enum(['true', 'false']).optional(),
  sort: z.enum(['recent', 'highest', 'lowest']).optional().default('recent'),
});
