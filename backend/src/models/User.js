import mongoose from 'mongoose';

export const USER_ROLE_ENUM = ['client', 'freelancer', 'admin'];
export const ACCOUNT_STATUS_ENUM = ['active', 'suspended', 'banned'];

const portfolioItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: USER_ROLE_ENUM,
      required: [true, 'Role is required'],
      index: true,
    },
    accountStatus: {
      type: String,
      enum: ACCOUNT_STATUS_ENUM,
      default: 'active',
      index: true,
    },
    suspendedUntil: {
      type: Date,
      default: null,
    },
    moderationReason: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
      select: false,
    },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      select: false,
    },
    moderatedAt: {
      type: Date,
      default: null,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    collegeName: {
      type: String,
      trim: true,
      default: '',
      maxlength: 150,
    },
    programEnrolled: {
      type: String,
      trim: true,
      default: '',
      maxlength: 150,
    },
    academicYear: {
      type: String,
      enum: ['', '1st Year', '2nd Year', '3rd Year', '4th Year', 'Masters / PG'],
      default: '',
    },
    skills: {
      type: [String],
      default: [],
    },
    bio: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    profilePicture: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
    },
    portfolio: {
      type: [portfolioItemSchema],
      default: [],
    },
    rating: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0, min: 0 },
      distribution: {
        5: { type: Number, default: 0, min: 0 },
        4: { type: Number, default: 0, min: 0 },
        3: { type: Number, default: 0, min: 0 },
        2: { type: Number, default: 0, min: 0 },
        1: { type: Number, default: 0, min: 0 },
      },
      categoryAverages: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
      },
    },
    completedJobs: {
      type: Number,
      default: 0,
      min: 0,
    },
    hasAcknowledgedChatSafety: {
      type: Boolean,
      default: false,
    },
    chatSafetyAcknowledgedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.moderationReason;
        delete ret.moderatedBy;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
