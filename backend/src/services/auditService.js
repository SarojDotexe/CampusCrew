import mongoose from 'mongoose';
import {
  ADMIN_AUDIT_ACTION_ENUM,
  ADMIN_AUDIT_TARGET_TYPE_ENUM,
  AdminAuditLog,
} from '../models/AdminAuditLog.js';
import { AppError } from '../utils/AppError.js';

export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractClientIp(req) {
  if (!req) return '';
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 120);
  }
  return String(req.ip || req.socket?.remoteAddress || '').slice(0, 120);
}

function extractUserAgent(req) {
  if (!req) return '';
  const raw =
    typeof req.get === 'function' ? req.get('user-agent') : req.headers?.['user-agent'];
  return String(raw || '').slice(0, 400);
}

export function toAuditLogDTO(doc) {
  if (!doc) return null;
  const entry = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const isPopAdmin =
    entry.adminId && typeof entry.adminId === 'object' && entry.adminId.email;

  return {
    id: String(entry._id || entry.id),
    adminId: isPopAdmin ? String(entry.adminId._id) : String(entry.adminId),
    adminName: isPopAdmin ? entry.adminId.name || 'Admin' : entry.adminName || 'Admin',
    adminEmail: entry.adminEmail || (isPopAdmin ? entry.adminId.email : ''),
    action: entry.action,
    targetType: entry.targetType,
    targetId: String(entry.targetId),
    reason: entry.reason,
    metadata:
      entry.metadata && typeof entry.metadata === 'object' ? { ...entry.metadata } : {},
    ipAddress: entry.ipAddress || '',
    userAgent: entry.userAgent || '',
    createdAt: entry.createdAt,
  };
}

export const auditService = {
  /**
   * Appends an immutable admin audit record. Must be invoked for every admin
   * moderation, report decision, announcement, and platform-settings mutation.
   */
  async recordAdminAudit({
    adminId,
    adminEmail = '',
    action,
    targetType,
    targetId,
    reason,
    metadata = {},
    req = null,
    session = null,
  }) {
    if (!adminId || !mongoose.Types.ObjectId.isValid(String(adminId))) {
      throw new AppError('Valid adminId is required for audit logging.', 400, 'INVALID_AUDIT_ADMIN');
    }
    if (!ADMIN_AUDIT_ACTION_ENUM.includes(action)) {
      throw new AppError(`Invalid audit action: ${action}`, 400, 'INVALID_AUDIT_ACTION');
    }
    if (!ADMIN_AUDIT_TARGET_TYPE_ENUM.includes(targetType)) {
      throw new AppError(
        `Invalid audit targetType: ${targetType}`,
        400,
        'INVALID_AUDIT_TARGET_TYPE'
      );
    }

    const trimmedReason = String(reason || '').trim();
    if (!trimmedReason) {
      throw new AppError('A reason is required for admin audit logs.', 400, 'AUDIT_REASON_REQUIRED');
    }

    const payload = {
      adminId,
      adminEmail: String(adminEmail || '').trim().toLowerCase(),
      action,
      targetType,
      targetId,
      reason: trimmedReason.slice(0, 1000),
      metadata: metadata && typeof metadata === 'object' ? metadata : {},
      ipAddress: extractClientIp(req),
      userAgent: extractUserAgent(req),
    };

    if (session) {
      const [created] = await AdminAuditLog.create([payload], { session });
      return toAuditLogDTO(created);
    }

    const created = await AdminAuditLog.create(payload);
    return toAuditLogDTO(created);
  },

  /**
   * Read-only paginated listing of admin audit logs (newest first).
   */
  async listAuditLogs(filters) {
    const query = {};

    if (filters.action && filters.action !== 'all') {
      query.action = filters.action;
    }

    if (filters.targetType && filters.targetType !== 'all') {
      query.targetType = filters.targetType;
    }

    if (filters.adminId) {
      query.adminId = filters.adminId;
    }

    if (filters.search) {
      const safeRegex = new RegExp(escapeRegex(filters.search), 'i');
      query.$or = [
        { reason: safeRegex },
        { adminEmail: safeRegex },
        { action: safeRegex },
        { targetType: safeRegex },
      ];
    }

    const skip = (filters.page - 1) * filters.limit;

    const [docs, total] = await Promise.all([
      AdminAuditLog.find(query)
        .populate('adminId', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(filters.limit),
      AdminAuditLog.countDocuments(query),
    ]);

    return {
      logs: docs.map(toAuditLogDTO),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / filters.limit)),
      },
    };
  },
};
