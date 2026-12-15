import mongoose from 'mongoose';

const platformSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'global',
      immutable: true,
    },
    registrationsEnabled: {
      type: Boolean,
      default: true,
    },
    taskPostingEnabled: {
      type: Boolean,
      default: true,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    maintenanceMessage: {
      type: String,
      trim: true,
      maxlength: [500, 'Maintenance message cannot exceed 500 characters'],
      default: 'CampusCrew is undergoing scheduled maintenance. Please check back shortly.',
    },
    supportEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [160, 'Support email cannot exceed 160 characters'],
      default: 'support@campuscrew.dev',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lastChangeReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Reason cannot exceed 500 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

export const PlatformSettings = mongoose.model('PlatformSettings', platformSettingsSchema);
