import mongoose from 'mongoose';

/**
 * Connects Mongoose to MongoDB Atlas (or local MongoDB) without exposing URI secrets in logs.
 */
export async function connectDatabase(mongoUri, { skipReviewMigration = false } = {}) {
  if (!mongoUri) {
    console.warn(
      '[CampusCrew DB] MONGODB_URI is not set. Database-backed routes will fail until configured in .env.'
    );
    return null;
  }

  mongoose.set('strictQuery', true);

  const connection = await mongoose.connect(mongoUri, {
    maxPoolSize: 10, // Safe connection pool size for MongoDB Atlas Free M0 (max 500 shared connections)
    serverSelectionTimeoutMS: 8000,
  });

  console.log(`[CampusCrew DB] Connected to MongoDB (${connection.connection.name})`);

  // Ensure legacy non-partial unique orderId index on conversations is upgraded cleanly
  // without altering existing conversation documents.
  try {
    const convCollection = mongoose.connection.collection('conversations');
    const indexes = await convCollection.indexes();
    const legacyOrderIdx = indexes.find(
      (idx) => idx.name === 'orderId_1' && idx.unique && !idx.partialFilterExpression && !idx.sparse
    );
    if (legacyOrderIdx) {
      await convCollection.dropIndex('orderId_1');
      await convCollection.createIndex(
        { orderId: 1 },
        { unique: true, partialFilterExpression: { orderId: { $type: 'objectId' } } }
      );
      console.log('[CampusCrew DB] Upgraded conversations.orderId_1 to partial unique index.');
    }
  } catch {
    // Collection may not exist on first boot; Mongoose schema indexes will be created normally.
  }

  // Ensure legacy reviews.orderId_1 unique index & existing completed orders/reviews
  // are safely upgraded for two-way double-blind reviews without deleting data.
  if (!skipReviewMigration) {
    try {
      const { ensureTwoWayReviewSchemaReady } = await import('../utils/reviewMigration.js');
      const summary = await ensureTwoWayReviewSchemaReady({ recalculateRatings: true });
      if (
        summary &&
        !summary.skipped &&
        (summary.droppedLegacyIndex || summary.backfilledReviews > 0 || summary.backfilledOrders > 0)
      ) {
        console.log('[CampusCrew DB] Two-way review migration summary:', summary);
      }
    } catch (err) {
      console.warn('[CampusCrew DB] Non-fatal review migration warning:', err?.message || err);
    }
  }

  return connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'disconnected';
}
