import { Router } from 'express';
import {
  banAdminUser,
  createAdminAnnouncement,
  deactivateAdminAnnouncement,
  getAdminDashboard,
  getAdminOrderDetails,
  getAdminSettings,
  getAdminUserDetails,
  listAdminAnnouncements,
  listAdminAuditLogs,
  listAdminOrders,
  listAdminReports,
  listAdminReviews,
  listAdminTasks,
  listAdminUsers,
  moderateAdminReview,
  moderateAdminTask,
  reactivateAdminUser,
  resolveAdminReport,
  revokeAdminUserSessions,
  suspendAdminUser,
  updateAdminSettings,
} from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { adminRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  adminActionReasonSchema,
  adminIdParamSchema,
  createAnnouncementSchema,
  listAdminAnnouncementsQuerySchema,
  listAdminOrdersQuerySchema,
  listAdminReportsQuerySchema,
  listAdminReviewsQuerySchema,
  listAdminTasksQuerySchema,
  listAdminUsersQuerySchema,
  listAuditLogsQuerySchema,
  moderateReviewSchema,
  moderateTaskSchema,
  resolveAdminReportSchema,
  suspendUserSchema,
  updatePlatformSettingsSchema,
} from '../validators/adminValidators.js';

const router = Router();

// Every admin route requires verified JWT, active account status, admin role, and rate limiting.
router.use(requireAuth, requireRole('admin'), adminRateLimiter);

router.get('/dashboard', getAdminDashboard);

router.get('/users', validate({ query: listAdminUsersQuerySchema }), listAdminUsers);
router.get('/users/:id', validate({ params: adminIdParamSchema }), getAdminUserDetails);
router.patch(
  '/users/:id/suspend',
  validate({ params: adminIdParamSchema, body: suspendUserSchema }),
  suspendAdminUser
);
router.patch(
  '/users/:id/ban',
  validate({ params: adminIdParamSchema, body: adminActionReasonSchema }),
  banAdminUser
);
router.patch(
  '/users/:id/reactivate',
  validate({ params: adminIdParamSchema, body: adminActionReasonSchema }),
  reactivateAdminUser
);
router.post(
  '/users/:id/revoke-sessions',
  validate({ params: adminIdParamSchema, body: adminActionReasonSchema }),
  revokeAdminUserSessions
);

router.get('/tasks', validate({ query: listAdminTasksQuerySchema }), listAdminTasks);
router.patch(
  '/tasks/:id/moderate',
  validate({ params: adminIdParamSchema, body: moderateTaskSchema }),
  moderateAdminTask
);

// Strictly read-only order oversight endpoints (no order/financial mutations permitted)
router.get('/orders', validate({ query: listAdminOrdersQuerySchema }), listAdminOrders);
router.get('/orders/:id', validate({ params: adminIdParamSchema }), getAdminOrderDetails);

router.get('/reviews', validate({ query: listAdminReviewsQuerySchema }), listAdminReviews);
router.patch(
  '/reviews/:id/moderate',
  validate({ params: adminIdParamSchema, body: moderateReviewSchema }),
  moderateAdminReview
);

// Unified Reports & Complaints (combines Report + separate ReviewReport models)
router.get('/reports', validate({ query: listAdminReportsQuerySchema }), listAdminReports);
router.patch(
  '/reports/:id',
  validate({ params: adminIdParamSchema, body: resolveAdminReportSchema }),
  resolveAdminReport
);

// Platform Announcements
router.get(
  '/announcements',
  validate({ query: listAdminAnnouncementsQuerySchema }),
  listAdminAnnouncements
);
router.post(
  '/announcements',
  validate({ body: createAnnouncementSchema }),
  createAdminAnnouncement
);
router.patch(
  '/announcements/:id/deactivate',
  validate({ params: adminIdParamSchema, body: adminActionReasonSchema }),
  deactivateAdminAnnouncement
);

// Platform Settings (singleton)
router.get('/settings', getAdminSettings);
router.patch('/settings', validate({ body: updatePlatformSettingsSchema }), updateAdminSettings);

// Read-only append-only audit log inspection (no mutation/deletion endpoints)
router.get('/audit-logs', validate({ query: listAuditLogsQuerySchema }), listAdminAuditLogs);

export default router;
