import { Router } from 'express';
import { env } from '../config/env.js';
import { COMMISSION_CONFIG } from '../config/commission.js';
import { getDatabaseStatus } from '../config/db.js';

const router = Router();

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

export default router;
