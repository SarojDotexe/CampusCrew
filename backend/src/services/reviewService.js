import { Order } from '../models/Order.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { toReviewDTO } from '../utils/reviewDto.js';
import { toPublicFreelancerDTO } from '../utils/userDto.js';

function getRefId(ref) {
  return String(ref?._id || ref);
}

export const reviewService = {
  async submitReview({ orderId, rating, comment }, clientId) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }

    if (getRefId(order.clientId) !== String(clientId)) {
      throw new AppError('Only the order client can submit a review.', 403, 'FORBIDDEN');
    }

    if (order.orderStatus !== 'Completed') {
      throw new AppError(
        'Order must be marked Completed before submitting a review.',
        400,
        'ORDER_NOT_COMPLETED'
      );
    }

    // Atomic check-and-set prevents duplicate reviews even under concurrent requests
    const claimedOrder = await Order.findOneAndUpdate(
      { _id: order._id, orderStatus: 'Completed', isReviewed: false },
      { $set: { isReviewed: true } },
      { new: true }
    );

    if (!claimedOrder) {
      throw new AppError('You have already reviewed this order.', 409, 'DUPLICATE_REVIEW');
    }

    try {
      const review = await Review.create({
        orderId: order._id,
        clientId,
        freelancerId: order.freelancerId,
        rating,
        comment,
      });

      // Recalculate freelancer average rating from all stored reviews
      const allReviews = await Review.find({ freelancerId: order.freelancerId });
      const count = allReviews.length;
      const total = allReviews.reduce((sum, r) => sum + Number(r.rating), 0);
      const average = count > 0 ? Number((total / count).toFixed(1)) : 0;

      await User.findByIdAndUpdate(order.freelancerId, {
        $set: {
          rating: { average, count },
        },
      });

      await review.populate('clientId', 'name collegeName');
      await review.populate({
        path: 'orderId',
        select: 'taskId',
        populate: { path: 'taskId', select: 'title' },
      });

      return {
        review: toReviewDTO(review),
        freelancerRating: { average, count },
      };
    } catch (err) {
      if (err?.code === 11000) {
        throw new AppError('You have already reviewed this order.', 409, 'DUPLICATE_REVIEW');
      }
      throw err;
    }
  },

  async getFreelancerReviews(freelancerId) {
    const docs = await Review.find({ freelancerId })
      .populate('clientId', 'name collegeName')
      .populate({
        path: 'orderId',
        select: 'taskId',
        populate: { path: 'taskId', select: 'title' },
      })
      .sort({ createdAt: -1 });

    return docs.map(toReviewDTO);
  },

  async listFeaturedFreelancers(limit = 8) {
    const docs = await User.find({ role: 'freelancer' })
      .sort({ 'rating.average': -1, completedJobs: -1, createdAt: -1 })
      .limit(limit);
    return docs.map(toPublicFreelancerDTO);
  },

  async getFreelancerProfile(freelancerId) {
    const user = await User.findById(freelancerId);
    if (!user || user.role !== 'freelancer') {
      throw new AppError('Freelancer profile not found.', 404, 'FREELANCER_NOT_FOUND');
    }

    const reviews = await this.getFreelancerReviews(freelancerId);
    return {
      freelancer: toPublicFreelancerDTO(user),
      reviews,
    };
  },

  async getPublicUserProfile(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User profile not found.', 404, 'USER_NOT_FOUND');
    }

    const reviews =
      user.role === 'freelancer' ? await this.getFreelancerReviews(userId) : [];
    return {
      user: toPublicFreelancerDTO(user),
      reviews,
    };
  },
};
