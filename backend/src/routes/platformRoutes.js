import { Router } from 'express';
import { optionalAuth } from '../middleware/auth.js';
import { platformSettingsService } from '../services/platformSettingsService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get(
  '/status',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const status = await platformSettingsService.getPublicPlatformStatus(
      req.user?.role || null
    );
    res.status(200).json({
      success: true,
      ...status,
    });
  })
);

export default router;
