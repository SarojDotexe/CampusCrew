import mongoose from 'mongoose';
import {
  ALL_CATEGORY_KEYS,
  MAX_PRIVATE_FEEDBACK_LENGTH,
  MAX_REVIEW_COMMENT_LENGTH,
  MAX_REVIEW_EDITS,
  MAX_REVIEW_TAGS,
  PRIVATE_FEEDBACK_REASONS,
  REVIEWER_ROLES,
  REVIEW_REVEAL_REASON_ENUM,
  REVIEW_VISIBILITY_STATUS_ENUM,
  getRequiredCategoriesForRole,
} from '../config/reviews.js';

function isValidCategoryStar(value) {
  return value === undefined || value === null || (Number.isInteger(value) && value >= 1 && value <= 5);
}

const categoryRatingFields = ALL_CATEGORY_KEYS.reduce((acc, key) => {
  acc[key] = {
    type: Number,
    min: [1, 'Category rating must be between 1 and 5'],
    max: [5, 'Category rating must be between 1 and 5'],
    validate: {
      validator: isValidCategoryStar,
      message: 'Each category rating must be an integer from 1 to 5',
    },
  };
  return acc;
}, {});

const categoryRatingsSchema = new mongoose.Schema(categoryRatingFields, { _id: false });

const privateFeedbackSchema = new mongoose.Schema(
  {
    reason: {
      type: String,
      enum: PRIVATE_FEEDBACK_REASONS,
      default: '',
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: MAX_PRIVATE_FEEDBACK_LENGTH,
    },
  },
  { _id: false }
);

const reviewSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
      index: true,
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    revieweeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    reviewerRole: {
      type: String,
      enum: REVIEWER_ROLES,
      default: 'client',
      index: true,
    },
    // Preserved participant references for clean lookups and backward compatibility
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    freelancerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
    },
    overallRating: {
      type: Number,
      min: [1, 'Overall rating must be between 1 and 5'],
      max: [5, 'Overall rating must be between 1 and 5'],
      default: null,
    },
    categoryRatings: {
      type: categoryRatingsSchema,
      default: undefined,
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= MAX_REVIEW_TAGS,
        message: `You can select up to ${MAX_REVIEW_TAGS} quick feedback tags`,
      },
    },
    comment: {
      type: String,
      trim: true,
      default: '',
      maxlength: MAX_REVIEW_COMMENT_LENGTH,
    },
    privateFeedback: {
      type: privateFeedbackSchema,
      default: undefined,
      select: false,
    },
    visibilityStatus: {
      type: String,
      enum: REVIEW_VISIBILITY_STATUS_ENUM,
      default: 'pending_counterpart',
      index: true,
    },
    revealReason: {
      type: String,
      enum: [...REVIEW_REVEAL_REASON_ENUM, null],
      default: null,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    publishedAt: {
      type: Date,
      default: null,
      index: true,
    },
    editCount: {
      type: Number,
      default: 0,
      min: 0,
      max: MAX_REVIEW_EDITS,
    },
    lastEditedAt: {
      type: Date,
      default: null,
    },
    reportCount: {
      type: Number,
      default: 0,
      min: 0,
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
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.privateFeedback;
        delete ret.moderationReason;
        delete ret.moderatedBy;
        delete ret.__v;
        return ret;
      },
    },
  }
);

reviewSchema.pre('validate', function syncTwoWayFields() {
  if (!this.reviewerId && this.clientId) {
    this.reviewerId = this.reviewerRole === 'freelancer' ? this.freelancerId : this.clientId;
  }
  if (!this.revieweeId && this.freelancerId) {
    this.revieweeId = this.reviewerRole === 'freelancer' ? this.clientId : this.freelancerId;
  }
  if (this.reviewerId && this.revieweeId && String(this.reviewerId) === String(this.revieweeId)) {
    this.invalidate('revieweeId', 'Self-reviews are not allowed.');
  }
  if (this.overallRating == null && this.rating != null) {
    this.overallRating = this.rating;
  } else if (this.rating == null && this.overallRating != null) {
    this.rating = this.overallRating;
  }

  if (this.categoryRatings) {
    const requiredKeys = getRequiredCategoriesForRole(this.reviewerRole || 'client');
    for (const key of requiredKeys) {
      const val = this.categoryRatings[key];
      if (!Number.isInteger(val) || val < 1 || val > 5) {
        this.invalidate(`categoryRatings.${key}`, `Category rating "${key}" must be an integer 1..5.`);
      }
    }
  }
});

// Enforces max 1 review per participant and max 1 per role per order
reviewSchema.index({ orderId: 1, reviewerId: 1 }, { unique: true });
reviewSchema.index({ orderId: 1, reviewerRole: 1 }, { unique: true });
reviewSchema.index({ revieweeId: 1, visibilityStatus: 1, publishedAt: -1 });
reviewSchema.index({ visibilityStatus: 1, submittedAt: 1 });
// Legacy lookup compatibility
reviewSchema.index({ freelancerId: 1, createdAt: -1 });

export const Review = mongoose.model('Review', reviewSchema);
