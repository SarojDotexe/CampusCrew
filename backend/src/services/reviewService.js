import mongoose from 'mongoose';
import {
  MAX_REVIEW_EDITS,
  MAX_REVIEW_TAGS,
  PRIVATE_FEEDBACK_REASONS,
  REVIEW_WINDOW_MS,
  calculateOverallRatingFromCategories,
  getAllowedTagsForRole,
  getRequiredCategoriesForRole,
} from '../config/reviews.js';
import { Order } from '../models/Order.js';
import { Review } from '../models/Review.js';
import { ReviewReport } from '../models/ReviewReport.js';
import { User } from '../models/User.js';
import { emitToUser } from '../socket/index.js';
import { AppError } from '../utils/AppError.js';
import { toReviewDTO } from '../utils/reviewDto.js';
import {
  ensureTwoWayReviewSchemaReady,
  isLegacyOrderIdUniqueError,
} from '../utils/reviewMigration.js';
import { withOptionalTransaction } from '../utils/transaction.js';
import { toPublicFreelancerDTO } from '../utils/userDto.js';

function getRefId(ref) {
  return String(ref?._id || ref || '');
}

function canRunQuery(fn) {
  return mongoose.connection.readyState === 1 || typeof fn?.mock === 'object';
}

const PUBLISHED_VISIBILITY_FILTER = {
  $or: [
    { visibilityStatus: 'published' },
    { visibilityStatus: { $exists: false } },
    { visibilityStatus: null },
  ],
};

function isReviewPublished(review) {
  return !review?.visibilityStatus || review.visibilityStatus === 'published';
}

function getEffectiveOrderReviewWindow(order) {
  if (!order) return null;
  if (order.reviewWindowExpiresAt) {
    return new Date(order.reviewWindowExpiresAt);
  }
  if (order.completedAt) {
    return new Date(new Date(order.completedAt).getTime() + REVIEW_WINDOW_MS);
  }
  return null;
}

function normalizeCategoryRatingsInput(rawCategories, reviewerRole) {
  if (!rawCategories || typeof rawCategories !== 'object') {
    return null;
  }
  const requiredKeys = getRequiredCategoriesForRole(reviewerRole);
  const clean = {};
  for (const key of requiredKeys) {
    const val = Number(rawCategories[key]);
    if (!Number.isInteger(val) || val < 1 || val > 5) {
      throw new AppError(
        `Category rating "${key}" must be an integer between 1 and 5.`,
        400,
        'INVALID_CATEGORY_RATING'
      );
    }
    clean[key] = val;
  }
  return clean;
}

function normalizeTagsInput(rawTags, reviewerRole) {
  if (!Array.isArray(rawTags)) return [];
  const allowed = new Set(getAllowedTagsForRole(reviewerRole));
  const unique = [];
  for (const raw of rawTags) {
    const tag = String(raw || '').trim();
    if (!tag) continue;
    if (!allowed.has(tag)) {
      throw new AppError(`Invalid quick feedback tag "${tag}" for ${reviewerRole} review.`, 400, 'INVALID_REVIEW_TAG');
    }
    if (!unique.includes(tag)) {
      unique.push(tag);
    }
  }
  if (unique.length > MAX_REVIEW_TAGS) {
    throw new AppError(`Select at most ${MAX_REVIEW_TAGS} quick feedback tags.`, 400, 'TOO_MANY_TAGS');
  }
  return unique;
}

function normalizePrivateFeedbackInput(rawPrivate) {
  if (!rawPrivate || typeof rawPrivate !== 'object') return undefined;
  const reason = String(rawPrivate.reason || '').trim();
  const note = String(rawPrivate.note || '').trim();
  if (!reason && !note) return undefined;
  if (reason && !PRIVATE_FEEDBACK_REASONS.includes(reason)) {
    throw new AppError('Invalid private feedback reason.', 400, 'INVALID_PRIVATE_FEEDBACK');
  }
  return { reason, note };
}

function computeStatsFromPublishedReviews(publishedDocs, expectedReviewerRole = null) {
  const count = publishedDocs.length;
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const categorySums = {};
  const categoryCounts = {};
  const tagCounts = new Map();

  let totalScore = 0;

  for (const r of publishedDocs) {
    const score = Number(r.overallRating ?? r.rating ?? 0);
    totalScore += score;
    const bucket = Math.min(5, Math.max(1, Math.round(score || 1)));
    distribution[bucket] += 1;

    if (r.categoryRatings && typeof r.categoryRatings === 'object') {
      for (const [key, val] of Object.entries(r.categoryRatings)) {
        if (typeof val === 'number' && val >= 1 && val <= 5) {
          categorySums[key] = (categorySums[key] || 0) + val;
          categoryCounts[key] = (categoryCounts[key] || 0) + 1;
        }
      }
    }

    if (Array.isArray(r.tags)) {
      for (const tag of r.tags) {
        if (tag) {
          tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
        }
      }
    }
  }

  const average = count > 0 ? Number((totalScore / count).toFixed(1)) : 0;

  const categoryAverages = {};
  const keys = expectedReviewerRole
    ? getRequiredCategoriesForRole(expectedReviewerRole)
    : Object.keys(categoryCounts);
  for (const key of keys) {
    if (categoryCounts[key] > 0) {
      categoryAverages[key] = Number((categorySums[key] / categoryCounts[key]).toFixed(1));
    }
  }

  const topTags = Array.from(tagCounts.entries())
    .map(([tag, tagCount]) => ({ tag, count: tagCount }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, 6);

  return {
    average,
    count,
    distribution,
    categoryAverages,
    topTags,
  };
}

async function populateReviewDoc(doc) {
  if (!doc || typeof doc.populate !== 'function') return doc;
  await doc.populate('reviewerId', 'name collegeName profilePicture');
  await doc.populate('clientId', 'name collegeName profilePicture');
  await doc.populate('freelancerId', 'name collegeName profilePicture');
  await doc.populate({
    path: 'orderId',
    select: 'taskId',
    populate: { path: 'taskId', select: 'title category isPhysicalRequired' },
  });
  return doc;
}

export const reviewService = {
  /**
   * Recalculates a user's public rating exclusively from published reviews.
   */
  async recalculateUserRating(userId, sessionOpt = {}) {
    if (!userId || !canRunQuery(Review.find)) {
      return {
        average: 0,
        count: 0,
        distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        categoryAverages: {},
      };
    }

    const targetUser = canRunQuery(User.findById) ? await User.findById(userId, null, sessionOpt) : null;
    const expectedReviewerRole =
      targetUser?.role === 'client' ? 'freelancer' : targetUser?.role === 'freelancer' ? 'client' : null;

    const allCandidateReviews = await Review.find(
      {
        $and: [
          {
            $or: [
              { revieweeId: userId },
              { revieweeId: null, freelancerId: userId },
              { revieweeId: { $exists: false }, freelancerId: userId },
            ],
          },
          PUBLISHED_VISIBILITY_FILTER,
        ],
      },
      null,
      sessionOpt
    );

    const publishedDocs = allCandidateReviews.filter((r) => isReviewPublished(r));
    const stats = computeStatsFromPublishedReviews(publishedDocs, expectedReviewerRole);

    const nextRating = {
      average: stats.average,
      count: stats.count,
      distribution: stats.distribution,
      categoryAverages: stats.categoryAverages,
    };

    await User.findByIdAndUpdate(
      userId,
      { $set: { rating: nextRating } },
      sessionOpt
    );

    return nextRating;
  },

  /**
   * Publishes any pending_counterpart reviews whose 7-day order window has expired.
   * Designed to be idempotent and safe in Render deployments and mocked unit tests.
   */
  async revealExpiredReviews({ orderIds = null, userId = null } = {}) {
    if (!canRunQuery(Order.find) || !canRunQuery(Review.updateMany)) {
      return { revealedOrders: 0, revealedReviews: 0 };
    }

    const now = new Date();
    const orderQuery = {
      orderStatus: 'Completed',
      reviewWindowExpiresAt: { $ne: null, $lte: now },
      reviewsRevealedAt: null,
      $or: [{ clientReviewed: true }, { freelancerReviewed: true }, { isReviewed: true }],
    };

    if (Array.isArray(orderIds) && orderIds.length > 0) {
      orderQuery._id = { $in: orderIds };
    } else if (userId) {
      orderQuery.$and = [
        { $or: [{ clientId: userId }, { freelancerId: userId }] },
      ];
    }

    const expiredOrders = await Order.find(orderQuery);
    if (!Array.isArray(expiredOrders) || expiredOrders.length === 0) {
      return { revealedOrders: 0, revealedReviews: 0 };
    }

    let revealedOrders = 0;
    let revealedReviews = 0;
    const affectedUserIds = new Set();

    for (const ord of expiredOrders) {
      const updateResult = await Review.updateMany(
        { orderId: ord._id, visibilityStatus: 'pending_counterpart' },
        {
          $set: {
            visibilityStatus: 'published',
            publishedAt: now,
            revealReason: 'window_expired',
          },
        }
      );

      await Order.findByIdAndUpdate(ord._id, {
        $set: { reviewsRevealedAt: now },
      });

      const modified = Number(updateResult?.modifiedCount ?? updateResult?.nModified ?? 0);
      revealedReviews += modified;
      revealedOrders += 1;

      const cId = getRefId(ord.clientId);
      const fId = getRefId(ord.freelancerId);
      if (cId) affectedUserIds.add(cId);
      if (fId) affectedUserIds.add(fId);

      if (modified > 0) {
        const payload = {
          orderId: String(ord._id),
          revealReason: 'window_expired',
        };
        if (cId) emitToUser(cId, 'review:published', payload);
        if (fId) emitToUser(fId, 'review:published', payload);
      }
    }

    if (affectedUserIds.size > 0) {
      await Promise.all(
        Array.from(affectedUserIds).map((uid) => this.recalculateUserRating(uid))
      );
    }

    return { revealedOrders, revealedReviews };
  },

  /**
   * Submits a two-way review with atomic Order locking, transaction safety, and double-blind reveal.
   */
  async submitReview(
    { orderId, categoryRatings, rating, tags = [], comment = '', privateFeedback },
    userId
  ) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }

    const clientId = getRefId(order.clientId);
    const freelancerId = getRefId(order.freelancerId);

    let reviewerRole = null;
    let revieweeId = null;

    if (clientId === String(userId)) {
      reviewerRole = 'client';
      revieweeId = freelancerId;
    } else if (freelancerId === String(userId)) {
      reviewerRole = 'freelancer';
      revieweeId = clientId;
    } else {
      throw new AppError('Only participants of this order can submit a review.', 403, 'FORBIDDEN');
    }

    if (String(userId) === String(revieweeId)) {
      throw new AppError('Self-reviews are not allowed.', 400, 'SELF_REVIEW_NOT_ALLOWED');
    }

    if (order.orderStatus !== 'Completed') {
      throw new AppError(
        'Order must be marked Completed before submitting a review.',
        400,
        'ORDER_NOT_COMPLETED'
      );
    }

    const windowExpiresAt = getEffectiveOrderReviewWindow(order);
    if (windowExpiresAt && Date.now() > windowExpiresAt.getTime()) {
      await this.revealExpiredReviews({ orderIds: [order._id] });
      throw new AppError(
        'The 7-day review window for this completed order has closed.',
        400,
        'REVIEW_WINDOW_EXPIRED'
      );
    }

    const cleanCategoryRatings = normalizeCategoryRatingsInput(categoryRatings, reviewerRole);
    let overallRating;
    if (cleanCategoryRatings) {
      overallRating = calculateOverallRatingFromCategories(cleanCategoryRatings, reviewerRole);
    } else if (rating != null && Number(rating) >= 1 && Number(rating) <= 5) {
      overallRating = Number(Number(rating).toFixed(1));
    } else {
      throw new AppError('All five category ratings (1 to 5 stars) are required.', 400, 'INVALID_CATEGORY_RATING');
    }

    const cleanTags = normalizeTagsInput(tags, reviewerRole);
    const cleanPrivateFeedback = normalizePrivateFeedbackInput(privateFeedback);
    const trimmedComment = typeof comment === 'string' ? comment.trim() : '';

    const isClient = reviewerRole === 'client';
    const now = new Date();

    const slotFilter = isClient
      ? { _id: order._id, orderStatus: 'Completed', clientReviewed: { $ne: true }, isReviewed: { $ne: true } }
      : { _id: order._id, orderStatus: 'Completed', freelancerReviewed: { $ne: true } };

    const slotUpdate = isClient
      ? { clientReviewed: true, clientReviewedAt: now, isReviewed: true }
      : { freelancerReviewed: true, freelancerReviewedAt: now };

    const slotRollback = isClient
      ? { clientReviewed: false, clientReviewedAt: null, isReviewed: false }
      : { freelancerReviewed: false, freelancerReviewedAt: null };

    const runSubmitTransaction = () =>
      withOptionalTransaction(async (session) => {
        const sessionOpt = session ? { session } : {};

        const claimedOrder = await Order.findOneAndUpdate(
          slotFilter,
          { $set: slotUpdate },
          { new: true, ...sessionOpt }
        );

        if (!claimedOrder) {
          throw new AppError('You have already reviewed this order.', 409, 'DUPLICATE_REVIEW');
        }

        const counterpartAlreadyReviewed = isClient
          ? Boolean(claimedOrder.freelancerReviewed)
          : Boolean(claimedOrder.clientReviewed || claimedOrder.isReviewed);

      const initialVisibility = counterpartAlreadyReviewed ? 'published' : 'pending_counterpart';
      const reviewPayload = {
        orderId: order._id,
        taskId: order.taskId || null,
        reviewerId: userId,
        revieweeId,
        reviewerRole,
        clientId: order.clientId,
        freelancerId: order.freelancerId,
        rating: overallRating,
        overallRating,
        ...(cleanCategoryRatings ? { categoryRatings: cleanCategoryRatings } : {}),
        tags: cleanTags,
        comment: trimmedComment,
        ...(cleanPrivateFeedback ? { privateFeedback: cleanPrivateFeedback } : {}),
        visibilityStatus: initialVisibility,
        revealReason: counterpartAlreadyReviewed ? 'both_submitted' : null,
        submittedAt: now,
        publishedAt: counterpartAlreadyReviewed ? now : null,
      };

      let createdReview;
      try {
        if (session) {
          const docs = await Review.create([reviewPayload], sessionOpt);
          createdReview = Array.isArray(docs) ? docs[0] : docs;
        } else {
          createdReview = await Review.create(reviewPayload);
        }
      } catch (err) {
        if (!session) {
          await Order.findByIdAndUpdate(order._id, { $set: slotRollback });
        }
        if (err?.code === 11000) {
          if (isLegacyOrderIdUniqueError(err)) {
            throw new AppError(
              'Upgrading legacy review database index. Please submit your review again.',
              503,
              'REVIEW_INDEX_UPGRADED'
            );
          }
          throw new AppError('You have already reviewed this order.', 409, 'DUPLICATE_REVIEW');
        }
        throw err;
      }

      // Check fresh order state in case both participants submitted simultaneously
      const latestOrder = session ? claimedOrder : await Order.findById(order._id);
      const bothSubmitted = Boolean(
        (latestOrder?.clientReviewed || latestOrder?.isReviewed) && latestOrder?.freelancerReviewed
      );

      let updatedRevieweeRating = null;
      let updatedReviewerRating = null;

      if (bothSubmitted) {
        if (canRunQuery(Review.updateMany)) {
          await Review.updateMany(
            { orderId: order._id, visibilityStatus: 'pending_counterpart' },
            {
              $set: {
                visibilityStatus: 'published',
                publishedAt: now,
                revealReason: 'both_submitted',
              },
            },
            sessionOpt
          );
        }

        await Order.findByIdAndUpdate(
          order._id,
          { $set: { reviewsRevealedAt: now } },
          sessionOpt
        );

        createdReview.visibilityStatus = 'published';
        createdReview.publishedAt = now;
        createdReview.revealReason = 'both_submitted';

        [updatedRevieweeRating, updatedReviewerRating] = await Promise.all([
          this.recalculateUserRating(revieweeId, sessionOpt),
          this.recalculateUserRating(userId, sessionOpt),
        ]);
      }

      return {
        createdReview,
        bothSubmitted,
        updatedRevieweeRating,
        updatedReviewerRating,
        revieweeId,
        clientId,
        freelancerId,
      };
    });

    let txResult;
    try {
      txResult = await runSubmitTransaction();
    } catch (err) {
      if (err?.code === 'REVIEW_INDEX_UPGRADED' && mongoose.connection.readyState === 1) {
        const migrationRes = await ensureTwoWayReviewSchemaReady({ recalculateRatings: false });
        if (migrationRes?.droppedLegacyIndex) {
          txResult = await runSubmitTransaction();
        } else {
          throw err;
        }
      } else {
        throw err;
      }
    }

    await populateReviewDoc(txResult.createdReview);
    const reviewDto = toReviewDTO(txResult.createdReview);

    if (txResult.bothSubmitted) {
      const revealPayload = {
        orderId: String(order._id),
        taskTitle: reviewDto.taskTitle,
        revealReason: 'both_submitted',
      };
      emitToUser(txResult.clientId, 'review:published', revealPayload);
      emitToUser(txResult.freelancerId, 'review:published', revealPayload);
    } else {
      emitToUser(txResult.revieweeId, 'review:counterpart_submitted', {
        orderId: String(order._id),
        taskTitle: reviewDto.taskTitle,
        reviewerName: reviewDto.reviewerName,
        reviewWindowExpiresAt: windowExpiresAt ? windowExpiresAt.toISOString() : null,
      });
    }

    return {
      review: reviewDto,
      publishedImmediately: txResult.bothSubmitted,
      reviewWindowExpiresAt: windowExpiresAt ? windowExpiresAt.toISOString() : null,
      ...(txResult.bothSubmitted && txResult.updatedRevieweeRating
        ? {
            revieweeRating: {
              average: txResult.updatedRevieweeRating.average,
              count: txResult.updatedRevieweeRating.count,
            },
          }
        : {}),
    };
  },

  /**
   * Allows limited 1-time editing strictly while the review is still sealed before reveal.
   */
  async editReview(reviewId, { categoryRatings, tags, comment, privateFeedback }, userId) {
    const review = await Review.findById(reviewId);
    if (!review) {
      throw new AppError('Review not found.', 404, 'REVIEW_NOT_FOUND');
    }

    const reviewerId = getRefId(review.reviewerId || review.clientId);
    if (reviewerId !== String(userId)) {
      throw new AppError('You can only edit your own review.', 403, 'FORBIDDEN');
    }

    const order = await Order.findById(review.orderId);
    const windowExpiresAt = getEffectiveOrderReviewWindow(order);
    if (windowExpiresAt && Date.now() > windowExpiresAt.getTime()) {
      await this.revealExpiredReviews({ orderIds: [review.orderId] });
      throw new AppError('The review window has closed and this review can no longer be edited.', 400, 'REVIEW_WINDOW_EXPIRED');
    }

    if (review.visibilityStatus !== 'pending_counterpart') {
      throw new AppError(
        'Reviews cannot be edited after they have been published.',
        400,
        'REVIEW_ALREADY_PUBLISHED'
      );
    }

    if (Number(review.editCount || 0) >= MAX_REVIEW_EDITS) {
      throw new AppError('You have already edited this review once.', 400, 'REVIEW_EDIT_LIMIT_REACHED');
    }

    const reviewerRole = review.reviewerRole || 'client';
    const updates = {
      editCount: Number(review.editCount || 0) + 1,
      lastEditedAt: new Date(),
    };

    if (categoryRatings !== undefined) {
      const cleanCategoryRatings = normalizeCategoryRatingsInput(categoryRatings, reviewerRole);
      const overallRating = calculateOverallRatingFromCategories(cleanCategoryRatings, reviewerRole);
      updates.categoryRatings = cleanCategoryRatings;
      updates.overallRating = overallRating;
      updates.rating = overallRating;
    }

    if (tags !== undefined) {
      updates.tags = normalizeTagsInput(tags, reviewerRole);
    }

    if (comment !== undefined) {
      updates.comment = typeof comment === 'string' ? comment.trim() : '';
    }

    if (privateFeedback !== undefined) {
      const cleanPrivateFeedback = normalizePrivateFeedbackInput(privateFeedback);
      if (cleanPrivateFeedback) {
        updates.privateFeedback = cleanPrivateFeedback;
      }
    }

    const updated = await Review.findOneAndUpdate(
      {
        _id: review._id,
        visibilityStatus: 'pending_counterpart',
        editCount: { $lt: MAX_REVIEW_EDITS },
      },
      { $set: updates },
      { new: true }
    );

    if (!updated) {
      throw new AppError('Review can no longer be edited.', 409, 'REVIEW_EDIT_CONFLICT');
    }

    await populateReviewDoc(updated);
    return toReviewDTO(updated);
  },

  /**
   * Lists completed orders still inside the 7-day window where the authenticated user hasn't reviewed yet.
   */
  async getPendingReviews(userId) {
    if (!canRunQuery(Order.find)) return [];

    await this.revealExpiredReviews({ userId });

    const now = new Date();
    const docs = await Order.find({
      orderStatus: 'Completed',
      $or: [
        { clientId: userId, clientReviewed: { $ne: true }, isReviewed: { $ne: true } },
        { freelancerId: userId, freelancerReviewed: { $ne: true } },
      ],
    })
      .populate('taskId', 'title category isPhysicalRequired')
      .populate('clientId', 'name profilePicture')
      .populate('freelancerId', 'name profilePicture')
      .sort({ completedAt: -1, updatedAt: -1 });

    const pending = [];
    for (const o of docs) {
      const obj = typeof o.toObject === 'function' ? o.toObject() : o;
      const expiresAt = getEffectiveOrderReviewWindow(obj);
      if (expiresAt && now.getTime() > expiresAt.getTime()) {
        continue;
      }

      const clientId = getRefId(obj.clientId);
      const isClient = clientId === String(userId);
      const counterpart = isClient ? obj.freelancerId : obj.clientId;
      const counterpartId = getRefId(counterpart);
      const counterpartReviewed = isClient
        ? Boolean(obj.freelancerReviewed)
        : Boolean(obj.clientReviewed || obj.isReviewed);

      const msRemaining = expiresAt ? Math.max(0, expiresAt.getTime() - now.getTime()) : null;
      const hoursRemaining = msRemaining != null ? Math.ceil(msRemaining / (1000 * 60 * 60)) : null;

      pending.push({
        orderId: String(obj._id),
        taskId: String(obj.taskId?._id || obj.taskId || ''),
        taskTitle: obj.taskId?.title || 'Completed Project',
        taskCategory: obj.taskId?.category || '',
        isPhysicalRequired: Boolean(obj.taskId?.isPhysicalRequired),
        myRole: isClient ? 'client' : 'freelancer',
        counterpartId,
        counterpartName: counterpart?.name || (isClient ? 'Student Freelancer' : 'Student Client'),
        counterpartAvatar: counterpart?.profilePicture?.url || '',
        counterpartReviewed,
        completedAt: obj.completedAt || obj.updatedAt,
        reviewWindowExpiresAt: expiresAt ? expiresAt.toISOString() : null,
        hoursRemaining,
        isUrgent: Boolean(hoursRemaining !== null && hoursRemaining <= 24),
      });
    }

    return pending;
  },

  /**
   * Returns participant-only review state for a single order (never exposing sealed counterpart reviews).
   */
  async getOrderReviewStatus(orderId, userId) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }

    const clientId = getRefId(order.clientId);
    const freelancerId = getRefId(order.freelancerId);
    if (clientId !== String(userId) && freelancerId !== String(userId)) {
      throw new AppError('Only participants of this order can view review details.', 403, 'FORBIDDEN');
    }

    await this.revealExpiredReviews({ orderIds: [order._id] });

    const freshOrder = await Order.findById(order._id);
    const docs = canRunQuery(Review.find)
      ? await Review.find({ orderId: order._id })
          .populate('reviewerId', 'name collegeName profilePicture')
          .populate('clientId', 'name collegeName profilePicture')
          .populate('freelancerId', 'name collegeName profilePicture')
          .populate({
            path: 'orderId',
            select: 'taskId',
            populate: { path: 'taskId', select: 'title category isPhysicalRequired' },
          })
      : [];

    const summary = buildOrderReviewSummary(freshOrder || order, docs, userId);
    return summary;
  },

  /**
   * Attaches viewer-scoped blind-safe review summaries to Order DTOs.
   */
  async attachReviewSummariesToOrders(orderDtos, viewerUserId) {
    if (!Array.isArray(orderDtos) || orderDtos.length === 0) return orderDtos;
    if (!canRunQuery(Review.find)) return orderDtos;

    const orderIds = orderDtos.map((o) => o.id);
    await this.revealExpiredReviews({ orderIds });

    const allReviews = await Review.find({ orderId: { $in: orderIds } })
      .populate('reviewerId', 'name collegeName profilePicture')
      .populate('clientId', 'name collegeName profilePicture')
      .populate('freelancerId', 'name collegeName profilePicture')
      .populate({
        path: 'orderId',
        select: 'taskId',
        populate: { path: 'taskId', select: 'title category isPhysicalRequired' },
      });

    const reviewsByOrderId = new Map();
    for (const rev of allReviews) {
      const oid = getRefId(rev.orderId);
      if (!reviewsByOrderId.has(oid)) reviewsByOrderId.set(oid, []);
      reviewsByOrderId.get(oid).push(rev);
    }

    return orderDtos.map((dto) => {
      const orderReviews = reviewsByOrderId.get(dto.id) || [];
      const summary = buildOrderReviewSummary(
        {
          _id: dto.id,
          orderStatus: dto.orderStatus,
          clientId: dto.clientId,
          freelancerId: dto.freelancerId,
          clientReviewed: dto.clientReviewed,
          freelancerReviewed: dto.freelancerReviewed,
          isReviewed: dto.isReviewed,
          completedAt: dto.completedAt,
          reviewWindowExpiresAt: dto.reviewWindowExpiresAt,
          reviewsRevealedAt: dto.reviewsRevealedAt,
        },
        orderReviews,
        viewerUserId
      );

      return {
        ...dto,
        reviewSummary: summary,
        review: summary.receivedReview || null,
      };
    });
  },

  /**
   * Returns paginated, filtered published reviews + breakdown stats for any public user (client or freelancer).
   */
  async getUserReviews(
    userId,
    { page = 1, limit = 10, star = null, withComment = false, sort = 'recent' } = {}
  ) {
    await this.revealExpiredReviews({ userId });

    const targetUser = canRunQuery(User.findById) ? await User.findById(userId) : null;
    const expectedReviewerRole =
      targetUser?.role === 'client' ? 'freelancer' : targetUser?.role === 'freelancer' ? 'client' : null;

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));

    if (!canRunQuery(Review.find)) {
      return {
        reviews: [],
        stats: computeStatsFromPublishedReviews([], expectedReviewerRole),
        pagination: {
          page: safePage,
          limit: safeLimit,
          total: 0,
          totalPages: 1,
        },
      };
    }

    const allPublishedDocs = await Review.find({
      $and: [
        {
          $or: [
            { revieweeId: userId },
            { revieweeId: null, freelancerId: userId },
            { revieweeId: { $exists: false }, freelancerId: userId },
          ],
        },
        PUBLISHED_VISIBILITY_FILTER,
      ],
    })
      .populate('reviewerId', 'name collegeName profilePicture')
      .populate('clientId', 'name collegeName profilePicture')
      .populate('freelancerId', 'name collegeName profilePicture')
      .populate({
        path: 'orderId',
        select: 'taskId',
        populate: { path: 'taskId', select: 'title category isPhysicalRequired' },
      })
      .sort({ publishedAt: -1, createdAt: -1 });

    const publishedOnly = allPublishedDocs.filter((r) => isReviewPublished(r));
    const stats = computeStatsFromPublishedReviews(publishedOnly, expectedReviewerRole);

    let filtered = publishedOnly.map(toReviewDTO);
    if (star != null && star >= 1 && star <= 5) {
      filtered = filtered.filter((r) => Math.round(r.overallRating) === Number(star));
    }
    if (withComment) {
      filtered = filtered.filter((r) => Boolean(r.comment && r.comment.trim().length > 0));
    }

    if (sort === 'highest') {
      filtered.sort(
        (a, b) =>
          b.overallRating - a.overallRating ||
          new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt)
      );
    } else if (sort === 'lowest') {
      filtered.sort(
        (a, b) =>
          a.overallRating - b.overallRating ||
          new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt)
      );
    } else {
      filtered.sort(
        (a, b) =>
          new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt)
      );
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const start = (safePage - 1) * safeLimit;
    const paged = filtered.slice(start, start + safeLimit);

    return {
      reviews: paged,
      stats,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages,
      },
    };
  },

  async getFreelancerReviews(freelancerId, options = {}) {
    const result = await this.getUserReviews(freelancerId, options);
    return result.reviews;
  },

  async listFeaturedFreelancers(limit = 8) {
    const docs = await User.find({
      role: 'freelancer',
      accountStatus: { $nin: ['suspended', 'banned'] },
    })
      .sort({ 'rating.average': -1, completedJobs: -1, createdAt: -1 })
      .limit(limit);
    return docs.map(toPublicFreelancerDTO);
  },

  async getFreelancerProfile(freelancerId) {
    const user = await User.findById(freelancerId);
    if (!user || user.role !== 'freelancer' || user.accountStatus === 'banned') {
      throw new AppError('Freelancer profile not found.', 404, 'FREELANCER_NOT_FOUND');
    }

    const { reviews, stats } = await this.getUserReviews(freelancerId, { limit: 50 });
    return {
      freelancer: toPublicFreelancerDTO(user),
      reviews,
      ratingStats: stats,
    };
  },

  async getPublicUserProfile(userId) {
    const user = await User.findById(userId);
    if (!user || user.role === 'admin' || user.accountStatus === 'banned') {
      throw new AppError('User profile not found.', 404, 'USER_NOT_FOUND');
    }

    const { reviews, stats } = await this.getUserReviews(userId, { limit: 50 });
    return {
      user: toPublicFreelancerDTO(user),
      reviews,
      ratingStats: stats,
    };
  },

  /**
   * Flags an inappropriate published review for moderation review.
   */
  async reportReview(reviewId, { reason, details = '' }, reporterId) {
    const review = await Review.findById(reviewId);
    if (!review) {
      throw new AppError('Review not found.', 404, 'REVIEW_NOT_FOUND');
    }

    if (!isReviewPublished(review)) {
      throw new AppError('Only published reviews can be reported.', 400, 'REVIEW_NOT_PUBLISHED');
    }

    const authorId = getRefId(review.reviewerId || review.clientId);
    if (authorId === String(reporterId)) {
      throw new AppError('You cannot report your own review.', 400, 'SELF_REPORT_NOT_ALLOWED');
    }

    try {
      const report = await ReviewReport.create({
        reviewId: review._id,
        reporterId,
        reason,
        details: typeof details === 'string' ? details.trim() : '',
      });

      await Review.findByIdAndUpdate(review._id, { $inc: { reportCount: 1 } });

      return {
        report: {
          id: String(report._id),
          reviewId: String(review._id),
          reason: report.reason,
          status: report.status,
          createdAt: report.createdAt,
        },
      };
    } catch (err) {
      if (err?.code === 11000) {
        throw new AppError('You have already reported this review.', 409, 'ALREADY_REPORTED');
      }
      throw err;
    }
  },
};

function buildOrderReviewSummary(order, orderReviews, viewerUserId) {
  const clientId = getRefId(order.clientId);
  const myRole = clientId === String(viewerUserId) ? 'client' : 'freelancer';
  const nowMs = Date.now();
  const windowExpiresAt = getEffectiveOrderReviewWindow(order);
  const windowOpen =
    (order.orderStatus || order.status) === 'Completed' &&
    (!windowExpiresAt || nowMs <= windowExpiresAt.getTime());

  let myReviewDoc = null;
  let counterpartReviewDoc = null;

  for (const r of orderReviews) {
    const rReviewerId = getRefId(r.reviewerId || (r.reviewerRole === 'freelancer' ? r.freelancerId : r.clientId));
    if (rReviewerId === String(viewerUserId)) {
      myReviewDoc = r;
    } else {
      counterpartReviewDoc = r;
    }
  }

  const myFlag =
    myRole === 'client'
      ? Boolean(order.clientReviewed || order.isReviewed)
      : Boolean(order.freelancerReviewed);

  const counterpartFlag =
    myRole === 'client'
      ? Boolean(order.freelancerReviewed)
      : Boolean(order.clientReviewed || order.isReviewed);

  const counterpartPublished = Boolean(counterpartReviewDoc && isReviewPublished(counterpartReviewDoc));

  const hoursRemaining = windowExpiresAt
    ? Math.max(0, Math.ceil((windowExpiresAt.getTime() - nowMs) / (1000 * 60 * 60)))
    : null;

  return {
    orderId: String(order._id || order.id),
    orderStatus: order.orderStatus || order.status,
    completedAt: order.completedAt || null,
    reviewWindowExpiresAt: windowExpiresAt ? windowExpiresAt.toISOString() : null,
    windowOpen,
    hoursRemaining,
    myRole,
    canReview:
      (order.orderStatus || order.status) === 'Completed' &&
      !myReviewDoc &&
      !myFlag &&
      windowOpen,
    canEdit: Boolean(
      myReviewDoc &&
        myReviewDoc.visibilityStatus === 'pending_counterpart' &&
        Number(myReviewDoc.editCount || 0) < MAX_REVIEW_EDITS &&
        windowOpen
    ),
    hasReviewed: Boolean(myReviewDoc || myFlag),
    counterpartReviewed: Boolean(counterpartReviewDoc || counterpartFlag),
    isRevealed: Boolean(
      order.reviewsRevealedAt ||
        counterpartPublished ||
        (myReviewDoc && isReviewPublished(myReviewDoc))
    ),
    myReview: myReviewDoc ? toReviewDTO(myReviewDoc) : null,
    // Strict double-blind protection: counterpart review stays null until published
    receivedReview: counterpartPublished ? toReviewDTO(counterpartReviewDoc) : null,
  };
}
