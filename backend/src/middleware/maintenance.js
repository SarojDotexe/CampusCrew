import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { platformSettingsService } from '../services/platformSettingsService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertUserCanAuthenticate } from '../utils/sessionGuard.js';
import { AUTH_COOKIE_NAME } from './auth.js';

function extractTokenFromReq(req) {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (cookieToken) return cookieToken;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

/**
 * Blocks non-admin marketplace requests with 503 MAINTENANCE_MODE when platform
 * maintenanceMode is enabled. Fast-paths immediately when maintenance is off.
 */
export const enforceMaintenanceMode = asyncHandler(async (req, _res, next) => {
  const settings = await platformSettingsService.getEffectiveSettings();
  if (!settings.maintenanceMode) {
    return next();
  }

  const token = extractTokenFromReq(req);
  if (token && env.jwtSecret) {
    try {
      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.sub);
      await assertUserCanAuthenticate(user, decoded);
      if (user.role === 'admin') {
        return next();
      }
    } catch {
      // Fall through to maintenance rejection for non-admin or invalid tokens
    }
  }

  throw new AppError(
    settings.maintenanceMessage ||
      'CampusCrew is currently undergoing scheduled maintenance. Please check back shortly.',
    503,
    'MAINTENANCE_MODE'
  );
});
