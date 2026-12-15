import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { toUserDTO } from '../utils/userDto.js';
import { assertUserCanAuthenticate } from '../utils/sessionGuard.js';
import { platformSettingsService } from './platformSettingsService.js';

const SALT_ROUNDS = 10;

function signAuthToken(user) {
  if (!env.jwtSecret) {
    throw new AppError('JWT_SECRET is not configured on the server.', 500, 'AUTH_CONFIG_ERROR');
  }
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      ver: Number(user.tokenVersion ?? 0),
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export const authService = {
  async registerUser(payload) {
    const settings = await platformSettingsService.getEffectiveSettings();
    if (settings.maintenanceMode) {
      throw new AppError(
        settings.maintenanceMessage ||
          'CampusCrew is currently undergoing scheduled maintenance.',
        503,
        'MAINTENANCE_MODE'
      );
    }
    if (!settings.registrationsEnabled) {
      throw new AppError(
        'New account registrations are temporarily paused by the administrator.',
        403,
        'REGISTRATIONS_DISABLED'
      );
    }

    const existing = await User.findOne({ email: payload.email });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(payload.password, SALT_ROUNDS);

    try {
      const user = await User.create({
        name: payload.name,
        email: payload.email,
        passwordHash,
        role: payload.role,
        collegeName: payload.collegeName,
        programEnrolled: payload.role === 'freelancer' ? payload.programEnrolled : '',
        academicYear: payload.role === 'freelancer' ? payload.academicYear : '',
        skills: payload.role === 'freelancer' ? payload.skills : [],
        bio: payload.role === 'freelancer' ? payload.bio : '',
      });

      const token = signAuthToken(user);
      return { user: toUserDTO(user), token };
    } catch (err) {
      if (err?.code === 11000) {
        throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
      }
      throw err;
    }
  },

  async loginUser({ email, password }) {
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    await assertUserCanAuthenticate(user);

    const settings = await platformSettingsService.getEffectiveSettings();
    if (settings.maintenanceMode && user.role !== 'admin') {
      throw new AppError(
        settings.maintenanceMessage ||
          'CampusCrew is currently undergoing scheduled maintenance.',
        503,
        'MAINTENANCE_MODE'
      );
    }

    const token = signAuthToken(user);
    return { user: toUserDTO(user), token };
  },

  async updateProfile(userId, updates) {
    let previousAvatarPublicId = '';
    if (updates.profilePicture && typeof User.findById === 'function') {
      try {
        const existing = await User.findById(userId);
        previousAvatarPublicId = existing?.profilePicture?.publicId || '';
      } catch {
        previousAvatarPublicId = '';
      }
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!user) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    if (
      updates.profilePicture &&
      previousAvatarPublicId &&
      previousAvatarPublicId !== updates.profilePicture.publicId &&
      !env.isTest &&
      isCloudinaryConfigured()
    ) {
      cloudinary.uploader.destroy(previousAvatarPublicId).catch(() => {});
    }

    return toUserDTO(user);
  },

  async acknowledgeChatSafety(userId) {
    const existing = await User.findById(userId);
    if (!existing) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    if (existing.hasAcknowledgedChatSafety) {
      return toUserDTO(existing);
    }

    const updated = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          hasAcknowledgedChatSafety: true,
          chatSafetyAcknowledgedAt: existing.chatSafetyAcknowledgedAt || new Date(),
        },
      },
      { new: true }
    );

    return toUserDTO(updated);
  },
};
