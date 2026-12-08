import mongoose from 'mongoose';

/**
 * Connects Mongoose to MongoDB Atlas (or local MongoDB) without exposing URI secrets in logs.
 */
export async function connectDatabase(mongoUri) {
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
