import { Router } from 'express';
import { createReport, getMyReports } from '../controllers/reportController.js';
import { requireAuth } from '../middleware/auth.js';
import { reviewActionRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { createReportSchema } from '../validators/reportValidators.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  reviewActionRateLimiter,
  validate({ body: createReportSchema }),
  createReport
);
router.get('/my', requireAuth, getMyReports);

export default router;
