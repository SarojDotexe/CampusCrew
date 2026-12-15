import mongoose from 'mongoose';
import { z } from 'zod';
import { REVIEW_VISIBILITY_STATUS_ENUM } from '../config/reviews.js';
import {
  ADMIN_AUDIT_ACTION_ENUM,
  ADMIN_AUDIT_TARGET_TYPE_ENUM,
} from '../models/AdminAuditLog.js';
import {
  ANNOUNCEMENT_AUDIENCE_ENUM,
  ANNOUNCEMENT_SEVERITY_ENUM,
} from '../models/Announcement.js';
import { ORDER_STATUS_ENUM } from '../models/Order.js';
import { REPORT_STATUS_ENUM } from '../models/Report.js';
import {
  TASK_CATEGORY_ENUM,
  TASK_MODERATION_STATUS_ENUM,
  TASK_STATUS_ENUM,
} from '../models/Task.js';
import { ACCOUNT_STATUS_ENUM, USER_ROLE_ENUM } from '../models/User.js';

const objectIdString = (label = 'ID') =>
  z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: `Invalid ${label} format.`,
  });

const normalizeAllValue = (val) =>
  typeof val === 'string' && val.toLowerCase() === 'all' ? 'all' : val;

const paginationFields = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional().default(''),
};

export const adminIdParamSchema = z.object({
  id: objectIdString('resource ID'),
});

export const listAdminUsersQuerySchema = z.object({
  ...paginationFields,
  role: z.preprocess(normalizeAllValue, z.enum(['all', ...USER_ROLE_ENUM]).default('all')),
  accountStatus: z.preprocess(
    normalizeAllValue,
    z.enum(['all', ...ACCOUNT_STATUS_ENUM]).default('all')
  ),
});

export const listAdminTasksQuerySchema = z.object({
  ...paginationFields,
  category: z.preprocess(
    normalizeAllValue,
    z.enum(['all', ...TASK_CATEGORY_ENUM]).default('all')
  ),
  status: z.preprocess(normalizeAllValue, z.enum(['all', ...TASK_STATUS_ENUM]).default('all')),
  moderationStatus: z.preprocess(
    normalizeAllValue,
    z.enum(['all', ...TASK_MODERATION_STATUS_ENUM]).default('all')
  ),
  isPhysicalRequired: z.preprocess(
    normalizeAllValue,
    z.enum(['all', 'true', 'false']).default('all')
  ),
});

export const listAdminOrdersQuerySchema = z.object({
  ...paginationFields,
  orderStatus: z.preprocess(
    normalizeAllValue,
    z.enum(['all', ...ORDER_STATUS_ENUM]).default('all')
  ),
});

export const listAdminReviewsQuerySchema = z.object({
  ...paginationFields,
  visibilityStatus: z.preprocess(
    normalizeAllValue,
    z.enum(['all', ...REVIEW_VISIBILITY_STATUS_ENUM]).default('all')
  ),
  reportedOnly: z.enum(['true', 'false']).optional().default('false'),
});

export const listAuditLogsQuerySchema = z.object({
  ...paginationFields,
  action: z.preprocess(
    normalizeAllValue,
    z.enum(['all', ...ADMIN_AUDIT_ACTION_ENUM]).default('all')
  ),
  targetType: z.preprocess(
    normalizeAllValue,
    z.enum(['all', ...ADMIN_AUDIT_TARGET_TYPE_ENUM]).default('all')
  ),
  adminId: objectIdString('adminId').optional(),
});

const moderationReasonField = z
  .string()
  .trim()
  .min(5, 'Moderation reason must be at least 5 characters.')
  .max(500, 'Moderation reason cannot exceed 500 characters.');

export const suspendUserSchema = z.object({
  reason: moderationReasonField,
  durationDays: z.coerce.number().int().min(1).max(365).optional(),
});

export const adminActionReasonSchema = z.object({
  reason: moderationReasonField,
});

export const moderateTaskSchema = z.object({
  moderationStatus: z.enum(TASK_MODERATION_STATUS_ENUM),
  reason: moderationReasonField,
});

export const moderateReviewSchema = z.object({
  action: z.enum(['hide', 'restore']),
  reason: moderationReasonField,
});

export const listAdminReportsQuerySchema = z.object({
  ...paginationFields,
  source: z.preprocess(normalizeAllValue, z.enum(['all', 'general', 'review']).default('all')),
  status: z.preprocess(
    normalizeAllValue,
    z.enum(['all', ...REPORT_STATUS_ENUM]).default('all')
  ),
});

export const resolveAdminReportSchema = z.object({
  source: z.enum(['general', 'review']).optional(),
  status: z.enum(REPORT_STATUS_ENUM),
  reason: moderationReasonField,
  resolutionNote: z
    .string()
    .trim()
    .max(1000, 'Resolution note cannot exceed 1000 characters.')
    .optional()
    .default(''),
  moderationAction: z
    .enum(['none', 'hide_task', 'remove_task', 'hide_review', 'suspend_user', 'ban_user'])
    .optional()
    .default('none'),
  suspensionDays: z.coerce.number().int().min(1).max(365).optional(),
});

export const listAdminAnnouncementsQuerySchema = z.object({
  ...paginationFields,
  isActive: z.preprocess(normalizeAllValue, z.enum(['all', 'true', 'false']).default('all')),
  audienceFilter: z.enum(['any', ...ANNOUNCEMENT_AUDIENCE_ENUM]).optional().default('any'),
});

export const createAnnouncementSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Announcement title must be at least 3 characters.')
    .max(160, 'Announcement title cannot exceed 160 characters.'),
  message: z
    .string()
    .trim()
    .min(5, 'Announcement message must be at least 5 characters.')
    .max(2000, 'Announcement message cannot exceed 2000 characters.'),
  severity: z.enum(ANNOUNCEMENT_SEVERITY_ENUM).optional().default('info'),
  audience: z.enum(ANNOUNCEMENT_AUDIENCE_ENUM).optional().default('all'),
  expiresAt: z.coerce.date().optional().nullable(),
  reason: moderationReasonField,
});

export const updatePlatformSettingsSchema = z
  .object({
    registrationsEnabled: z.boolean().optional(),
    taskPostingEnabled: z.boolean().optional(),
    maintenanceMode: z.boolean().optional(),
    maintenanceMessage: z
      .string()
      .trim()
      .min(5, 'Maintenance message must be at least 5 characters.')
      .max(500, 'Maintenance message cannot exceed 500 characters.')
      .optional(),
    supportEmail: z
      .string()
      .trim()
      .email('Support email must be a valid email address.')
      .max(160)
      .optional(),
    reason: moderationReasonField,
  })
  .refine(
    (data) =>
      data.registrationsEnabled !== undefined ||
      data.taskPostingEnabled !== undefined ||
      data.maintenanceMode !== undefined ||
      data.maintenanceMessage !== undefined ||
      data.supportEmail !== undefined,
    { message: 'At least one platform setting field must be provided.' }
  );
