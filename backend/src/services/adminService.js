import mongoose from 'mongoose';
import {
  Announcement,
  Order,
  PlatformSettings,
  Proposal,
  Report,
  Review,
  ReviewReport,
  Task,
  User,
} from '../models/index.js';
import { disconnectUserSockets, emitToUser, getIO } from '../socket/index.js';
import { AppError } from '../utils/AppError.js';
import { toOrderDTO } from '../utils/orderDto.js';
import { toReviewDTO } from '../utils/reviewDto.js';
import { toTaskDTO } from '../utils/taskDto.js';
import { toAdminUserDTO } from '../utils/userDto.js';
import { auditService, escapeRegex } from './auditService.js';
import {
  platformSettingsService,
  serializePlatformSettings,
  toAnnouncementDTO,
} from './platformSettingsService.js';
import { reviewService } from './reviewService.js';

function buildPagination(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

function serializeAdminTask(doc) {
  const dto = toTaskDTO(doc, { includePickupDetails: false });
  return {
    ...dto,
    moderationStatus: doc.moderationStatus || 'visible',
    moderationReason: doc.moderationReason || '',
    moderatedAt: doc.moderatedAt || null,
  };
}

function serializeAdminReview(doc) {
  const dto = toReviewDTO(doc);
  return {
    ...dto,
    visibilityStatus: doc.visibilityStatus || 'published',
    reportCount: Number(doc.reportCount ?? 0),
    moderationReason: doc.moderationReason || '',
    moderatedAt: doc.moderatedAt || null,
  };
}

function assertModeratableUser(user, adminId) {
  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }
  if (String(user._id) === String(adminId)) {
    throw new AppError('You cannot moderate your own account.', 400, 'SELF_MODERATION_BLOCKED');
  }
  if (user.role === 'admin') {
    throw new AppError(
      'Admin accounts cannot be modified through the moderation panel.',
      403,
      'CANNOT_MODERATE_ADMIN'
    );
  }
}

async function applyUserModeration({
  userId,
  adminUser,
  req,
  reason,
  auditAction,
  nextStatus,
  suspendedUntil,
  revokeSessions = true,
  metadata = {},
}) {
  const user = await User.findById(userId).select('+moderationReason');
  assertModeratableUser(user, adminUser.id);

  const previousStatus = user.accountStatus || 'active';
  if (auditAction === 'user_banned' && previousStatus === 'banned') {
    throw new AppError('User account is already banned.', 400, 'ALREADY_BANNED');
  }
  if (auditAction === 'user_reactivated' && previousStatus === 'active') {
    throw new AppError('User account is already active.', 400, 'ACCOUNT_ALREADY_ACTIVE');
  }

  if (nextStatus !== undefined) {
    user.accountStatus = nextStatus;
    user.suspendedUntil = suspendedUntil ?? null;
  }
  user.moderationReason = reason;
  user.moderatedBy = adminUser.id;
  user.moderatedAt = new Date();
  if (revokeSessions) {
    user.tokenVersion = Number(user.tokenVersion ?? 0) + 1;
  }

  await user.save();

  if (revokeSessions) {
    disconnectUserSockets(String(user._id));
  }

  await auditService.recordAdminAudit({
    adminId: adminUser.id,
    adminEmail: adminUser.email,
    action: auditAction,
    targetType: 'user',
    targetId: user._id,
    reason,
    metadata: {
      targetName: user.name || '',
      targetEmail: user.email || '',
      previousStatus,
      nextStatus: user.accountStatus || 'active',
      suspendedUntil: user.suspendedUntil || null,
      tokenVersion: Number(user.tokenVersion ?? 0),
      ...metadata,
    },
    req,
  });

  return toAdminUserDTO(user);
}

export const adminService = {
  /**
   * High-level operational metrics and recent audit trail for the Admin Dashboard.
   */
  async getDashboardOverview() {
    const [
      totalUsers,
      totalClients,
      totalFreelancers,
      totalAdmins,
      suspendedUsers,
      bannedUsers,
      totalTasks,
      openTasks,
      hiddenTasks,
      removedTasks,
      physicalTasks,
      totalOrders,
      activeOrders,
      completedOrders,
      totalReviews,
      publishedReviews,
      hiddenReviews,
      pendingGeneralReports,
      underReviewGeneralReports,
      openReviewReports,
      recentAuditResult,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ role: 'client' }),
      User.countDocuments({ role: 'freelancer' }),
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ accountStatus: 'suspended' }),
      User.countDocuments({ accountStatus: 'banned' }),
      Task.countDocuments({}),
      Task.countDocuments({ status: 'Open', moderationStatus: { $nin: ['hidden', 'removed'] } }),
      Task.countDocuments({ moderationStatus: 'hidden' }),
      Task.countDocuments({ moderationStatus: 'removed' }),
      Task.countDocuments({ isPhysicalRequired: true }),
      Order.countDocuments({}),
      Order.countDocuments({ orderStatus: { $in: ['In Progress', 'Submitted'] } }),
      Order.countDocuments({ orderStatus: 'Completed' }),
      Review.countDocuments({}),
      Review.countDocuments({ visibilityStatus: 'published' }),
      Review.countDocuments({ visibilityStatus: 'hidden_by_moderation' }),
      Report.countDocuments({ status: 'pending' }),
      Report.countDocuments({ status: 'under_review' }),
      ReviewReport.countDocuments({ status: 'open' }),
      auditService.listAuditLogs({ page: 1, limit: 5, action: 'all', targetType: 'all', search: '' }),
    ]);

    const pendingReports = pendingGeneralReports + underReviewGeneralReports + openReviewReports;

    return {
      metrics: {
        users: {
          total: totalUsers,
          clients: totalClients,
          freelancers: totalFreelancers,
          admins: totalAdmins,
          suspended: suspendedUsers,
          banned: bannedUsers,
        },
        tasks: {
          total: totalTasks,
          open: openTasks,
          hidden: hiddenTasks,
          removed: removedTasks,
          physical: physicalTasks,
        },
        orders: {
          total: totalOrders,
          active: activeOrders,
          completed: completedOrders,
        },
        reviews: {
          total: totalReviews,
          published: publishedReviews,
          hidden: hiddenReviews,
        },
        reports: {
          pending: pendingReports,
          pendingGeneral: pendingGeneralReports,
          underReviewGeneral: underReviewGeneralReports,
          openReviewReports,
        },
      },
      recentAuditLogs: recentAuditResult.logs,
    };
  },

  /**
   * Read-only paginated user directory for admin oversight.
   */
  async listUsers(filters) {
    const query = {};

    if (filters.role && filters.role !== 'all') {
      query.role = filters.role;
    }

    if (filters.accountStatus && filters.accountStatus !== 'all') {
      query.accountStatus = filters.accountStatus;
    }

    if (filters.search) {
      const safeRegex = new RegExp(escapeRegex(filters.search), 'i');
      query.$or = [
        { name: safeRegex },
        { email: safeRegex },
        { collegeName: safeRegex },
      ];
    }

    const skip = (filters.page - 1) * filters.limit;

    const [docs, total] = await Promise.all([
      User.find(query)
        .select('+moderationReason')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(filters.limit),
      User.countDocuments(query),
    ]);

    return {
      users: docs.map(toAdminUserDTO),
      pagination: buildPagination(filters.page, filters.limit, total),
    };
  },

  /**
   * Read-only detailed user view with activity summary counts (no private secrets or chat dumps).
   */
  async getUserDetails(userId) {
    const user = await User.findById(userId).select('+moderationReason');
    if (!user) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    const [
      tasksPosted,
      proposalsSubmitted,
      ordersAsClient,
      ordersAsFreelancer,
      reviewsWritten,
      reviewsReceived,
      reportsAgainst,
    ] = await Promise.all([
      Task.countDocuments({ clientId: user._id }),
      Proposal.countDocuments({ freelancerId: user._id }),
      Order.countDocuments({ clientId: user._id }),
      Order.countDocuments({ freelancerId: user._id }),
      Review.countDocuments({ reviewerId: user._id }),
      Review.countDocuments({ revieweeId: user._id }),
      Report.countDocuments({ targetUserId: user._id }),
    ]);

    return {
      user: toAdminUserDTO(user),
      activitySummary: {
        tasksPosted,
        proposalsSubmitted,
        ordersAsClient,
        ordersAsFreelancer,
        reviewsWritten,
        reviewsReceived,
        reportsAgainst,
      },
    };
  },

  /**
   * Read-only paginated task list for admin oversight (pickup full address stays omitted in list view).
   */
  async listTasks(filters) {
    const query = {};

    if (filters.category && filters.category !== 'all') {
      query.category = filters.category;
    }

    if (filters.status && filters.status !== 'all') {
      query.status = filters.status;
    }

    if (filters.moderationStatus && filters.moderationStatus !== 'all') {
      if (filters.moderationStatus === 'visible') {
        query.$or = [
          { moderationStatus: 'visible' },
          { moderationStatus: { $exists: false } },
        ];
      } else {
        query.moderationStatus = filters.moderationStatus;
      }
    }

    if (filters.isPhysicalRequired === 'true') {
      query.isPhysicalRequired = true;
    } else if (filters.isPhysicalRequired === 'false') {
      query.isPhysicalRequired = false;
    }

    if (filters.search) {
      const safeRegex = new RegExp(escapeRegex(filters.search), 'i');
      const searchClauses = [{ title: safeRegex }, { description: safeRegex }, { category: safeRegex }];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchClauses }];
        delete query.$or;
      } else {
        query.$or = searchClauses;
      }
    }

    const skip = (filters.page - 1) * filters.limit;

    const [docs, total] = await Promise.all([
      Task.find(query)
        .select('+moderationReason')
        .populate('clientId', 'name email collegeName profilePicture rating completedJobs')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(filters.limit),
      Task.countDocuments(query),
    ]);

    return {
      tasks: docs.map(serializeAdminTask),
      pagination: buildPagination(filters.page, filters.limit, total),
    };
  },

  /**
   * Strictly read-only order list for operational monitoring.
   */
  async listOrders(filters) {
    const query = {};

    if (filters.orderStatus && filters.orderStatus !== 'all') {
      query.orderStatus = filters.orderStatus;
    }

    if (filters.search) {
      const safeRegex = new RegExp(escapeRegex(filters.search), 'i');
      const [matchingTaskIds, matchingUserIds] = await Promise.all([
        Task.find({ title: safeRegex }).distinct('_id'),
        User.find({ $or: [{ name: safeRegex }, { email: safeRegex }] }).distinct('_id'),
      ]);

      const orClauses = [
        { taskId: { $in: matchingTaskIds } },
        { clientId: { $in: matchingUserIds } },
        { freelancerId: { $in: matchingUserIds } },
      ];
      if (mongoose.Types.ObjectId.isValid(filters.search)) {
        orClauses.push({ _id: new mongoose.Types.ObjectId(filters.search) });
      }
      query.$or = orClauses;
    }

    const skip = (filters.page - 1) * filters.limit;

    const [docs, total] = await Promise.all([
      Order.find(query)
        .populate('taskId', 'title category isPhysicalRequired moderationStatus')
        .populate('clientId', 'name email collegeName profilePicture')
        .populate('freelancerId', 'name email collegeName profilePicture')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(filters.limit),
      Order.countDocuments(query),
    ]);

    return {
      orders: docs.map((doc) => ({
        ...toOrderDTO(doc),
        taskModerationStatus: doc.taskId?.moderationStatus || 'visible',
      })),
      pagination: buildPagination(filters.page, filters.limit, total),
    };
  },

  /**
   * Strictly read-only detailed order inspection including linked moderation reports.
   */
  async getOrderDetails(orderId) {
    const order = await Order.findById(orderId)
      .populate(
        'taskId',
        'title description category status isPhysicalRequired pickupPoint moderationStatus'
      )
      .populate('clientId', 'name email collegeName profilePicture accountStatus')
      .populate('freelancerId', 'name email collegeName profilePicture accountStatus');

    if (!order) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }

    const [orderReports, orderReviews] = await Promise.all([
      Report.find({ targetType: 'order', targetId: order._id })
        .populate('reporterId', 'name email role')
        .sort({ createdAt: -1 }),
      Review.find({ orderId: order._id }).select('_id'),
    ]);

    const reviewIds = orderReviews.map((r) => r._id);
    const reviewReports =
      reviewIds.length > 0
        ? await ReviewReport.find({ reviewId: { $in: reviewIds } })
            .populate('reporterId', 'name email role')
            .sort({ createdAt: -1 })
        : [];

    return {
      order: {
        ...toOrderDTO(order),
        taskModerationStatus: order.taskId?.moderationStatus || 'visible',
      },
      relatedReports: {
        orderReports,
        reviewReports,
      },
    };
  },

  /**
   * Read-only paginated review listing for moderation triage (never returns privateFeedback).
   */
  async listReviews(filters) {
    const query = {};

    if (filters.visibilityStatus && filters.visibilityStatus !== 'all') {
      query.visibilityStatus = filters.visibilityStatus;
    }

    if (filters.reportedOnly === 'true') {
      query.reportCount = { $gt: 0 };
    }

    if (filters.search) {
      const safeRegex = new RegExp(escapeRegex(filters.search), 'i');
      const matchingUserIds = await User.find({
        $or: [{ name: safeRegex }, { email: safeRegex }],
      }).distinct('_id');
      query.$or = [
        { comment: safeRegex },
        { reviewerId: { $in: matchingUserIds } },
        { revieweeId: { $in: matchingUserIds } },
      ];
    }

    const skip = (filters.page - 1) * filters.limit;

    const [docs, total] = await Promise.all([
      Review.find(query)
        .select('+moderationReason')
        .populate('reviewerId', 'name email profilePicture collegeName')
        .populate('revieweeId', 'name email profilePicture collegeName')
        .populate('orderId', 'taskId orderStatus')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(filters.limit),
      Review.countDocuments(query),
    ]);

    return {
      reviews: docs.map(serializeAdminReview),
      pagination: buildPagination(filters.page, filters.limit, total),
    };
  },

  async listAuditLogs(filters) {
    return auditService.listAuditLogs(filters);
  },

  async suspendUser(userId, { reason, durationDays }, { adminUser, req }) {
    const suspendedUntil = durationDays
      ? new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000)
      : null;

    const user = await applyUserModeration({
      userId,
      adminUser,
      req,
      reason,
      auditAction: 'user_suspended',
      nextStatus: 'suspended',
      suspendedUntil,
      revokeSessions: true,
      metadata: { durationDays: durationDays || null },
    });
    return { user };
  },

  async banUser(userId, { reason }, { adminUser, req }) {
    const user = await applyUserModeration({
      userId,
      adminUser,
      req,
      reason,
      auditAction: 'user_banned',
      nextStatus: 'banned',
      suspendedUntil: null,
      revokeSessions: true,
    });
    return { user };
  },

  async reactivateUser(userId, { reason }, { adminUser, req }) {
    const user = await applyUserModeration({
      userId,
      adminUser,
      req,
      reason,
      auditAction: 'user_reactivated',
      nextStatus: 'active',
      suspendedUntil: null,
      revokeSessions: false,
    });
    return { user };
  },

  async revokeUserSessions(userId, { reason }, { adminUser, req }) {
    const user = await applyUserModeration({
      userId,
      adminUser,
      req,
      reason,
      auditAction: 'user_sessions_revoked',
      nextStatus: undefined,
      suspendedUntil: undefined,
      revokeSessions: true,
    });
    return { user };
  },

  async moderateTask(taskId, { moderationStatus, reason }, { adminUser, req }) {
    const task = await Task.findById(taskId)
      .select('+moderationReason')
      .populate('clientId', 'name email collegeName profilePicture rating completedJobs');
    if (!task) {
      throw new AppError('Task not found.', 404, 'TASK_NOT_FOUND');
    }

    const previousModerationStatus = task.moderationStatus || 'visible';
    if (previousModerationStatus === moderationStatus) {
      throw new AppError(
        `Task is already marked as ${moderationStatus}.`,
        400,
        'NO_STATE_CHANGE'
      );
    }

    task.moderationStatus = moderationStatus;
    task.moderationReason = reason;
    task.moderatedBy = adminUser.id;
    task.moderatedAt = new Date();
    await task.save();

    const actionMap = {
      hidden: 'task_hidden',
      removed: 'task_removed',
      visible: 'task_restored',
    };

    await auditService.recordAdminAudit({
      adminId: adminUser.id,
      adminEmail: adminUser.email,
      action: actionMap[moderationStatus],
      targetType: 'task',
      targetId: task._id,
      reason,
      metadata: {
        previousModerationStatus,
        nextModerationStatus: moderationStatus,
      },
      req,
    });

    const ownerId = String(task.clientId?._id || task.clientId || '');
    if (ownerId) {
      emitToUser(ownerId, 'moderation:task_updated', {
        taskId: String(task._id),
        moderationStatus,
      });
    }

    return { task: serializeAdminTask(task) };
  },

  async moderateReview(reviewId, { action, reason }, { adminUser, req }) {
    const review = await Review.findById(reviewId)
      .select('+moderationReason')
      .populate('reviewerId', 'name email profilePicture collegeName')
      .populate('revieweeId', 'name email profilePicture collegeName')
      .populate('orderId', 'taskId orderStatus');
    if (!review) {
      throw new AppError('Review not found.', 404, 'REVIEW_NOT_FOUND');
    }

    const previousVisibility = review.visibilityStatus || 'published';
    let nextVisibility;
    let auditAction;

    if (action === 'hide') {
      if (previousVisibility === 'hidden_by_moderation') {
        throw new AppError('Review is already hidden by moderation.', 400, 'ALREADY_HIDDEN');
      }
      nextVisibility = 'hidden_by_moderation';
      auditAction = 'review_hidden';
    } else {
      if (previousVisibility !== 'hidden_by_moderation') {
        throw new AppError(
          'Only moderation-hidden reviews can be restored.',
          400,
          'REVIEW_NOT_HIDDEN'
        );
      }
      nextVisibility =
        review.publishedAt || review.revealReason ? 'published' : 'pending_counterpart';
      auditAction = 'review_restored';
    }

    review.visibilityStatus = nextVisibility;
    review.moderationReason = reason;
    review.moderatedBy = adminUser.id;
    review.moderatedAt = new Date();
    await review.save();

    const revieweeId = String(
      review.revieweeId?._id || review.revieweeId || review.freelancerId?._id || review.freelancerId || ''
    );
    if (revieweeId) {
      await reviewService.recalculateUserRating(revieweeId);
      emitToUser(revieweeId, 'review:updated', {
        reviewId: String(review._id),
        visibilityStatus: nextVisibility,
      });
    }

    await auditService.recordAdminAudit({
      adminId: adminUser.id,
      adminEmail: adminUser.email,
      action: auditAction,
      targetType: 'review',
      targetId: review._id,
      reason,
      metadata: {
        previousVisibility,
        nextVisibility,
        revieweeId,
      },
      req,
    });

    return { review: serializeAdminReview(review) };
  },

  /**
   * Unified triage view combining general Reports and separate ReviewReport records.
   */
  async listReports(filters) {
    const [generalDocs, reviewReportDocs] = await Promise.all([
      Report.find({})
        .populate('reporterId', 'name email role')
        .populate('targetUserId', 'name email role accountStatus')
        .sort({ createdAt: -1 }),
      ReviewReport.find({})
        .populate('reporterId', 'name email role')
        .populate({
          path: 'reviewId',
          select:
            'reviewerId revieweeId overallRating rating comment visibilityStatus reportCount orderId',
          populate: [
            { path: 'reviewerId', select: 'name email role accountStatus' },
            { path: 'revieweeId', select: 'name email role accountStatus' },
          ],
        })
        .sort({ createdAt: -1 }),
    ]);

    const normalizedGeneral = (Array.isArray(generalDocs) ? generalDocs : []).map((doc) => {
      const r = typeof doc.toObject === 'function' ? doc.toObject() : doc;
      const isPopReporter = r.reporterId && typeof r.reporterId === 'object' && r.reporterId.email;
      const isPopTargetUser =
        r.targetUserId && typeof r.targetUserId === 'object' && r.targetUserId.email;

      return {
        id: String(r._id || r.id),
        source: 'general',
        targetType: r.targetType,
        targetId: String(r.targetId),
        targetUserId: isPopTargetUser
          ? String(r.targetUserId._id)
          : r.targetUserId
          ? String(r.targetUserId)
          : null,
        targetSummary: {
          label: isPopTargetUser
            ? `${r.targetUserId.name} (${r.targetUserId.email})`
            : `${r.targetType} #${String(r.targetId).slice(-6)}`,
          targetUserStatus: isPopTargetUser ? r.targetUserId.accountStatus || 'active' : null,
        },
        category: r.category,
        reason: r.reason,
        details: r.details || '',
        status: r.status || 'pending',
        rawStatus: r.status || 'pending',
        reporter: isPopReporter
          ? {
              id: String(r.reporterId._id),
              name: r.reporterId.name || 'User',
              email: r.reporterId.email || '',
              role: r.reporterId.role || '',
            }
          : { id: String(r.reporterId || ''), name: 'User', email: '', role: '' },
        resolutionNote: r.resolutionNote || '',
        actionTaken: r.actionTaken || '',
        resolvedAt: r.resolvedAt || null,
        createdAt: r.createdAt,
      };
    });

    const mapReviewReportStatus = (raw) => {
      if (raw === 'action_taken') return 'resolved';
      if (raw === 'reviewed_dismissed') return 'dismissed';
      return 'pending';
    };

    const normalizedReviewReports = (Array.isArray(reviewReportDocs) ? reviewReportDocs : []).map(
      (doc) => {
        const rr = typeof doc.toObject === 'function' ? doc.toObject() : doc;
        const isPopReporter =
          rr.reporterId && typeof rr.reporterId === 'object' && rr.reporterId.email;
        const popReview =
          rr.reviewId && typeof rr.reviewId === 'object' && rr.reviewId._id ? rr.reviewId : null;
        const authorObj =
          popReview?.reviewerId && typeof popReview.reviewerId === 'object'
            ? popReview.reviewerId
            : null;

        return {
          id: String(rr._id || rr.id),
          source: 'review',
          targetType: 'review',
          targetId: popReview ? String(popReview._id) : String(rr.reviewId || ''),
          targetUserId: authorObj
            ? String(authorObj._id)
            : popReview?.reviewerId
            ? String(popReview.reviewerId)
            : null,
          targetSummary: {
            label: popReview
              ? `Review (${Number(popReview.overallRating ?? popReview.rating ?? 0)}/5) by ${
                  authorObj?.name || 'Participant'
                }`
              : `Review #${String(rr.reviewId || '').slice(-6)}`,
            snippet: popReview?.comment || '',
            visibilityStatus: popReview?.visibilityStatus || 'published',
            reportCount: Number(popReview?.reportCount ?? 1),
          },
          category: rr.reason,
          reason: rr.reason,
          details: rr.details || '',
          status: mapReviewReportStatus(rr.status),
          rawStatus: rr.status || 'open',
          reporter: isPopReporter
            ? {
                id: String(rr.reporterId._id),
                name: rr.reporterId.name || 'User',
                email: rr.reporterId.email || '',
                role: rr.reporterId.role || '',
              }
            : { id: String(rr.reporterId || ''), name: 'User', email: '', role: '' },
          resolutionNote: '',
          actionTaken: rr.status === 'action_taken' ? 'moderation_action_taken' : '',
          resolvedAt: rr.status === 'open' ? null : rr.updatedAt || null,
          createdAt: rr.createdAt,
        };
      }
    );

    const combined = [...normalizedGeneral, ...normalizedReviewReports].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const summary = {
      total: combined.length,
      pending: combined.filter((item) => item.status === 'pending').length,
      underReview: combined.filter((item) => item.status === 'under_review').length,
      resolved: combined.filter((item) => item.status === 'resolved').length,
      dismissed: combined.filter((item) => item.status === 'dismissed').length,
      generalCount: normalizedGeneral.length,
      reviewReportCount: normalizedReviewReports.length,
    };

    let filtered = combined;
    if (filters.source && filters.source !== 'all') {
      filtered = filtered.filter((item) => item.source === filters.source);
    }
    if (filters.status && filters.status !== 'all') {
      filtered = filtered.filter((item) => item.status === filters.status);
    }
    if (filters.search) {
      const safeRegex = new RegExp(escapeRegex(filters.search), 'i');
      filtered = filtered.filter(
        (item) =>
          safeRegex.test(item.reason) ||
          safeRegex.test(item.details) ||
          safeRegex.test(item.category) ||
          safeRegex.test(item.reporter?.name || '') ||
          safeRegex.test(item.reporter?.email || '') ||
          safeRegex.test(item.targetSummary?.label || '')
      );
    }

    const total = filtered.length;
    const start = (filters.page - 1) * filters.limit;
    const paged = filtered.slice(start, start + filters.limit);

    return {
      reports: paged,
      summary,
      pagination: buildPagination(filters.page, filters.limit, total),
    };
  },

  async resolveReport(
    reportId,
    { source, status, reason, resolutionNote = '', moderationAction = 'none', suspensionDays },
    { adminUser, req }
  ) {
    let resolvedSource = source;
    let reportDoc = null;
    let reviewReportDoc = null;

    if (resolvedSource === 'review') {
      reviewReportDoc = await ReviewReport.findById(reportId);
    } else if (resolvedSource === 'general') {
      reportDoc = await Report.findById(reportId);
    } else {
      reportDoc = await Report.findById(reportId);
      if (reportDoc) {
        resolvedSource = 'general';
      } else {
        reviewReportDoc = await ReviewReport.findById(reportId);
        if (reviewReportDoc) {
          resolvedSource = 'review';
        }
      }
    }

    if (!reportDoc && !reviewReportDoc) {
      throw new AppError('Report not found.', 404, 'REPORT_NOT_FOUND');
    }

    // Apply optional linked moderation action consistently through Stage 3 audited services
    if (moderationAction && moderationAction !== 'none') {
      if (resolvedSource === 'review') {
        const targetReviewId = String(reviewReportDoc.reviewId?._id || reviewReportDoc.reviewId);
        if (moderationAction === 'hide_review') {
          await this.moderateReview(
            targetReviewId,
            { action: 'hide', reason },
            { adminUser, req }
          );
        } else if (moderationAction === 'suspend_user' || moderationAction === 'ban_user') {
          const rev = await Review.findById(targetReviewId);
          const targetUserId = String(
            rev?.reviewerId?._id ||
              rev?.reviewerId ||
              rev?.clientId?._id ||
              rev?.clientId ||
              ''
          );
          if (!targetUserId) {
            throw new AppError('Unable to locate review author for moderation.', 400, 'INVALID_MODERATION_ACTION');
          }
          if (moderationAction === 'suspend_user') {
            await this.suspendUser(
              targetUserId,
              { reason, durationDays: suspensionDays },
              { adminUser, req }
            );
          } else {
            await this.banUser(targetUserId, { reason }, { adminUser, req });
          }
        } else {
          throw new AppError(
            `Moderation action "${moderationAction}" is not valid for a review report.`,
            400,
            'INVALID_MODERATION_ACTION'
          );
        }
      } else {
        const targetType = reportDoc.targetType;
        const targetId = String(reportDoc.targetId);
        const targetUserId =
          targetType === 'user'
            ? targetId
            : reportDoc.targetUserId
            ? String(reportDoc.targetUserId?._id || reportDoc.targetUserId)
            : '';

        if (moderationAction === 'hide_task' || moderationAction === 'remove_task') {
          if (targetType !== 'task') {
            throw new AppError(
              'Task moderation action can only be applied to a task report.',
              400,
              'INVALID_MODERATION_ACTION'
            );
          }
          await this.moderateTask(
            targetId,
            {
              moderationStatus: moderationAction === 'hide_task' ? 'hidden' : 'removed',
              reason,
            },
            { adminUser, req }
          );
        } else if (moderationAction === 'suspend_user' || moderationAction === 'ban_user') {
          if (!targetUserId) {
            throw new AppError(
              'No target user is linked to this report.',
              400,
              'INVALID_MODERATION_ACTION'
            );
          }
          if (moderationAction === 'suspend_user') {
            await this.suspendUser(
              targetUserId,
              { reason, durationDays: suspensionDays },
              { adminUser, req }
            );
          } else {
            await this.banUser(targetUserId, { reason }, { adminUser, req });
          }
        } else {
          throw new AppError(
            `Moderation action "${moderationAction}" is not valid for targetType "${targetType}".`,
            400,
            'INVALID_MODERATION_ACTION'
          );
        }
      }
    }

    if (resolvedSource === 'review') {
      const previousRawStatus = reviewReportDoc.status;
      const nextRawStatus =
        status === 'resolved'
          ? 'action_taken'
          : status === 'dismissed'
          ? 'reviewed_dismissed'
          : 'open';

      reviewReportDoc.status = nextRawStatus;
      await reviewReportDoc.save();

      const auditAction =
        status === 'resolved'
          ? 'review_report_resolved'
          : status === 'dismissed'
          ? 'review_report_dismissed'
          : 'review_report_updated';

      await auditService.recordAdminAudit({
        adminId: adminUser.id,
        adminEmail: adminUser.email,
        action: auditAction,
        targetType: 'review_report',
        targetId: reviewReportDoc._id,
        reason,
        metadata: {
          previousStatus: previousRawStatus,
          nextStatus: nextRawStatus,
          moderationAction,
          resolutionNote,
        },
        req,
      });

      return {
        report: {
          id: String(reviewReportDoc._id),
          source: 'review',
          status,
          rawStatus: nextRawStatus,
          actionTaken: moderationAction !== 'none' ? moderationAction : '',
          resolutionNote,
        },
      };
    }

    const previousStatus = reportDoc.status;
    reportDoc.status = status;
    reportDoc.assignedAdminId = adminUser.id;
    reportDoc.resolutionNote = resolutionNote;
    reportDoc.actionTaken = moderationAction !== 'none' ? moderationAction : reportDoc.actionTaken;
    if (status === 'resolved' || status === 'dismissed') {
      reportDoc.resolvedBy = adminUser.id;
      reportDoc.resolvedAt = new Date();
    } else {
      reportDoc.resolvedBy = null;
      reportDoc.resolvedAt = null;
    }
    await reportDoc.save();

    const auditAction =
      status === 'resolved'
        ? 'report_resolved'
        : status === 'dismissed'
        ? 'report_dismissed'
        : 'report_updated';

    await auditService.recordAdminAudit({
      adminId: adminUser.id,
      adminEmail: adminUser.email,
      action: auditAction,
      targetType: 'report',
      targetId: reportDoc._id,
      reason,
      metadata: {
        previousStatus,
        nextStatus: status,
        moderationAction,
        resolutionNote,
      },
      req,
    });

    return {
      report: {
        id: String(reportDoc._id),
        source: 'general',
        status: reportDoc.status,
        rawStatus: reportDoc.status,
        actionTaken: reportDoc.actionTaken || '',
        resolutionNote: reportDoc.resolutionNote || '',
        resolvedAt: reportDoc.resolvedAt || null,
      },
    };
  },

  async listAnnouncements(filters) {
    const query = {};

    if (filters.isActive === 'true') query.isActive = true;
    else if (filters.isActive === 'false') query.isActive = false;

    if (filters.audienceFilter && filters.audienceFilter !== 'any') {
      query.audience = filters.audienceFilter;
    }

    if (filters.search) {
      const safeRegex = new RegExp(escapeRegex(filters.search), 'i');
      query.$or = [{ title: safeRegex }, { message: safeRegex }];
    }

    const skip = (filters.page - 1) * filters.limit;

    const [docs, total] = await Promise.all([
      Announcement.find(query)
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(filters.limit),
      Announcement.countDocuments(query),
    ]);

    return {
      announcements: docs.map(toAnnouncementDTO),
      pagination: buildPagination(filters.page, filters.limit, total),
    };
  },

  async createAnnouncement(
    { title, message, severity = 'info', audience = 'all', expiresAt = null, reason },
    { adminUser, req }
  ) {
    const created = await Announcement.create({
      title,
      message,
      severity,
      audience,
      expiresAt: expiresAt || null,
      isActive: true,
      createdBy: adminUser.id,
    });

    await created.populate('createdBy', 'name email');
    const dto = toAnnouncementDTO(created);

    await auditService.recordAdminAudit({
      adminId: adminUser.id,
      adminEmail: adminUser.email,
      action: 'announcement_created',
      targetType: 'announcement',
      targetId: created._id,
      reason,
      metadata: { title, severity, audience, expiresAt: expiresAt || null },
      req,
    });

    getIO()?.emit('platform:announcement', dto);

    return { announcement: dto };
  },

  async deactivateAnnouncement(announcementId, { reason }, { adminUser, req }) {
    const announcement = await Announcement.findById(announcementId).populate(
      'createdBy',
      'name email'
    );
    if (!announcement) {
      throw new AppError('Announcement not found.', 404, 'ANNOUNCEMENT_NOT_FOUND');
    }
    if (!announcement.isActive) {
      throw new AppError('Announcement is already inactive.', 400, 'ALREADY_INACTIVE');
    }

    announcement.isActive = false;
    announcement.deactivatedBy = adminUser.id;
    announcement.deactivatedAt = new Date();
    await announcement.save();

    await auditService.recordAdminAudit({
      adminId: adminUser.id,
      adminEmail: adminUser.email,
      action: 'announcement_deactivated',
      targetType: 'announcement',
      targetId: announcement._id,
      reason,
      metadata: { title: announcement.title },
      req,
    });

    getIO()?.emit('platform:announcement_deactivated', {
      id: String(announcement._id),
    });

    return { announcement: toAnnouncementDTO(announcement) };
  },

  async getSettings() {
    const settings = await platformSettingsService.getEffectiveSettings({
      includeAdminMeta: true,
    });
    return { settings };
  },

  async updateSettings(payload, { adminUser, req }) {
    const previous = await platformSettingsService.getEffectiveSettings({
      includeAdminMeta: true,
    });

    const updates = {
      updatedBy: adminUser.id,
      lastChangeReason: payload.reason,
    };
    if (payload.registrationsEnabled !== undefined) {
      updates.registrationsEnabled = payload.registrationsEnabled;
    }
    if (payload.taskPostingEnabled !== undefined) {
      updates.taskPostingEnabled = payload.taskPostingEnabled;
    }
    if (payload.maintenanceMode !== undefined) {
      updates.maintenanceMode = payload.maintenanceMode;
    }
    if (payload.maintenanceMessage !== undefined) {
      updates.maintenanceMessage = payload.maintenanceMessage;
    }
    if (payload.supportEmail !== undefined) {
      updates.supportEmail = payload.supportEmail.toLowerCase();
    }

    const updatedDoc = await PlatformSettings.findOneAndUpdate(
      { key: 'global' },
      { $set: updates, $setOnInsert: { key: 'global' } },
      { upsert: true, new: true }
    );

    const nextSettings = serializePlatformSettings(updatedDoc, { includeAdminMeta: true });

    await auditService.recordAdminAudit({
      adminId: adminUser.id,
      adminEmail: adminUser.email,
      action: 'settings_updated',
      targetType: 'settings',
      targetId: 'global',
      reason: payload.reason,
      metadata: {
        previous: {
          registrationsEnabled: previous.registrationsEnabled,
          taskPostingEnabled: previous.taskPostingEnabled,
          maintenanceMode: previous.maintenanceMode,
        },
        next: {
          registrationsEnabled: nextSettings.registrationsEnabled,
          taskPostingEnabled: nextSettings.taskPostingEnabled,
          maintenanceMode: nextSettings.maintenanceMode,
        },
      },
      req,
    });

    getIO()?.emit('platform:settings_updated', serializePlatformSettings(updatedDoc));

    return { settings: nextSettings };
  },
};
