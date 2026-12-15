import mongoose from 'mongoose';

export const ANNOUNCEMENT_SEVERITY_ENUM = ['info', 'warning', 'success', 'critical'];
export const ANNOUNCEMENT_AUDIENCE_ENUM = ['all', 'clients', 'freelancers'];

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Announcement title is required'],
      trim: true,
      maxlength: [160, 'Announcement title cannot exceed 160 characters'],
    },
    message: {
      type: String,
      required: [true, 'Announcement message is required'],
      trim: true,
      maxlength: [2000, 'Announcement message cannot exceed 2000 characters'],
    },
    severity: {
      type: String,
      enum: ANNOUNCEMENT_SEVERITY_ENUM,
      default: 'info',
    },
    audience: {
      type: String,
      enum: ANNOUNCEMENT_AUDIENCE_ENUM,
      default: 'all',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    deactivatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    deactivatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

announcementSchema.index({ isActive: 1, audience: 1, createdAt: -1 });

export const Announcement = mongoose.model('Announcement', announcementSchema);
