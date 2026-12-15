import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { reviewService } from '../services/reviewService.js';
import {
  ensureTwoWayReviewSchemaReady,
  inspectPreMigrationState,
} from '../utils/reviewMigration.js';

const isDryRun = process.argv.includes('--dry-run');
const hasBackupConfirmation = process.argv.includes('--confirm-backup');

export async function runMigration() {
  if (!env.mongoUri) {
    throw new Error('MONGODB_URI is required to run review migration.');
  }

  if (!isDryRun && !hasBackupConfirmation) {
    throw new Error(
      'Live migration aborted: create a MongoDB Atlas snapshot/backup first, inspect --dry-run output, and re-run with --confirm-backup to apply changes.'
    );
  }

  console.log(`[Migration] Starting two-way review migration (${isDryRun ? 'DRY RUN' : 'LIVE'})...`);
  await connectDatabase(env.mongoUri, { skipReviewMigration: true });

  try {
    const precheck = await inspectPreMigrationState();
    console.log('[Migration] Pre-check Inspection:', JSON.stringify(precheck, null, 2));

    if (!isDryRun && precheck?.conflicts?.hasConflicts) {
      throw new Error(
        'Pre-migration conflict check failed (duplicate review pairs or orphan reviews detected). Resolve conflicts before running live migration.'
      );
    }

    const summary = await ensureTwoWayReviewSchemaReady({
      dryRun: isDryRun,
      recalculateRatings: !isDryRun,
      forceRecalculateAll: !isDryRun,
      recalculateUserRating: (uid) => reviewService.recalculateUserRating(uid),
      logger: console,
    });

    const report = {
      mode: isDryRun ? 'dry-run' : 'live',
      precheck,
      summary,
      plannedChanges: [
        'Backfill missing reviewerId, revieweeId, reviewerRole, overallRating, visibilityStatus on legacy review docs.',
        'Drop legacy single-field unique index reviews.orderId_1 if present.',
        'Sync unique compound indexes reviews.(orderId, reviewerId) and reviews.(orderId, reviewerRole).',
        'Backfill clientReviewed, freelancerReviewed, and 7-day reviewWindowExpiresAt on legacy Completed orders.',
        'Recalculate user averageRating, totalReviews, and completedJobs from published reviews.',
      ],
    };

    console.log('[Migration] Report:', JSON.stringify(report, null, 2));
    console.log('[Migration] Done.');
    return report;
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
