import mongoose from 'mongoose';

export const REPORT_TARGET_TYPE_ENUM = ['user', 'task', 'order', 'message'];
export const REPORT_CATEGORY_ENUM = [
  'spam',
  'fraud_scam',
  'harassment',
  'inappropriate_content',
  'off_platform_payment',
  'fake_listing',
  'non_delivery',
  'other',
];
export const REPORT_STATUS_ENUM = ['pending', 'under_review', 'resolved', 'dismissed'];

const reportSchema = new mongoose.Schema(
  {
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    targetType: {
      type: String,
      enum: REPORT_TARGET_TYPE_ENUM,
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    targetUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    category: {
      type: String,
      enum: REPORT_CATEGORY_ENUM,
      required: true,
    },
    reason: {
      type: String,
      required: [true, 'Report reason is required'],
      trim: true,
      maxlength: [1000, 'Report reason cannot exceed 1000 characters'],
    },
    details: {
      type: String,
      trim: true,
      maxlength: [2000, 'Details cannot exceed 2000 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: REPORT_STATUS_ENUM,
      default: 'pending',
    },
    assignedAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: [1000, 'Resolution note cannot exceed 1000 characters'],
      default: '',
    },
    actionTaken: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

reportSchema.pre('validate', function validateSelfReport() {
  if (
    this.targetType === 'user' &&
    this.reporterId &&
    this.targetId &&
    String(this.reporterId) === String(this.targetId)
  ) {
    throw new Error('You cannot report your own account.');
  }
});

reportSchema.index({ reporterId: 1, targetType: 1, targetId: 1 }, { unique: true });
reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ targetType: 1, targetId: 1 });

export const Report = mongoose.model('Report', reportSchema);
