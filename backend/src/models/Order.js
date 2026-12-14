import mongoose from 'mongoose';

export const ORDER_STATUS_ENUM = ['In Progress', 'Submitted', 'Completed'];
export const PAYMENT_STATUS_ENUM = ['NOT_REQUIRED', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'];
export const PAYOUT_STATUS_ENUM = ['NOT_STARTED', 'PENDING', 'PAID', 'FAILED'];

const submittedFileSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    fileName: { type: String, required: true, trim: true },
    fileSize: { type: String, default: '' },
    mimeType: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
      unique: true,
    },
    proposalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Proposal',
      required: true,
      unique: true,
    },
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
    // Monetary snapshot fields stored in integer paise (INR)
    agreedPrice: {
      type: Number,
      required: true,
      min: 10000,
      validate: {
        validator: Number.isInteger,
        message: 'agreedPrice must be an integer in paise',
      },
    },
    currency: {
      type: String,
      enum: ['INR'],
      default: 'INR',
      required: true,
    },
    commissionRate: {
      type: Number,
      required: true,
      min: 0,
      max: 0.5,
    },
    platformCommission: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'platformCommission must be an integer in paise',
      },
    },
    freelancerEarnings: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'freelancerEarnings must be an integer in paise',
      },
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUS_ENUM,
      default: 'NOT_REQUIRED',
    },
    payoutStatus: {
      type: String,
      enum: PAYOUT_STATUS_ENUM,
      default: 'NOT_STARTED',
    },
    paymentProvider: {
      type: String,
      default: null,
    },
    paymentReference: {
      type: String,
      default: null,
    },
    orderStatus: {
      type: String,
      enum: ORDER_STATUS_ENUM,
      default: 'In Progress',
      index: true,
    },
    submittedFiles: {
      type: [submittedFileSchema],
      default: [],
    },
    deliveryMessage: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2000,
    },
    isReviewed: {
      type: Boolean,
      default: false,
    },
    clientReviewed: {
      type: Boolean,
      default: false,
    },
    clientReviewedAt: {
      type: Date,
      default: null,
    },
    freelancerReviewed: {
      type: Boolean,
      default: false,
    },
    freelancerReviewedAt: {
      type: Date,
      default: null,
    },
    reviewWindowExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    reviewsRevealedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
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

orderSchema.index({ clientId: 1, orderStatus: 1, createdAt: -1 });
orderSchema.index({ freelancerId: 1, orderStatus: 1, createdAt: -1 });

export const Order = mongoose.model('Order', orderSchema);
