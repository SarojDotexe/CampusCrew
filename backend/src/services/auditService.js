import mongoose from 'mongoose';
import { Announcement } from '../models/Announcement.js';
import {
  ADMIN_AUDIT_ACTION_ENUM,
  ADMIN_AUDIT_TARGET_TYPE_ENUM,
  AdminAuditLog,
} from '../models/AdminAuditLog.js';
import { Report } from '../models/Report.js';
import { Review } from '../models/Review.js';
import { ReviewReport } from '../models/ReviewReport.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

function canRunQuery(fn) {
  return mongoose.connection.readyState === 1 || typeof fn?.mock === 'object';
}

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

export function toAuditLogDTO(doc, targetLookup = new Map()) {
  if (!doc) return null;
  const entry = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const isPopAdmin =
    entry.adminId && typeof entry.adminId === 'object' && entry.adminId.email;
  const targetIdStr = String(entry.targetId ?? '');
  const metadata =
    entry.metadata && typeof entry.metadata === 'object' ? { ...entry.metadata } : {};

  const resolvedTarget = targetLookup.get(`${entry.targetType}:${targetIdStr}`) || null;
  let targetLabel = resolvedTarget?.label || '';

  if (!targetLabel) {
    if (entry.targetType === 'settings') {
      targetLabel = 'Global Platform Settings';
    } else if (metadata.targetEmail || metadata.targetName) {
      targetLabel =
        metadata.targetName && metadata.targetEmail
          ? `${metadata.targetName} (${metadata.targetEmail})`
          : metadata.targetEmail || metadata.targetName;
    } else if (metadata.title) {
      targetLabel = metadata.title;
    } else {
      targetLabel = `#${targetIdStr.slice(-8)}`;
    }
  }

  return {
    id: String(entry._id || entry.id),
    adminId: isPopAdmin ? String(entry.adminId._id) : String(entry.adminId),
    adminName: isPopAdmin ? entry.adminId.name || 'Admin' : entry.adminName || 'Admin',
    adminEmail: entry.adminEmail || (isPopAdmin ? entry.adminId.email : ''),
    action: entry.action,
    targetType: entry.targetType,
    targetId: targetIdStr,
    targetLabel,
    targetSummary: resolvedTarget?.summary || null,
    reason: entry.reason,
    metadata,
    ipAddress: entry.ipAddress || '',
    userAgent: entry.userAgent || '',
    createdAt: entry.createdAt,
  };
}

async function resolveAuditTargets(docs = []) {
  const lookup = new Map();
  if (!Array.isArray(docs) || docs.length === 0) return lookup;

  const idsByType = new Map();
  for (const doc of docs) {
    const type = doc?.targetType;
    const rawId = doc?.targetId ? String(doc.targetId) : '';
    if (!type || !rawId || !mongoose.Types.ObjectId.isValid(rawId)) continue;
    if (!idsByType.has(type)) idsByType.set(type, new Set());
    idsByType.get(type).add(rawId);
  }

  const queries = [];

  if (idsByType.has('user') && canRunQuery(User.find)) {
    const ids = Array.from(idsByType.get('user'));
    queries.push(
      Promise.resolve(User.find({ _id: { $in: ids } }).select('name email role accountStatus')).then(
        (rows) => {
          for (const u of Array.isArray(rows) ? rows : []) {
            const label = u.email
              ? u.name
                ? `${u.name} (${u.email})`
                : u.email
              : u.name || '';
            lookup.set(`user:${String(u._id)}`, {
              label,
              summary: {
                name: u.name || '',
                email: u.email || '',
                role: u.role || '',
                accountStatus: u.accountStatus || 'active',
              },
            });
          }
        }
      )
    );
  }

  if (idsByType.has('task') && canRunQuery(Task.find)) {
    const ids = Array.from(idsByType.get('task'));
    queries.push(
      Promise.resolve(Task.find({ _id: { $in: ids } }).select('title status moderationStatus')).then(
        (rows) => {
          for (const t of Array.isArray(rows) ? rows : []) {
            lookup.set(`task:${String(t._id)}`, {
              label: t.title || '',
              summary: {
                title: t.title || '',
                status: t.status || '',
                moderationStatus: t.moderationStatus || 'visible',
              },
            });
          }
        }
      )
    );
  }

  if (idsByType.has('announcement') && canRunQuery(Announcement.find)) {
    const ids = Array.from(idsByType.get('announcement'));
    queries.push(
      Promise.resolve(
        Announcement.find({ _id: { $in: ids } }).select('title severity audience isActive')
      ).then((rows) => {
        for (const a of Array.isArray(rows) ? rows : []) {
          lookup.set(`announcement:${String(a._id)}`, {
            label: a.title || '',
            summary: {
              title: a.title || '',
              severity: a.severity || 'info',
              audience: a.audience || 'all',
              isActive: Boolean(a.isActive),
            },
          });
        }
      })
    );
  }

  if (idsByType.has('review') && canRunQuery(Review.find)) {
    const ids = Array.from(idsByType.get('review'));
    queries.push(
      Promise.resolve(
        Review.find({ _id: { $in: ids } }).select('reviewerRole overallRating rating visibilityStatus')
      ).then((rows) => {
        for (const r of Array.isArray(rows) ? rows : []) {
          const score = Number(r.overallRating ?? r.rating ?? 0);
          lookup.set(`review:${String(r._id)}`, {
            label: `${r.reviewerRole || 'participant'} review (${score}/5)`,
            summary: {
              reviewerRole: r.reviewerRole || '',
              overallRating: score,
              visibilityStatus: r.visibilityStatus || 'published',
            },
          });
        }
      })
    );
  }

  if (idsByType.has('report') && canRunQuery(Report.find)) {
    const ids = Array.from(idsByType.get('report'));
    queries.push(
      Promise.resolve(Report.find({ _id: { $in: ids } }).select('targetType category status')).then(
        (rows) => {
          for (const rep of Array.isArray(rows) ? rows : []) {
            lookup.set(`report:${String(rep._id)}`, {
              label: `${rep.targetType || 'item'} report (${String(rep.category || '').replaceAll('_', ' ')})`,
              summary: {
                targetType: rep.targetType || '',
                category: rep.category || '',
                status: rep.status || 'pending',
              },
            });
          }
        }
      )
    );
  }

  if (idsByType.has('review_report') && canRunQuery(ReviewReport.find)) {
    const ids = Array.from(idsByType.get('review_report'));
    queries.push(
      Promise.resolve(ReviewReport.find({ _id: { $in: ids } }).select('reason status')).then(
        (rows) => {
          for (const rr of Array.isArray(rows) ? rows : []) {
            lookup.set(`review_report:${String(rr._id)}`, {
              label: `Review report (${rr.reason || 'flagged'})`,
              summary: {
                reason: rr.reason || '',
                status: rr.status || 'open',
              },
            });
          }
        }
      )
    );
  }

  await Promise.allSettled(queries);
  return lookup;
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
      const searchClauses = [
        { reason: safeRegex },
        { adminEmail: safeRegex },
        { action: safeRegex },
        { targetType: safeRegex },
        { 'metadata.targetEmail': safeRegex },
        { 'metadata.targetName': safeRegex },
        { 'metadata.title': safeRegex },
      ];
      if (canRunQuery(User.find)) {
        const matchingUsers = await User.find({
          $or: [{ name: safeRegex }, { email: safeRegex }],
        }).select('_id');
        if (Array.isArray(matchingUsers) && matchingUsers.length > 0) {
          searchClauses.push({
            targetType: 'user',
            targetId: { $in: matchingUsers.map((u) => u._id) },
          });
        }
      }
      query.$or = searchClauses;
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

    const targetLookup = await resolveAuditTargets(docs);

    return {
      logs: docs.map((doc) => toAuditLogDTO(doc, targetLookup)),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / filters.limit)),
      },
    };
  },
};
