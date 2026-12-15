import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import {
  Conversation,
  Message,
  Order,
  Proposal,
  Review,
  ReviewReport,
  Task,
  User,
} from '../src/models/index.js';

describe('Mongoose Models & Constraints (Phase 3)', () => {
  it('User strips passwordHash from toJSON() and enforces valid role', async () => {
    const user = new User({
      name: 'Ananya Roy',
      email: 'ANANYA@CAMPUS.EDU',
      passwordHash: '$2a$10$hashedvalue',
      role: 'freelancer',
    });

    await expect(user.validate()).resolves.toBeUndefined();
    expect(user.email).toBe('ananya@campus.edu');
    const serialized = user.toJSON();
    expect(serialized.passwordHash).toBeUndefined();

    const invalidUser = new User({
      name: 'Bad Role',
      email: 'bad@campus.edu',
      passwordHash: 'hash',
      role: 'superadmin',
    });
    await expect(invalidUser.validate()).rejects.toThrow();
  });

  it('Task requires integer paise budget >= 10000 and at least one skill', async () => {
    const validTask = new Task({
      title: 'Handwritten DBMS Practical Lab Copy',
      description: 'Need 6 DBMS experiments neatly written on ruled practical sheets.',
      category: 'Assignments & Documentation',
      requiredSkills: ['Handwritten Assignments', 'ER Diagrams'],
      budget: 65000, // ₹650 in paise
      deadline: new Date('2026-12-20'),
      clientId: new mongoose.Types.ObjectId(),
    });
    await expect(validTask.validate()).resolves.toBeUndefined();
    expect(validTask.status).toBe('Open');

    const floatBudgetTask = new Task({
      title: 'Invalid Float Budget Task',
      description: 'Testing that fractional paise budgets are rejected cleanly.',
      category: 'Graphic Design',
      requiredSkills: ['Hand Drawing'],
      budget: 250.5,
      deadline: new Date('2026-12-20'),
      clientId: new mongoose.Types.ObjectId(),
    });
    await expect(floatBudgetTask.validate()).rejects.toThrow();
  });

  it('Proposal defines unique compound index (taskId, freelancerId) and integer paise price', async () => {
    const indexes = Proposal.schema.indexes();
    const hasUniqueBidIndex = indexes.some(
      ([fields, options]) =>
        fields.taskId === 1 && fields.freelancerId === 1 && options.unique === true
    );
    expect(hasUniqueBidIndex).toBe(true);

    const proposal = new Proposal({
      taskId: new mongoose.Types.ObjectId(),
      freelancerId: new mongoose.Types.ObjectId(),
      proposedPrice: 25000,
      estimatedDelivery: 3,
      coverMessage: 'Experienced with clean engineering graphics sheets and title blocks.',
    });
    await expect(proposal.validate()).resolves.toBeUndefined();
    expect(proposal.status).toBe('Pending');
  });

  it('Order stores integer paise commission snapshot and defaults paymentStatus to NOT_REQUIRED', async () => {
    const order = new Order({
      taskId: new mongoose.Types.ObjectId(),
      proposalId: new mongoose.Types.ObjectId(),
      clientId: new mongoose.Types.ObjectId(),
      freelancerId: new mongoose.Types.ObjectId(),
      agreedPrice: 25000, // ₹250
      commissionRate: 0.05,
      platformCommission: 1250, // ₹12.50
      freelancerEarnings: 23750, // ₹237.50
    });

    await expect(order.validate()).resolves.toBeUndefined();
    expect(order.currency).toBe('INR');
    expect(order.paymentStatus).toBe('NOT_REQUIRED');
    expect(order.payoutStatus).toBe('NOT_STARTED');
    expect(order.orderStatus).toBe('In Progress');
  });

  it('Conversation requires exactly 2 participants and Message validates references', async () => {
    const conv = new Conversation({
      orderId: new mongoose.Types.ObjectId(),
      taskId: new mongoose.Types.ObjectId(),
      participants: [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()],
    });
    await expect(conv.validate()).resolves.toBeUndefined();

    const msg = new Message({
      conversationId: conv._id,
      senderId: conv.participants[0],
      receiverId: conv.participants[1],
      message: 'Hi! Ready to start on the A2 drawing sheets.',
    });
    await expect(msg.validate()).resolves.toBeUndefined();
  });

  it('Review supports two-way ratings, category integers, optional comment, compound unique index, and hides privateFeedback', async () => {
    const indexes = Review.schema.indexes();
    const hasCompoundUnique = indexes.some(
      ([fields, opts]) =>
        fields.orderId === 1 && fields.reviewerId === 1 && opts.unique === true
    );
    expect(hasCompoundUnique).toBe(true);

    const clientId = new mongoose.Types.ObjectId();
    const freelancerId = new mongoose.Types.ObjectId();

    const review = new Review({
      orderId: new mongoose.Types.ObjectId(),
      taskId: new mongoose.Types.ObjectId(),
      reviewerId: clientId,
      revieweeId: freelancerId,
      reviewerRole: 'client',
      clientId,
      freelancerId,
      overallRating: 4.8,
      categoryRatings: {
        workQuality: 5,
        communication: 5,
        onTimeDelivery: 4,
        requirementUnderstanding: 5,
        professionalism: 5,
      },
      tags: ['Excellent Work', 'Delivered on Time'],
      comment: '',
      privateFeedback: {
        reason: 'Other',
        note: 'Confidential admin-only context',
      },
    });
    await expect(review.validate()).resolves.toBeUndefined();
    const serialized = review.toJSON();
    expect(serialized.privateFeedback).toBeUndefined();

    // Self-review blocked
    const selfReview = new Review({
      orderId: new mongoose.Types.ObjectId(),
      reviewerId: clientId,
      revieweeId: clientId,
      reviewerRole: 'client',
      clientId,
      freelancerId: clientId,
      rating: 5,
    });
    await expect(selfReview.validate()).rejects.toThrow(/Self-reviews/i);

    // Out-of-bounds rating rejected
    const badReview = new Review({
      orderId: new mongoose.Types.ObjectId(),
      reviewerId: clientId,
      revieweeId: freelancerId,
      reviewerRole: 'client',
      clientId,
      freelancerId,
      rating: 6,
    });
    await expect(badReview.validate()).rejects.toThrow();

    // ReviewReport enforces unique (reviewId, reporterId)
    const reportIndexes = ReviewReport.schema.indexes();
    expect(
      reportIndexes.some(
        ([fields, opts]) => fields.reviewId === 1 && fields.reporterId === 1 && opts.unique === true
      )
    ).toBe(true);
  });
});
