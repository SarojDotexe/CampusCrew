import mongoose from 'mongoose';
import { MAX_REPORT_DETAILS_LENGTH, REPORT_REASON_ENUM } from '../config/reviews.js';

const reviewReportSchema = new mongoose.Schema(
  {
    reviewId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Review',
      required: true,
      index: true,
    },
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reason: {
      type: String,
      enum: REPORT_REASON_ENUM,
      required: [true, 'Report reason is required'],
    },
    details: {
      type: String,
      trim: true,
      default: '',
      maxlength: MAX_REPORT_DETAILS_LENGTH,
    },
    status: {
      type: String,
      enum: ['open', 'reviewed_dismissed', 'action_taken'],
      default: 'open',
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Prevent duplicate reports by the same user for the same review
reviewReportSchema.index({ reviewId: 1, reporterId: 1 }, { unique: true });

export const ReviewReport = mongoose.model('ReviewReport', reviewReportSchema);
