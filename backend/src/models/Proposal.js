import mongoose from 'mongoose';

export const PROPOSAL_STATUS_ENUM = ['Pending', 'Accepted', 'Rejected'];
export const AGREEMENT_STATUS_ENUM = [
  'None',
  'Pending Freelancer Confirmation',
  'Confirmed',
  'Declined',
];

const proposalSchema = new mongoose.Schema(
  {
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
      index: true,
    },
    freelancerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // Stored in integer paise (INR), e.g. ₹250 = 25000 paise
    proposedPrice: {
      type: Number,
      required: [true, 'Proposed price is required'],
      min: [10000, 'Minimum proposed price is ₹100 (10000 paise)'],
      validate: {
        validator: Number.isInteger,
        message: 'Proposed price must be stored in integer paise',
      },
    },
    estimatedDelivery: {
      type: Number,
      required: [true, 'Estimated delivery days is required'],
      min: 1,
      max: 90,
      validate: {
        validator: Number.isInteger,
        message: 'Estimated delivery must be an integer number of days',
      },
    },
    coverMessage: {
      type: String,
      required: [true, 'Cover message is required'],
      trim: true,
      minlength: 20,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: PROPOSAL_STATUS_ENUM,
      default: 'Pending',
      index: true,
    },
    agreementStatus: {
      type: String,
      enum: AGREEMENT_STATUS_ENUM,
      default: 'None',
      index: true,
    },
    negotiatedPrice: {
      type: Number,
      default: null,
      min: [10000, 'Minimum negotiated price is ₹100 (10000 paise)'],
      validate: {
        validator: (v) => v === null || v === undefined || Number.isInteger(v),
        message: 'Negotiated price must be stored in integer paise',
      },
    },
    clientConfirmedAt: {
      type: Date,
      default: null,
    },
    freelancerConfirmedAt: {
      type: Date,
      default: null,
    },
    agreedAt: {
      type: Date,
      default: null,
    },
    freelancerSeenAt: {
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

// Database-level guard preventing duplicate proposals from the same freelancer on the same task
proposalSchema.index({ taskId: 1, freelancerId: 1 }, { unique: true });

export const Proposal = mongoose.model('Proposal', proposalSchema);
