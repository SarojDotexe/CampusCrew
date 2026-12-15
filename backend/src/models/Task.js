import mongoose from 'mongoose';

export const TASK_CATEGORY_ENUM = [
  'Programming & Development',
  'Presentations & PPT',
  'Assignments & Documentation',
  'Graphic Design',
  'Video Editing',
  'Research & Writing',
];

export const TASK_STATUS_ENUM = [
  'Open',
  'In Progress',
  'Submitted',
  'Completed',
  'Cancelled',
];

export const TASK_MODERATION_STATUS_ENUM = ['visible', 'hidden', 'removed'];

const attachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    fileName: { type: String, required: true, trim: true },
    fileSize: { type: String, default: '' },
    mimeType: { type: String, default: '' },
  },
  { _id: false }
);

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: 6,
      maxlength: 180,
    },
    description: {
      type: String,
      required: [true, 'Task description is required'],
      trim: true,
      minlength: 20,
      maxlength: 4000,
    },
    category: {
      type: String,
      enum: TASK_CATEGORY_ENUM,
      required: [true, 'Category is required'],
      index: true,
    },
    requiredSkills: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one required skill must be provided',
      },
    },
    // Stored in integer paise (INR), e.g. ₹100 = 10000 paise
    budget: {
      type: Number,
      required: [true, 'Budget is required'],
      min: [10000, 'Minimum budget is ₹100 (10000 paise)'],
      validate: {
        validator: Number.isInteger,
        message: 'Budget must be stored in integer paise',
      },
    },
    deadline: {
      type: Date,
      required: [true, 'Deadline is required'],
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: TASK_STATUS_ENUM,
      default: 'Open',
      index: true,
    },
    proposalCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    acceptedProposalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Proposal',
      default: null,
    },
    moderationStatus: {
      type: String,
      enum: TASK_MODERATION_STATUS_ENUM,
      default: 'visible',
      index: true,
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
    isPhysicalRequired: {
      type: Boolean,
      default: false,
      index: true,
    },
    pickupPoint: {
      locationName: { type: String, trim: true, default: '', maxlength: 150 },
      address: { type: String, trim: true, default: '', maxlength: 500 },
      city: { type: String, trim: true, default: '', maxlength: 100 },
      state: { type: String, trim: true, default: '', maxlength: 100 },
      pinCode: { type: String, trim: true, default: '', maxlength: 12 },
      contactPhone: { type: String, trim: true, default: '', maxlength: 20 },
      instructions: { type: String, trim: true, default: '', maxlength: 500 },
      googleMapsUrl: { type: String, trim: true, default: '', maxlength: 1000 },
      coordinates: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.moderationReason;
        delete ret.moderatedBy;
        delete ret.__v;
        return ret;
      },
    },
  }
);

taskSchema.index({ status: 1, category: 1, createdAt: -1 });
taskSchema.index({ clientId: 1, createdAt: -1 });
taskSchema.index({ title: 'text', description: 'text' });

export const Task = mongoose.model('Task', taskSchema);
