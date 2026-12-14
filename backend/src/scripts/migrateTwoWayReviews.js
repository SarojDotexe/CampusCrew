import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { reviewService } from '../services/reviewService.js';
import { ensureTwoWayReviewSchemaReady } from '../utils/reviewMigration.js';

const isDryRun = process.argv.includes('--dry-run');

export async function runMigration() {
  if (!env.mongoUri) {
    throw new Error('MONGODB_URI is required to run review migration.');
  }

  console.log(`[Migration] Starting two-way review migration (${isDryRun ? 'DRY RUN' : 'LIVE'})...`);
  await connectDatabase(env.mongoUri, { skipReviewMigration: true });

  try {
    const summary = await ensureTwoWayReviewSchemaReady({
      dryRun: isDryRun,
      recalculateRatings: !isDryRun,
      forceRecalculateAll: !isDryRun,
      recalculateUserRating: (uid) => reviewService.recalculateUserRating(uid),
      logger: console,
    });

    console.log('[Migration] Summary:', JSON.stringify(summary));
    console.log('[Migration] Done.');
    return summary;
  } finally {
    await disconnectDatabase();
  }
}

const invokedDirectly =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (invokedDirectly) {
  runMigration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Migration] Failed:', err);
      process.exit(1);
    });
}
