import mongoose from 'mongoose';
import { REVIEW_WINDOW_MS } from '../config/reviews.js';
import { Order } from '../models/Order.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';

let activeMigrationPromise = null;

/**
 * Checks whether a MongoDB E11000 error originated from the legacy single-field
 * `reviews.orderId_1` unique index rather than `(orderId, reviewerId)` or `(orderId, reviewerRole)`.
 */
export function isLegacyOrderIdUniqueError(err) {
  if (err?.code !== 11000) return false;
  const keyPattern = err?.keyPattern || err?.cause?.keyPattern;
  if (keyPattern && typeof keyPattern === 'object') {
    const keys = Object.keys(keyPattern);
    return keys.length === 1 && keys[0] === 'orderId';
  }
  const message = String(err?.message || '');
  return /index:\s*orderId_1(?:\s|$)/i.test(message);
}

async function listCollectionIndexesSafe(collection) {
  try {
    return await collection.indexes();
  } catch (err) {
    // NamespaceNotFound (code 26) means collection does not exist yet on a fresh database
    if (err?.code === 26 || err?.codeName === 'NamespaceNotFound') {
      return [];
    }
    throw err;
  }
}

async function backfillLegacyReviews({ reviewsCollection, dryRun, affectedUserIds }) {
  const legacyReviews = await reviewsCollection
    .find({
      $or: [
        { reviewerId: { $exists: false } },
        { reviewerId: null },
        { revieweeId: { $exists: false } },
        { revieweeId: null },
        { reviewerRole: { $exists: false } },
        { reviewerRole: null },
        { visibilityStatus: { $exists: false } },
        { visibilityStatus: null },
        { overallRating: { $exists: false } },
        { overallRating: null },
      ],
    })
    .toArray();

  for (const r of legacyReviews) {
    const reviewerRole = r.reviewerRole === 'freelancer' ? 'freelancer' : 'client';
    const reviewerId = r.reviewerId || (reviewerRole === 'freelancer' ? r.freelancerId : r.clientId);
    const revieweeId = r.revieweeId || (reviewerRole === 'freelancer' ? r.clientId : r.freelancerId);
    const createdAt = r.createdAt ? new Date(r.createdAt) : new Date();

    const setFields = {
      reviewerRole,
      overallRating: r.overallRating ?? r.rating ?? null,
    };

    if (reviewerId) setFields.reviewerId = reviewerId;
    if (revieweeId) setFields.revieweeId = revieweeId;

    // Raw MongoDB check avoids Mongoose's 'pending_counterpart' schema default masking legacy docs
    if (!r.visibilityStatus) {
      setFields.visibilityStatus = 'published';
      setFields.revealReason = r.revealReason || 'legacy';
      setFields.publishedAt = r.publishedAt || createdAt;
      setFields.submittedAt = r.submittedAt || createdAt;
    }

    if (!Array.isArray(r.tags)) setFields.tags = [];
    if (typeof r.editCount !== 'number') setFields.editCount = 0;
    if (typeof r.reportCount !== 'number') setFields.reportCount = 0;

    if (!dryRun) {
      await reviewsCollection.updateOne({ _id: r._id }, { $set: setFields });
    }
    if (revieweeId) affectedUserIds.add(String(revieweeId));
  }

  return legacyReviews.length;
}

async function upgradeLegacyReviewIndexes({ reviewsCollection, dryRun, logger }) {
  const indexes = await listCollectionIndexesSafe(reviewsCollection);
  if (indexes.length === 0) {
    return { droppedLegacyIndex: false, syncedIndexes: false };
  }

  const legacyOrderIdx = indexes.find(
    (idx) =>
      idx.unique === true &&
      idx.key &&
      Object.keys(idx.key).length === 1 &&
      idx.key.orderId === 1
  );

  let droppedLegacyIndex = false;
  if (legacyOrderIdx) {
    if (!dryRun) {
      await reviewsCollection.dropIndex(legacyOrderIdx.name);
    }
    droppedLegacyIndex = true;
    logger?.log?.(
      `[CampusCrew DB] ${dryRun ? 'Would drop' : 'Dropped'} legacy unique index reviews.${legacyOrderIdx.name}.`
    );
  }

  const hasPerUserIdx = indexes.some(
    (idx) => idx.unique === true && idx.key?.orderId === 1 && idx.key?.reviewerId === 1
  );
  const hasPerRoleIdx = indexes.some(
    (idx) => idx.unique === true && idx.key?.orderId === 1 && idx.key?.reviewerRole === 1
  );

  let syncedIndexes = false;
  if (!dryRun && (droppedLegacyIndex || !hasPerUserIdx || !hasPerRoleIdx)) {
    try {
      await Review.syncIndexes();
      syncedIndexes = true;
    } catch (err) {
      logger?.warn?.('[CampusCrew DB] Review index sync warning:', err?.message || err);
    }
  }

  return { droppedLegacyIndex, syncedIndexes };
}

export async function inspectPreMigrationState() {
  if (mongoose.connection.readyState !== 1) {
    return { skipped: true, reason: 'not_connected' };
  }

  const reviewsCollection = mongoose.connection.collection('reviews');
  const ordersCollection = mongoose.connection.collection('orders');
  const usersCollection = mongoose.connection.collection('users');

  const [reviewIndexes, orderIndexes, userIndexes] = await Promise.all([
    listCollectionIndexesSafe(reviewsCollection),
    listCollectionIndexesSafe(ordersCollection),
    listCollectionIndexesSafe(usersCollection),
  ]);

  const [totalReviews, totalCompletedOrders, totalUsers] = await Promise.all([
    reviewsCollection.countDocuments(),
    ordersCollection.countDocuments({ orderStatus: 'Completed' }),
    usersCollection.countDocuments(),
  ]);

  const duplicateOrderReviewerPairs = await reviewsCollection
    .aggregate([
      {
        $project: {
          orderId: 1,
          effectiveReviewerId: {
            $ifNull: [
              '$reviewerId',
              {
                $cond: [
                  { $eq: ['$reviewerRole', 'freelancer'] },
                  '$freelancerId',
                  '$clientId',
                ],
              },
            ],
          },
        },
      },
      {
        $match: {
          orderId: { $ne: null },
          effectiveReviewerId: { $ne: null },
        },
      },
      {
        $group: {
          _id: { orderId: '$orderId', reviewerId: '$effectiveReviewerId' },
          count: { $sum: 1 },
          reviewIds: { $push: '$_id' },
        },
      },
      { $match: { count: { $gt: 1 } } },
    ])
    .toArray();

  const duplicateOrderRolePairs = await reviewsCollection
    .aggregate([
      {
        $project: {
          orderId: 1,
          effectiveReviewerRole: {
            $cond: [
              { $eq: ['$reviewerRole', 'freelancer'] },
              'freelancer',
              'client',
            ],
          },
        },
      },
      { $match: { orderId: { $ne: null } } },
      {
        $group: {
          _id: { orderId: '$orderId', reviewerRole: '$effectiveReviewerRole' },
          count: { $sum: 1 },
          reviewIds: { $push: '$_id' },
        },
      },
      { $match: { count: { $gt: 1 } } },
    ])
    .toArray();

  const orphanReviews = await reviewsCollection
    .aggregate([
      {
        $lookup: {
          from: 'orders',
          localField: 'orderId',
          foreignField: '_id',
          as: 'orderDoc',
        },
      },
      { $match: { orderDoc: { $size: 0 } } },
      { $project: { _id: 1, orderId: 1 } },
    ])
    .toArray();

  const formatIndexes = (list) =>
    list.map((idx) => ({
      name: idx.name,
      key: idx.key,
      unique: Boolean(idx.unique),
    }));

  return {
    skipped: false,
    indexes: {
      reviews: formatIndexes(reviewIndexes),
      orders: formatIndexes(orderIndexes),
      users: formatIndexes(userIndexes),
    },
    counts: {
      totalReviews,
      totalCompletedOrders,
      totalUsers,
    },
    conflicts: {
      duplicateOrderReviewerPairsCount: duplicateOrderReviewerPairs.length,
      duplicateOrderReviewerPairs: duplicateOrderReviewerPairs.slice(0, 10),
      duplicateOrderRolePairsCount: duplicateOrderRolePairs.length,
      duplicateOrderRolePairs: duplicateOrderRolePairs.slice(0, 10),
      orphanReviewsCount: orphanReviews.length,
      orphanReviews: orphanReviews.slice(0, 10),
      hasConflicts:
        duplicateOrderReviewerPairs.length > 0 ||
        duplicateOrderRolePairs.length > 0 ||
        orphanReviews.length > 0,
    },
  };
}

async function backfillLegacyCompletedOrders({ ordersCollection, dryRun, affectedUserIds }) {
  const legacyOrders = await ordersCollection
    .find({
      orderStatus: 'Completed',
      $or: [
        { clientReviewed: { $exists: false } },
        { freelancerReviewed: { $exists: false } },
        { reviewWindowExpiresAt: { $exists: false } },
        { reviewWindowExpiresAt: null },
        { isReviewed: true, clientReviewed: { $ne: true } },
      ],
    })
    .toArray();

  for (const o of legacyOrders) {
    const clientReviewed = Boolean(o.clientReviewed || o.isReviewed);
    const freelancerReviewed = Boolean(o.freelancerReviewed);
    const baseCompletionDate = new Date(o.completedAt || o.updatedAt || o.createdAt || new Date());
    const reviewWindowExpiresAt = o.reviewWindowExpiresAt
      ? new Date(o.reviewWindowExpiresAt)
      : new Date(baseCompletionDate.getTime() + REVIEW_WINDOW_MS);
    const reviewsRevealedAt =
      o.reviewsRevealedAt || (clientReviewed ? o.updatedAt || baseCompletionDate : null);

    if (!dryRun) {
      await ordersCollection.updateOne(
        { _id: o._id },
        {
          $set: {
            completedAt: o.completedAt || baseCompletionDate,
            clientReviewed,
            isReviewed: clientReviewed,
            clientReviewedAt:
              o.clientReviewedAt || (clientReviewed ? o.updatedAt || baseCompletionDate : null),
            freelancerReviewed,
            freelancerReviewedAt:
              o.freelancerReviewedAt || (freelancerReviewed ? o.updatedAt || baseCompletionDate : null),
            reviewWindowExpiresAt,
            reviewsRevealedAt,
          },
        }
      );
    }

    if (o.clientId) affectedUserIds.add(String(o.clientId));
    if (o.freelancerId) affectedUserIds.add(String(o.freelancerId));
  }

  return legacyOrders.length;
}

async function reconcileUserStats({
  affectedUserIds,
  forceRecalculateAll,
  recalculateUserRating,
}) {
  const completionCounts = new Map();
  const completedOrders = await Order.find(
    { orderStatus: 'Completed' },
    { clientId: 1, freelancerId: 1 }
  ).lean();

  for (const ord of completedOrders) {
    const cId = String(ord.clientId || '');
    const fId = String(ord.freelancerId || '');
    if (cId) completionCounts.set(cId, (completionCounts.get(cId) || 0) + 1);
    if (fId) completionCounts.set(fId, (completionCounts.get(fId) || 0) + 1);
  }

  const targetIdsForJobs = forceRecalculateAll
    ? Array.from(completionCounts.keys())
    : Array.from(affectedUserIds).filter((id) => completionCounts.has(id));

  for (const uid of targetIdsForJobs) {
    const count = completionCounts.get(uid) || 0;
    const userDoc = await User.findById(uid).select('completedJobs').lean();
    if (userDoc && Number(userDoc.completedJobs || 0) < count) {
      await User.findByIdAndUpdate(uid, { $set: { completedJobs: count } });
    }
  }

  const targetRatingIds = new Set(affectedUserIds);
  if (forceRecalculateAll) {
    const reviewees = await Review.find({}, { revieweeId: 1, freelancerId: 1 }).lean();
    for (const r of reviewees) {
      const targetId = r.revieweeId || r.freelancerId;
      if (targetId) targetRatingIds.add(String(targetId));
    }
  }

  if (targetRatingIds.size === 0) return 0;

  let recalcFn = recalculateUserRating;
  if (!recalcFn) {
    const { reviewService } = await import('../services/reviewService.js');
    recalcFn = (uid) => reviewService.recalculateUserRating(uid);
  }

  let updatedRatings = 0;
  for (const uid of targetRatingIds) {
    if (!mongoose.Types.ObjectId.isValid(uid)) continue;
    await recalcFn(uid);
    updatedRatings += 1;
  }
  return updatedRatings;
}

async function runMigration({
  dryRun = false,
  recalculateRatings = true,
  forceRecalculateAll = false,
  recalculateUserRating = null,
  logger = console,
} = {}) {
  if (mongoose.connection.readyState !== 1) {
    return {
      skipped: true,
      reason: 'not_connected',
      backfilledReviews: 0,
      droppedLegacyIndex: false,
      syncedIndexes: false,
      backfilledOrders: 0,
      recalculatedUsers: 0,
    };
  }

  const reviewsCollection = mongoose.connection.collection('reviews');
  const ordersCollection = mongoose.connection.collection('orders');
  const affectedUserIds = new Set();

  // 1. Backfill legacy review docs BEFORE syncing unique compound indexes
  const backfilledReviews = await backfillLegacyReviews({
    reviewsCollection,
    dryRun,
    affectedUserIds,
  });

  // 2. Drop legacy unique orderId_1 index if present and sync new two-way compound indexes
  const { droppedLegacyIndex, syncedIndexes } = await upgradeLegacyReviewIndexes({
    reviewsCollection,
    dryRun,
    logger,
  });

  // 3. Backfill legacy Completed orders (fixes missing clientReviewed or missing review window)
  const backfilledOrders = await backfillLegacyCompletedOrders({
    ordersCollection,
    dryRun,
    affectedUserIds,
  });

  // 4. Recalculate affected user stats only when needed or explicitly requested
  let recalculatedUsers = 0;
  const didMutateData = droppedLegacyIndex || backfilledReviews > 0 || backfilledOrders > 0;
  if (!dryRun && recalculateRatings && (didMutateData || forceRecalculateAll)) {
    recalculatedUsers = await reconcileUserStats({
      affectedUserIds,
      forceRecalculateAll,
      recalculateUserRating,
    });
  }

  return {
    skipped: false,
    backfilledReviews,
    droppedLegacyIndex,
    syncedIndexes,
    backfilledOrders,
    recalculatedUsers,
  };
}

/**
 * Safely and idempotently upgrades legacy single-review indexes (`reviews.orderId_1`),
 * backfills legacy Review & Completed Order documents, and recalculates affected ratings.
 */
export async function ensureTwoWayReviewSchemaReady(options = {}) {
  if (options?.dryRun) {
    return runMigration(options);
  }
  if (activeMigrationPromise) {
    return activeMigrationPromise;
  }
  activeMigrationPromise = runMigration(options).finally(() => {
    activeMigrationPromise = null;
  });
  return activeMigrationPromise;
}
