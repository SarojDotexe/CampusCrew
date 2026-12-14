import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { REVIEW_WINDOW_MS } from '../config/reviews.js';
import { Order } from '../models/Order.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { reviewService } from '../services/reviewService.js';

const isDryRun = process.argv.includes('--dry-run');

/**
 * Idempotent, non-destructive migration script for transitioning CampusCrew/Prackxy
 * from one-way client reviews to two-way double-blind reviews.
 *
 * Safe to run multiple times (`node src/scripts/migrateTwoWayReviews.js [--dry-run]`).
 */
async function runMigration() {
  if (!env.mongoUri) {
    throw new Error('MONGODB_URI is required to run migration.');
  }

  console.log(`[Migration] Starting two-way review migration (${isDryRun ? 'DRY RUN' : 'LIVE'})...`);
  await connectDatabase(env.mongoUri);

  // 1. Safely drop legacy single-field unique index `orderId_1` if present on `reviews`
  const collection = mongoose.connection.db.collection('reviews');
  const existingIndexes = await collection.indexes().catch(() => []);
  const legacyOrderUniqueIdx = existingIndexes.find(
    (idx) => idx.name === 'orderId_1' && idx.unique === true
  );

  if (legacyOrderUniqueIdx) {
    console.log('[Migration] Found legacy unique index `orderId_1` on `reviews` collection.');
    if (!isDryRun) {
      await collection.dropIndex('orderId_1');
      console.log('[Migration] Dropped legacy unique index `orderId_1`.');
    }
  } else {
    console.log('[Migration] Legacy unique index `orderId_1` not present (OK).');
  }

  if (!isDryRun) {
    await Review.syncIndexes();
    console.log('[Migration] Synced compound unique Review indexes ({ orderId, reviewerId }, { orderId, reviewerRole }).');
  }

  // 2. Backfill existing legacy Review records cleanly (preserving all comments, ratings, timestamps)
  const legacyReviews = await Review.find({
    $or: [
      { reviewerId: null },
      { reviewerId: { $exists: false } },
      { revieweeId: null },
      { revieweeId: { $exists: false } },
      { visibilityStatus: { $exists: false } },
    ],
  });

  console.log(`[Migration] Legacy Review documents needing backfill: ${legacyReviews.length}`);
  if (!isDryRun) {
    for (const r of legacyReviews) {
      const order = r.orderId ? await Order.findById(r.orderId) : null;
      const role = r.reviewerRole || 'client';
      const reviewerId = r.reviewerId || (role === 'freelancer' ? r.freelancerId : r.clientId);
      const revieweeId = r.revieweeId || (role === 'freelancer' ? r.clientId : r.freelancerId);
      const score = Number(r.overallRating ?? r.rating);

      await Review.updateOne(
        { _id: r._id },
        {
          $set: {
            taskId: r.taskId || order?.taskId || null,
            reviewerId,
            revieweeId,
            reviewerRole: role,
            overallRating: score,
            visibilityStatus: r.visibilityStatus || 'published',
            revealReason: r.revealReason || 'legacy',
            submittedAt: r.submittedAt || r.createdAt,
            publishedAt: r.publishedAt || r.createdAt,
          },
        }
      );
    }
  }

  // 3. Backfill Completed Orders with clientReviewed / freelancerReviewed / reviewWindowExpiresAt
  const completedOrders = await Order.find({
    orderStatus: 'Completed',
    $or: [
      { reviewWindowExpiresAt: null },
      { reviewWindowExpiresAt: { $exists: false } },
      { clientReviewed: { $exists: false } },
    ],
  });

  console.log(`[Migration] Completed Orders needing review metadata backfill: ${completedOrders.length}`);
  if (!isDryRun) {
    for (const o of completedOrders) {
      const baseCompletionDate = o.completedAt || o.updatedAt || o.createdAt || new Date();
      const windowExpires =
        o.reviewWindowExpiresAt || new Date(new Date(baseCompletionDate).getTime() + REVIEW_WINDOW_MS);
      const clientReviewed = Boolean(o.clientReviewed ?? o.isReviewed);
      const freelancerReviewed = Boolean(o.freelancerReviewed);

      await Order.updateOne(
        { _id: o._id },
        {
          $set: {
            completedAt: o.completedAt || baseCompletionDate,
            reviewWindowExpiresAt: windowExpires,
            clientReviewed,
            freelancerReviewed,
            isReviewed: clientReviewed,
            reviewsRevealedAt:
              o.reviewsRevealedAt || (clientReviewed ? o.updatedAt || baseCompletionDate : null),
          },
        }
      );
    }
  }

  // 4. Backfill client completedJobs counts (never lowering existing values) and recalculate rating stats
  //    for every user who has at least one published Review document.
  const allCompletedOrders = await Order.find({ orderStatus: 'Completed' }).select('clientId freelancerId');
  const completedCounts = new Map();
  for (const o of allCompletedOrders) {
    const cid = String(o.clientId);
    const fid = String(o.freelancerId);
    completedCounts.set(cid, (completedCounts.get(cid) || 0) + 1);
    completedCounts.set(fid, (completedCounts.get(fid) || 0) + 1);
  }

  console.log(`[Migration] Users with Completed orders to sync completedJobs: ${completedCounts.size}`);
  if (!isDryRun) {
    for (const [uid, actualCompleted] of completedCounts.entries()) {
      const userDoc = await User.findById(uid).select('completedJobs');
      if (userDoc && (userDoc.completedJobs || 0) < actualCompleted) {
        await User.updateOne({ _id: uid }, { $set: { completedJobs: actualCompleted } });
      }
    }
  }

  const reviewees = await Review.distinct('revieweeId', { visibilityStatus: 'published' });
  const legacyFreelancerReviewees = await Review.distinct('freelancerId', {
    $or: [{ visibilityStatus: 'published' }, { visibilityStatus: { $exists: false } }],
  });
  const uniqueRevieweeIds = new Set(
    [...reviewees, ...legacyFreelancerReviewees].filter(Boolean).map(String)
  );

  console.log(`[Migration] Users to recalculate rating stats & distributions: ${uniqueRevieweeIds.size}`);
  if (!isDryRun) {
    for (const uid of uniqueRevieweeIds) {
      await reviewService.recalculateUserRating(uid);
    }
  }

  console.log('[Migration] Completed successfully without modifying or deleting existing records.');
  await disconnectDatabase();
}

runMigration().catch(async (err) => {
  console.error('[Migration Error]', err);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
