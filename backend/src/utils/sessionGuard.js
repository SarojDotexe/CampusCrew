import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { AppError } from './AppError.js';

function canPersistSessionLift() {
  return (
    mongoose.connection.readyState === 1 || typeof User.findByIdAndUpdate?.mock === 'object'
  );
}

/**
 * Shared guard enforcing accountStatus ('active', 'suspended', 'banned')
 * and JWT tokenVersion revocation checks across HTTP auth, login, and Socket.IO.
 */
export async function assertUserCanAuthenticate(user, decodedToken = null) {
  if (!user) {
    throw new AppError('Authenticated user no longer exists.', 401, 'USER_NOT_FOUND');
  }

  let status = user.accountStatus || 'active';

  // Auto-lift temporary suspension once suspendedUntil has elapsed
  if (
    status === 'suspended' &&
    user.suspendedUntil &&
    new Date(user.suspendedUntil).getTime() <= Date.now()
  ) {
    status = 'active';
    user.accountStatus = 'active';
    user.suspendedUntil = null;
    if (canPersistSessionLift()) {
      await User.findByIdAndUpdate(user._id, {
        $set: { accountStatus: 'active', suspendedUntil: null },
      });
    }
  }

  if (status === 'banned') {
    throw new AppError(
      'This account has been permanently banned for violating platform policies.',
      403,
      'ACCOUNT_BANNED'
    );
  }

  if (status === 'suspended') {
    const untilMsg = user.suspendedUntil
      ? ` until ${new Date(user.suspendedUntil).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })}`
      : '';
    throw new AppError(
      `Your account is currently suspended${untilMsg}. Please contact support if you believe this is an error.`,
      403,
      'ACCOUNT_SUSPENDED'
    );
  }

  if (decodedToken) {
    const tokenVer = Number(decodedToken.ver ?? decodedToken.tokenVersion ?? 0);
    const userVer = Number(user.tokenVersion ?? 0);
    if (tokenVer !== userVer) {
      throw new AppError(
        'Your session has been revoked. Please log in again.',
        401,
        'SESSION_REVOKED'
      );
    }
  }

  return user;
}
