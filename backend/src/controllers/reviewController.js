import { reviewService } from '../services/reviewService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const submitReview = asyncHandler(async (req, res) => {
  const result = await reviewService.submitReview(req.body, req.user.id);
  res.status(201).json({
    success: true,
    ...result,
  });
});

export const editReview = asyncHandler(async (req, res) => {
  const review = await reviewService.editReview(req.params.id, req.body, req.user.id);
  res.status(200).json({
    success: true,
    review,
  });
});

export const getPendingReviews = asyncHandler(async (req, res) => {
  const pendingReviews = await reviewService.getPendingReviews(req.user.id);
  res.status(200).json({
    success: true,
    pendingReviews,
  });
});

export const getOrderReviewStatus = asyncHandler(async (req, res) => {
  const summary = await reviewService.getOrderReviewStatus(req.params.orderId, req.user.id);
  res.status(200).json({
    success: true,
    summary,
  });
});

export const getUserReviews = asyncHandler(async (req, res) => {
  const result = await reviewService.getUserReviews(req.params.userId, {
    page: req.query.page,
    limit: req.query.limit,
    star: req.query.star,
    withComment: req.query.withComment === 'true',
    sort: req.query.sort,
  });
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getFreelancerReviews = asyncHandler(async (req, res) => {
  const result = await reviewService.getUserReviews(req.params.freelancerId, {
    page: req.query.page,
    limit: req.query.limit,
    star: req.query.star,
    withComment: req.query.withComment === 'true',
    sort: req.query.sort,
  });
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const reportReview = asyncHandler(async (req, res) => {
  const result = await reviewService.reportReview(req.params.id, req.body, req.user.id);
  res.status(201).json({
    success: true,
    ...result,
  });
});

export const listFeaturedFreelancers = asyncHandler(async (_req, res) => {
  const freelancers = await reviewService.listFeaturedFreelancers();
  res.status(200).json({
    success: true,
    freelancers,
  });
});

export const getFreelancerProfile = asyncHandler(async (req, res) => {
  const profile = await reviewService.getFreelancerProfile(req.params.id);
  res.status(200).json({
    success: true,
    ...profile,
  });
});

export const getPublicUserProfile = asyncHandler(async (req, res) => {
  const profile = await reviewService.getPublicUserProfile(req.params.id);
  res.status(200).json({
    success: true,
    ...profile,
  });
});
