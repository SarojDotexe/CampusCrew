import mongoose from 'mongoose';
import { z } from 'zod';
import { TASK_CATEGORY_ENUM, TASK_STATUS_ENUM } from '../models/Task.js';
import { attachmentMetadataSchema } from './commonSchemas.js';

function normalizeSkills(val) {
  if (Array.isArray(val)) {
    return val.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function isFutureOrTodayDate(dateInput) {
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return false;
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  return parsed.getTime() >= startOfToday.getTime();
}

function normalizePickupPoint(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      locationName: '',
      address: '',
      city: '',
      state: '',
      pinCode: '',
      contactPhone: '',
      instructions: '',
    };
  }
  return {
    locationName: String(raw.locationName || '').trim(),
    address: String(raw.address || '').trim(),
    city: String(raw.city || '').trim(),
    state: String(raw.state || '').trim(),
    pinCode: String(raw.pinCode || '').trim(),
    contactPhone: String(raw.contactPhone || '').trim(),
    instructions: String(raw.instructions || '').trim(),
  };
}

function validateRequiredPickupFields(pickup, ctx) {
  if (!pickup.locationName || pickup.locationName.length < 2) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['pickupPoint', 'locationName'],
      message: 'Pickup point / location name is required.',
    });
  }
  if (!pickup.address || pickup.address.length < 5) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['pickupPoint', 'address'],
      message: 'Full pickup address is required (at least 5 characters).',
    });
  }
  if (!pickup.city || pickup.city.length < 2) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['pickupPoint', 'city'],
      message: 'City is required for physical pickup.',
    });
  }
  if (!pickup.state || pickup.state.length < 2) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['pickupPoint', 'state'],
      message: 'State is required for physical pickup.',
    });
  }
  if (!/^\d{6}$/.test(pickup.pinCode)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['pickupPoint', 'pinCode'],
      message: 'Enter a valid 6-digit PIN code.',
    });
  }
  if (pickup.contactPhone) {
    const cleanedPhone = pickup.contactPhone.replace(/[\s\-()]/g, '');
    if (!/^\+?\d{10,15}$/.test(cleanedPhone)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pickupPoint', 'contactPhone'],
        message: 'Enter a valid 10-15 digit contact phone number.',
      });
    }
  }
}

const pickupPointInputSchema = z.object({
  locationName: z.string().trim().max(150).optional().default(''),
  address: z.string().trim().max(500).optional().default(''),
  city: z.string().trim().max(100).optional().default(''),
  state: z.string().trim().max(100).optional().default(''),
  pinCode: z.string().trim().max(12).optional().default(''),
  contactPhone: z.string().trim().max(20).optional().default(''),
  instructions: z.string().trim().max(500).optional().default(''),
});

export const taskIdParamSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid task ID format.',
  }),
});

export const createTaskSchema = z
  .object({
    title: z.string().trim().min(6, 'Task title must be at least 6 characters.').max(180),
    description: z
      .string()
      .trim()
      .min(20, 'Task description must be at least 20 characters.')
      .max(4000),
    category: z.enum(TASK_CATEGORY_ENUM, {
      errorMap: () => ({ message: 'Please select a valid marketplace category.' }),
    }),
    requiredSkills: z.union([z.array(z.string()), z.string()]).optional(),
    skillsInput: z.string().optional(),
    budget: z.coerce
      .number({ invalid_type_error: 'Budget must be a valid number.' })
      .min(100, 'Minimum budget is ₹100.')
      .max(500000, 'Budget exceeds maximum allowed task amount.'),
    deadline: z.string().refine(isFutureOrTodayDate, {
      message: 'Deadline must be a valid date today or in the future.',
    }),
    attachments: z.array(attachmentMetadataSchema).max(5).optional().default([]),
    isPhysicalRequired: z.boolean().optional().default(false),
    pickupPoint: pickupPointInputSchema.optional(),
  })
  .superRefine((data, ctx) => {
    const skills = normalizeSkills(data.requiredSkills ?? data.skillsInput);
    if (skills.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['requiredSkills'],
        message: 'Provide at least one required skill.',
      });
    }
    if (data.isPhysicalRequired) {
      validateRequiredPickupFields(normalizePickupPoint(data.pickupPoint), ctx);
    }
  })
  .transform((data) => ({
    title: data.title,
    description: data.description,
    category: data.category,
    requiredSkills: normalizeSkills(data.requiredSkills ?? data.skillsInput),
    budgetRupees: data.budget,
    deadline: new Date(data.deadline),
    attachments: data.attachments,
    isPhysicalRequired: Boolean(data.isPhysicalRequired),
    pickupPoint: data.isPhysicalRequired
      ? normalizePickupPoint(data.pickupPoint)
      : normalizePickupPoint(null),
  }));

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(6).max(180).optional(),
    description: z.string().trim().min(20).max(4000).optional(),
    category: z.enum(TASK_CATEGORY_ENUM).optional(),
    requiredSkills: z.union([z.array(z.string()), z.string()]).optional(),
    budget: z.coerce.number().min(100).max(500000).optional(),
    deadline: z
      .string()
      .refine(isFutureOrTodayDate, {
        message: 'Deadline must be today or in the future.',
      })
      .optional(),
    status: z.enum(['Cancelled']).optional(),
    isPhysicalRequired: z.boolean().optional(),
    pickupPoint: pickupPointInputSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.isPhysicalRequired === true) {
      validateRequiredPickupFields(normalizePickupPoint(data.pickupPoint), ctx);
    }
  })
  .transform((data) => {
    const out = {};
    if (data.title !== undefined) out.title = data.title;
    if (data.description !== undefined) out.description = data.description;
    if (data.category !== undefined) out.category = data.category;
    if (data.requiredSkills !== undefined) {
      out.requiredSkills = normalizeSkills(data.requiredSkills);
    }
    if (data.budget !== undefined) out.budgetRupees = data.budget;
    if (data.deadline !== undefined) out.deadline = new Date(data.deadline);
    if (data.status !== undefined) out.status = data.status;
    if (data.isPhysicalRequired !== undefined) {
      out.isPhysicalRequired = Boolean(data.isPhysicalRequired);
      out.pickupPoint = data.isPhysicalRequired
        ? normalizePickupPoint(data.pickupPoint)
        : normalizePickupPoint(null);
    }
    return out;
  });

export const listTasksQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  category: z.string().trim().optional().default('All'),
  status: z.enum(['All', ...TASK_STATUS_ENUM]).optional().default('Open'),
  budgetRange: z.enum(['all', 'under_800', '800_1500', 'above_1500']).optional().default('all'),
  deadlineRange: z.enum(['all', 'within_7', 'within_14', 'beyond_14']).optional().default('all'),
  sort: z.enum(['newest', 'budget_high', 'budget_low']).optional().default('newest'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
});
