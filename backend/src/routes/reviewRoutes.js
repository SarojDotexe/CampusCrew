import { Router } from 'express';
import {
  editReview,
  getFreelancerReviews,
  getOrderReviewStatus,
  getPendingReviews,
  getUserReviews,
  reportReview,
  submitReview,
} from '../controllers/reviewController.js';
import { requireAuth } from '../middleware/auth.js';
import { reviewActionRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  createReviewSchema,
  editReviewSchema,
  freelancerIdParamSchema,
  listUserReviewsQuerySchema,
  orderIdParamSchema,
  reportReviewSchema,
  reviewIdParamSchema,
  userIdParamSchema,
} from '../validators/reviewValidators.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  reviewActionRateLimiter,
  validate({ body: createReviewSchema }),
  submitReview
);

router.get('/pending', requireAuth, getPendingReviews);

router.get(
  '/order/:orderId',
  requireAuth,
  validate({ params: orderIdParamSchema }),
  getOrderReviewStatus
);

router.get(
  '/user/:userId',
  validate({ params: userIdParamSchema, query: listUserReviewsQuerySchema }),
  getUserReviews
);

router.get(
  '/freelancer/:freelancerId',
  validate({ params: freelancerIdParamSchema, query: listUserReviewsQuerySchema }),
  getFreelancerReviews
);

router.patch(
  '/:id',
  requireAuth,
  reviewActionRateLimiter,
  validate({ params: reviewIdParamSchema, body: editReviewSchema }),
  editReview
);

router.post(
  '/:id/report',
  requireAuth,
  reviewActionRateLimiter,
  validate({ params: reviewIdParamSchema, body: reportReviewSchema }),
  reportReview
);

export default router;
