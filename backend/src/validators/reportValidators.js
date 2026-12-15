import mongoose from 'mongoose';
import { z } from 'zod';
import { REPORT_CATEGORY_ENUM, REPORT_TARGET_TYPE_ENUM } from '../models/Report.js';

export const createReportSchema = z.object({
  targetType: z.enum(REPORT_TARGET_TYPE_ENUM),
  targetId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid target ID format.',
  }),
  category: z.enum(REPORT_CATEGORY_ENUM),
  reason: z
    .string()
    .trim()
    .min(5, 'Reason must be at least 5 characters.')
    .max(1000, 'Reason cannot exceed 1000 characters.'),
  details: z
    .string()
    .trim()
    .max(2000, 'Details cannot exceed 2000 characters.')
    .optional()
    .default(''),
});
