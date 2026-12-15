import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { AdminAuditLog, User } from '../models/index.js';

const ADMIN_SALT_ROUNDS = 12;

function hasFlag(flag) {
  return process.argv.includes(flag);
}

/**
 * Provision or update a backend-only admin account from environment variables.
 * Never prints password values or secrets.
 */
export async function provisionAdminFromEnv({
  email = process.env.ADMIN_EMAIL,
  password = process.env.ADMIN_PASSWORD,
  name = process.env.ADMIN_NAME || 'CampusCrew Admin',
  promoteExisting = hasFlag('--promote-existing'),
  resetPassword = hasFlag('--reset-password'),
  logger = console,
} = {}) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(password || '');
  const trimmedName = String(name || 'CampusCrew Admin').trim();

  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('ADMIN_EMAIL environment variable must be set to a valid email address.');
  }

  if (rawPassword.length < 12) {
    throw new Error('ADMIN_PASSWORD environment variable must be at least 12 characters long.');
  }

  if (trimmedName.length < 2) {
    throw new Error('ADMIN_NAME must be at least 2 characters long.');
  }

  const existing = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!existing) {
    const passwordHash = await bcrypt.hash(rawPassword, ADMIN_SALT_ROUNDS);
    const created = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      passwordHash,
      role: 'admin',
      accountStatus: 'active',
      tokenVersion: 0,
      collegeName: 'Platform Operations',
      department: 'Trust & Safety',
      bio: 'CampusCrew platform administrator.',
    });

    await AdminAuditLog.create({
      adminId: created._id,
      adminEmail: created.email,
      action: 'admin_provisioned',
      targetType: 'user',
      targetId: created._id,
      reason: 'Provisioned admin account via backend script.',
      metadata: { mode: 'created' },
    });

    logger?.log?.(`[Admin Provision] Created admin account for ${created.email}.`);
    return { status: 'created', userId: String(created._id), email: created.email };
  }

  if (existing.role !== 'admin' && !promoteExisting) {
    throw new Error(
      `Account ${normalizedEmail} already exists with role "${existing.role}". Re-run with --promote-existing to promote it to admin.`
    );
  }

  if (existing.role === 'admin' && !resetPassword) {
    logger?.log?.(
      `[Admin Provision] Admin account ${existing.email} already exists. Pass --reset-password to rotate its password.`
    );
    return { status: 'unchanged', userId: String(existing._id), email: existing.email };
  }

  const passwordHash = await bcrypt.hash(rawPassword, ADMIN_SALT_ROUNDS);
  existing.role = 'admin';
  existing.accountStatus = 'active';
  existing.suspendedUntil = null;
  existing.passwordHash = passwordHash;
  existing.tokenVersion = Number(existing.tokenVersion ?? 0) + 1;
  if (trimmedName) {
    existing.name = trimmedName;
  }
  await existing.save();

  await AdminAuditLog.create({
    adminId: existing._id,
    adminEmail: existing.email,
    action: 'admin_provisioned',
    targetType: 'user',
    targetId: existing._id,
    reason: promoteExisting
      ? 'Promoted existing account to admin via backend script.'
      : 'Rotated admin credentials via backend script.',
    metadata: {
      mode: promoteExisting ? 'promoted' : 'password_reset',
      tokenVersion: existing.tokenVersion,
    },
  });

  logger?.log?.(
    `[Admin Provision] Updated admin account for ${existing.email} (sessions rotated).`
  );
  return {
    status: promoteExisting ? 'promoted' : 'updated',
    userId: String(existing._id),
    email: existing.email,
  };
}

async function runCli() {
  if (!env.mongoUri) {
    throw new Error('MONGODB_URI environment variable is required.');
  }

  await connectDatabase(env.mongoUri, { skipReviewMigration: true });
  try {
    await provisionAdminFromEnv();
  } finally {
    await disconnectDatabase();
  }
}

const invokedDirectly =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (invokedDirectly) {
  runCli()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Admin Provision] Failed:', err?.message || err);
      process.exit(1);
    });
}
