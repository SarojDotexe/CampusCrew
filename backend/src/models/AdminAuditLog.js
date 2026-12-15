import mongoose from 'mongoose';

export const ADMIN_AUDIT_ACTION_ENUM = [
  'user_suspended',
  'user_banned',
  'user_reactivated',
  'user_sessions_revoked',
  'task_hidden',
  'task_restored',
  'task_removed',
  'review_hidden',
  'review_restored',
  'report_updated',
  'report_resolved',
  'report_dismissed',
  'review_report_updated',
  'review_report_resolved',
  'review_report_dismissed',
  'announcement_created',
  'announcement_deactivated',
  'settings_updated',
  'admin_provisioned',
];

export const ADMIN_AUDIT_TARGET_TYPE_ENUM = [
  'user',
  'task',
  'order',
  'review',
  'report',
  'review_report',
  'announcement',
  'settings',
];

const IMMUTABLE_OPERATIONS = [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'replaceOne',
  'findOneAndReplace',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
];

const adminAuditLogSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    adminEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    action: {
      type: String,
      enum: ADMIN_AUDIT_ACTION_ENUM,
      required: true,
    },
    targetType: {
      type: String,
      enum: ADMIN_AUDIT_TARGET_TYPE_ENUM,
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    reason: {
      type: String,
      required: [true, 'Audit reason is required'],
      trim: true,
      maxlength: [1000, 'Audit reason cannot exceed 1000 characters'],
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    userAgent: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  { timestamps: false, versionKey: false }
);

adminAuditLogSchema.pre('save', function blockAuditDocUpdate() {
  if (!this.isNew) {
    throw new Error('AdminAuditLog entries are append-only and cannot be modified or deleted.');
  }
});

adminAuditLogSchema.pre(IMMUTABLE_OPERATIONS, function blockAuditMutation() {
  throw new Error('AdminAuditLog entries are append-only and cannot be modified or deleted.');
});

adminAuditLogSchema.pre('deleteOne', { document: true, query: false }, function blockDocDelete() {
  throw new Error('AdminAuditLog entries are append-only and cannot be modified or deleted.');
});

adminAuditLogSchema.index({ createdAt: -1 });
adminAuditLogSchema.index({ adminId: 1, createdAt: -1 });
adminAuditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

export const AdminAuditLog = mongoose.model('AdminAuditLog', adminAuditLogSchema);
