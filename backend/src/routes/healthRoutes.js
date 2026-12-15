import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { COMMISSION_CONFIG } from '../config/commission.js';
import { getDatabaseStatus } from '../config/db.js';
import { User } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const adminVerifyRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 500 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many verification attempts. Please wait and try again.',
  },
});

function secretsMatch(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  const providedDigest = crypto.createHash('sha256').update(provided).digest();
  const expectedDigest = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

/**
 * GET /api/health
 * Used by Render health checks and cold-start wake-up checks.
 */
router.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    service: 'campuscrew-api',
    environment: env.nodeEnv,
    database: getDatabaseStatus(),
    currency: COMMISSION_CONFIG.currency,
    timestamp: new Date().toISOString(),
  });
});

/**
 * TEMPORARY READ-ONLY CHECK (remove immediately after verifying production admin account).
 * Protected by ADMIN_VERIFY_SECRET (>= 32 chars) via x-admin-verify-secret header.
 */
router.get(
  '/admin-verify',
  adminVerifyRateLimiter,
  asyncHandler(async (req, res) => {
    res.set('Cache-Control', 'no-store');

    const configuredSecret = String(process.env.ADMIN_VERIFY_SECRET || '').trim();
    if (configuredSecret.length < 32) {
      return res.status(404).json({ success: false, message: 'Not found.' });
    }

    const providedSecret = String(req.get('x-admin-verify-secret') || '').trim();
    if (!providedSecret || !secretsMatch(providedSecret, configuredSecret)) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    try {
      const doc = await User.findOne({ email: 'admin@saroj38.com' })
        .select('role accountStatus -_id')
        .lean();

      return res.status(200).json({
        success: true,
        exists: Boolean(doc),
        role: doc?.role ?? null,
        accountStatus: doc?.accountStatus ?? null,
      });
    } catch {
      return res.status(500).json({
        success: false,
        message: 'Database verification query failed.',
      });
    }
  })
);

export default router;
