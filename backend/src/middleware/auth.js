import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertUserCanAuthenticate } from '../utils/sessionGuard.js';

export const AUTH_COOKIE_NAME = 'campuscrew_token';

function extractToken(req) {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

/**
 * Verifies JWT from HttpOnly cookie or Bearer header and attaches req.user.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  if (!env.jwtSecret) {
    throw new AppError('Authentication is not configured on the server.', 500, 'AUTH_CONFIG_ERROR');
  }

  const token = extractToken(req);
  if (!token) {
    throw new AppError('Authentication required. Please log in.', 401, 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError('Invalid or expired session token.', 401, 'INVALID_TOKEN');
  }

  const user = await User.findById(decoded.sub);
  await assertUserCanAuthenticate(user, decoded);

  req.user = {
    id: String(user._id),
    role: user.role,
    doc: user,
  };
  next();
});

/**
 * Optionally verifies JWT when present, attaching req.user without blocking guests.
 */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  req.user = null;
  if (!env.jwtSecret) return next();

  const token = extractToken(req);
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.sub);
    await assertUserCanAuthenticate(user, decoded);
    req.user = {
      id: String(user._id),
      role: user.role,
      doc: user,
    };
  } catch {
    req.user = null;
  }
  return next();
});

/**
 * Enforces role-based access control on protected routes.
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN')
      );
    }
    return next();
  };
}
