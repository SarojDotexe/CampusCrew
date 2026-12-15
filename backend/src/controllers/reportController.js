import { reportService } from '../services/reportService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createReport = asyncHandler(async (req, res) => {
  const report = await reportService.createReport(req.body, req.user.id);
  res.status(201).json({
    success: true,
    report,
  });
});

export const getMyReports = asyncHandler(async (req, res) => {
  const reports = await reportService.listMyReports(req.user.id);
  res.status(200).json({
    success: true,
    reports,
  });
});
