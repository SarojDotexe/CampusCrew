import mongoose from 'mongoose';

/**
 * Executes work inside a MongoDB ACID transaction when connected to a replica set (Atlas M0+).
 * Falls back gracefully to un-sessioned execution in unit tests or standalone local mongod.
 */
export async function withOptionalTransaction(work) {
  if (mongoose.connection.readyState !== 1) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    const isStandaloneError =
      err?.code === 20 || /Transaction numbers are only allowed on a replica set/i.test(err?.message);
    if (isStandaloneError) {
      return work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
