import mongoose from 'mongoose';
import { z } from 'zod';

export const freelancerIdParamSchema = z.object({
  freelancerId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid freelancer ID format.',
  }),
});

export const publicFreelancerParamSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid freelancer ID format.',
  }),
});

export const createReviewSchema = z.object({
  orderId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Valid orderId is required.',
  }),
  rating: z.coerce
    .number({ invalid_type_error: 'Rating must be a number between 1 and 5.' })
    .int('Rating must be a whole star from 1 to 5.')
    .min(1, 'Minimum rating is 1 star.')
    .max(5, 'Maximum rating is 5 stars.'),
  comment: z
    .string()
    .trim()
    .min(10, 'Review comment must be at least 10 characters.')
    .max(1000),
});
