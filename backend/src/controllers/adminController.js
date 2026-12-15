import { adminService } from '../services/adminService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getAdminDashboard = asyncHandler(async (_req, res) => {
  const dashboard = await adminService.getDashboardOverview();
  res.status(200).json({
    success: true,
    dashboard,
  });
});

export const listAdminUsers = asyncHandler(async (req, res) => {
  const result = await adminService.listUsers(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getAdminUserDetails = asyncHandler(async (req, res) => {
  const result = await adminService.getUserDetails(req.params.id);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const listAdminTasks = asyncHandler(async (req, res) => {
  const result = await adminService.listTasks(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const listAdminOrders = asyncHandler(async (req, res) => {
  const result = await adminService.listOrders(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getAdminOrderDetails = asyncHandler(async (req, res) => {
  const result = await adminService.getOrderDetails(req.params.id);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const listAdminReviews = asyncHandler(async (req, res) => {
  const result = await adminService.listReviews(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const listAdminAuditLogs = asyncHandler(async (req, res) => {
  const result = await adminService.listAuditLogs(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

function buildAdminContext(req) {
  return {
    adminUser: {
      id: req.user.id,
      email: req.user.doc?.email || '',
    },
    req,
  };
}

export const suspendAdminUser = asyncHandler(async (req, res) => {
  const result = await adminService.suspendUser(req.params.id, req.body, buildAdminContext(req));
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const banAdminUser = asyncHandler(async (req, res) => {
  const result = await adminService.banUser(req.params.id, req.body, buildAdminContext(req));
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const reactivateAdminUser = asyncHandler(async (req, res) => {
  const result = await adminService.reactivateUser(req.params.id, req.body, buildAdminContext(req));
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const revokeAdminUserSessions = asyncHandler(async (req, res) => {
  const result = await adminService.revokeUserSessions(
    req.params.id,
    req.body,
    buildAdminContext(req)
  );
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const moderateAdminTask = asyncHandler(async (req, res) => {
  const result = await adminService.moderateTask(req.params.id, req.body, buildAdminContext(req));
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const moderateAdminReview = asyncHandler(async (req, res) => {
  const result = await adminService.moderateReview(req.params.id, req.body, buildAdminContext(req));
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const listAdminReports = asyncHandler(async (req, res) => {
  const result = await adminService.listReports(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const resolveAdminReport = asyncHandler(async (req, res) => {
  const result = await adminService.resolveReport(req.params.id, req.body, buildAdminContext(req));
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const listAdminAnnouncements = asyncHandler(async (req, res) => {
  const result = await adminService.listAnnouncements(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const createAdminAnnouncement = asyncHandler(async (req, res) => {
  const result = await adminService.createAnnouncement(req.body, buildAdminContext(req));
  res.status(201).json({
    success: true,
    ...result,
  });
});

export const deactivateAdminAnnouncement = asyncHandler(async (req, res) => {
  const result = await adminService.deactivateAnnouncement(
    req.params.id,
    req.body,
    buildAdminContext(req)
  );
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getAdminSettings = asyncHandler(async (_req, res) => {
  const result = await adminService.getSettings();
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const updateAdminSettings = asyncHandler(async (req, res) => {
  const result = await adminService.updateSettings(req.body, buildAdminContext(req));
  res.status(200).json({
    success: true,
    ...result,
  });
});
