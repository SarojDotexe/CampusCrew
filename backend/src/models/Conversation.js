import mongoose from 'mongoose';

export const CONVERSATION_TYPE_ENUM = ['direct', 'proposal', 'order'];

const conversationSchema = new mongoose.Schema(
  {
    conversationType: {
      type: String,
      enum: CONVERSATION_TYPE_ENUM,
      default: 'order',
      index: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
    },
    proposalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Proposal',
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    participants: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 2,
        message: 'A conversation must have exactly 2 participants',
      },
    },
    participantKey: {
      type: String,
      default: '',
      index: true,
    },
    lastMessage: {
      type: String,
      trim: true,
      default: '',
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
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

conversationSchema.index({ participants: 1, lastMessageAt: -1 });
conversationSchema.index(
  { orderId: 1 },
  { unique: true, partialFilterExpression: { orderId: { $type: 'objectId' } } }
);
conversationSchema.index(
  { proposalId: 1 },
  { unique: true, partialFilterExpression: { proposalId: { $type: 'objectId' } } }
);
conversationSchema.index({ participantKey: 1, conversationType: 1 });

export const Conversation = mongoose.model('Conversation', conversationSchema);
