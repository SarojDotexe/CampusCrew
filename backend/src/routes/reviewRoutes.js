import { Router } from 'express';
import { getFreelancerReviews, submitReview } from '../controllers/reviewController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createReviewSchema, freelancerIdParamSchema } from '../validators/reviewValidators.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  requireRole('client'),
  validate({ body: createReviewSchema }),
  submitReview
);

router.get(
  '/freelancer/:freelancerId',
  validate({ params: freelancerIdParamSchema }),
  getFreelancerReviews
);

export default router;
