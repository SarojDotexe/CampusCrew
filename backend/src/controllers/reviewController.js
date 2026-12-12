import { reviewService } from '../services/reviewService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const submitReview = asyncHandler(async (req, res) => {
  const result = await reviewService.submitReview(req.body, req.user.id);
  res.status(201).json({
    success: true,
    ...result,
  });
});

export const getFreelancerReviews = asyncHandler(async (req, res) => {
  const reviews = await reviewService.getFreelancerReviews(req.params.freelancerId);
  res.status(200).json({
    success: true,
    reviews,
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
