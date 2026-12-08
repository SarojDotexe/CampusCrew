import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { toUserDTO } from '../utils/userDto.js';

const SALT_ROUNDS = 10;

function signAuthToken(user) {
  if (!env.jwtSecret) {
    throw new AppError('JWT_SECRET is not configured on the server.', 500, 'AUTH_CONFIG_ERROR');
  }
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export const authService = {
  async registerUser(payload) {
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

    const token = signAuthToken(user);
    return { user: toUserDTO(user), token };
  },

  async updateProfile(userId, updates) {
    const user = await User.findByIdAndUpdate(
      userId,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!user) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }
    return toUserDTO(user);
  },
};
