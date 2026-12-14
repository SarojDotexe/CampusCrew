import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { REVIEW_WINDOW_MS } from '../src/config/reviews.js';
import { env } from '../src/config/env.js';
import { Order } from '../src/models/Order.js';
import { Review } from '../src/models/Review.js';
import { ReviewReport } from '../src/models/ReviewReport.js';
import { User } from '../src/models/User.js';
import { isLegacyOrderIdUniqueError } from '../src/utils/reviewMigration.js';

const users = [];
const tasks = [];
const orders = [];
const reviews = [];
const reports = [];

function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: '1d' });
}

function matchesQuery(doc, query = {}) {
  if (!query || typeof query !== 'object') return true;
  for (const [key, val] of Object.entries(query)) {
    if (key === '$or') {
      if (!Array.isArray(val) || !val.some((sub) => matchesQuery(doc, sub))) return false;
      continue;
    }
    if (key === '$and') {
      if (!Array.isArray(val) || !val.every((sub) => matchesQuery(doc, sub))) return false;
      continue;
    }

    const docVal = doc[key];
    if (val && typeof val === 'object' && !(val instanceof mongoose.Types.ObjectId) && !(val instanceof Date)) {
      if ('$in' in val) {
        if (!val.$in.some((x) => String(x) === String(docVal))) return false;
      }
      if ('$ne' in val) {
        if (val.$ne === null ? docVal === null || docVal === undefined : String(docVal) === String(val.$ne)) {
          return false;
        }
      }
      if ('$exists' in val) {
        const exists = docVal !== undefined;
        if (Boolean(val.$exists) !== exists) return false;
      }
      if ('$lte' in val) {
        if (!docVal || new Date(docVal).getTime() > new Date(val.$lte).getTime()) return false;
      }
      if ('$gt' in val) {
        if (!docVal || new Date(docVal).getTime() <= new Date(val.$gt).getTime()) return false;
      }
      if ('$lt' in val) {
        if (!(Number(docVal || 0) < Number(val.$lt))) return false;
      }
    } else if (val === null) {
      if (docVal !== null && docVal !== undefined) return false;
    } else if (String(docVal) !== String(val)) {
      return false;
    }
  }
  return true;
}

function wrapReview(rec) {
  const clone = { ...rec };
  return {
    ...clone,
    async populate(arg) {
      if (arg === 'reviewerId' || arg === 'clientId' || arg === 'freelancerId') {
        const id = clone[arg];
        const u = users.find((x) => String(x._id) === String(id));
        if (u) this[arg] = { ...u };
      } else if (arg && typeof arg === 'object' && arg.path === 'orderId') {
        const o = orders.find((x) => String(x._id) === String(clone.orderId));
        if (o) {
          const t = tasks.find((x) => String(x._id) === String(o.taskId));
          this.orderId = { ...o, taskId: t ? { ...t } : o.taskId };
        }
      }
      return this;
    },
    toObject() {
      return { ...this };
    },
  };
}

function wrapOrder(rec) {
  const clone = { ...rec };
  return {
    ...clone,
    async populate(arg) {
      if (arg === 'taskId') {
        const t = tasks.find((x) => String(x._id) === String(clone.taskId));
        if (t) this.taskId = { ...t };
      } else if (arg === 'clientId' || arg === 'freelancerId') {
        const u = users.find((x) => String(x._id) === String(clone[arg]));
        if (u) this[arg] = { ...u };
      }
      return this;
    },
    toObject() {
      return { ...this };
    },
  };
}

const VALID_CLIENT_CATEGORIES = {
  workQuality: 5,
  communication: 5,
  onTimeDelivery: 4,
  requirementUnderstanding: 5,
  professionalism: 5,
};

const VALID_FREELANCER_CATEGORIES = {
  communication: 5,
  requirementClarity: 4,
  professionalism: 5,
  responsiveness: 4,
  cooperation: 5,
};

describe('Two-Way Double-Blind Review & Rating System', () => {
  let clientOwner;
  let otherUser;
  let freelancer;
  let completedOrder;
  let secondCompletedOrder;
  let expiredOrder;
  let incompleteOrder;

  let clientToken;
  let otherToken;
  let freelancerToken;

  beforeEach(() => {
    vi.restoreAllMocks();
    users.length = 0;
    tasks.length = 0;
    orders.length = 0;
    reviews.length = 0;
    reports.length = 0;

    clientOwner = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Rohan Chatterjee',
      email: 'rohan@campus.edu',
      role: 'client',
      collegeName: 'Techno India University',
      rating: { average: 0, count: 0, distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }, categoryAverages: {} },
      completedJobs: 2,
    };
    otherUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Sneha Mukherjee',
      email: 'sneha@campus.edu',
      role: 'client',
      collegeName: 'Jadavpur University',
      rating: { average: 0, count: 0, distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }, categoryAverages: {} },
      completedJobs: 1,
    };
    freelancer = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Ananya Roy',
      email: 'ananya.private@campus.edu',
      role: 'freelancer',
      collegeName: 'Techno India University',
      programEnrolled: 'B.Tech CSE',
      academicYear: '3rd Year',
      skills: ['React', 'Lab Copies'],
      bio: 'Full-stack student developer and neat lab-copy writer.',
      rating: { average: 0, count: 0, distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }, categoryAverages: {} },
      completedJobs: 2,
      portfolio: [],
    };

    const taskOne = { _id: new mongoose.Types.ObjectId(), title: 'DBMS Lab Copy', category: 'Assignments & Documentation', isPhysicalRequired: true };
    const taskTwo = { _id: new mongoose.Types.ObjectId(), title: 'React Portfolio', category: 'Programming & Development', isPhysicalRequired: false };
    const taskThree = { _id: new mongoose.Types.ObjectId(), title: 'Old CAD Sheets', category: 'Graphic Design', isPhysicalRequired: true };

    const now = Date.now();
    completedOrder = {
      _id: new mongoose.Types.ObjectId(),
      taskId: taskOne._id,
      clientId: clientOwner._id,
      freelancerId: freelancer._id,
      orderStatus: 'Completed',
      isReviewed: false,
      clientReviewed: false,
      freelancerReviewed: false,
      completedAt: new Date(now - 2 * 60 * 60 * 1000),
      reviewWindowExpiresAt: new Date(now + REVIEW_WINDOW_MS),
      reviewsRevealedAt: null,
    };
    secondCompletedOrder = {
      _id: new mongoose.Types.ObjectId(),
      taskId: taskTwo._id,
      clientId: otherUser._id,
      freelancerId: freelancer._id,
      orderStatus: 'Completed',
      isReviewed: false,
      clientReviewed: false,
      freelancerReviewed: false,
      completedAt: new Date(now - 3 * 60 * 60 * 1000),
      reviewWindowExpiresAt: new Date(now + REVIEW_WINDOW_MS),
      reviewsRevealedAt: null,
    };
    expiredOrder = {
      _id: new mongoose.Types.ObjectId(),
      taskId: taskThree._id,
      clientId: clientOwner._id,
      freelancerId: freelancer._id,
      orderStatus: 'Completed',
      isReviewed: false,
      clientReviewed: false,
      freelancerReviewed: false,
      completedAt: new Date(now - 9 * 24 * 60 * 60 * 1000),
      reviewWindowExpiresAt: new Date(now - 2 * 24 * 60 * 60 * 1000),
      reviewsRevealedAt: null,
    };
    incompleteOrder = {
      _id: new mongoose.Types.ObjectId(),
      taskId: taskTwo._id,
      clientId: clientOwner._id,
      freelancerId: freelancer._id,
      orderStatus: 'In Progress',
      isReviewed: false,
      clientReviewed: false,
      freelancerReviewed: false,
    };

    users.push(clientOwner, otherUser, freelancer);
    tasks.push(taskOne, taskTwo, taskThree);
    orders.push(completedOrder, secondCompletedOrder, expiredOrder, incompleteOrder);

    clientToken = signToken(clientOwner);
    otherToken = signToken(otherUser);
    freelancerToken = signToken(freelancer);

    vi.spyOn(User, 'findById').mockImplementation((id) => {
      const found = users.find((u) => String(u._id) === String(id)) || null;
      return {
        then: (resolve, reject) => Promise.resolve(found).then(resolve, reject),
      };
    });

    vi.spyOn(User, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = users.findIndex((u) => String(u._id) === String(id));
      if (idx === -1) return null;
      if (update.$set) Object.assign(users[idx], update.$set);
      if (update.$inc?.completedJobs) users[idx].completedJobs += update.$inc.completedJobs;
      return users[idx];
    });

    vi.spyOn(User, 'find').mockImplementation((query) => {
      const matched = users.filter((u) => !query.role || u.role === query.role);
      const chain = {
        sort: () => chain,
        limit: () => chain,
        then: (resolve, reject) => Promise.resolve(matched).then(resolve, reject),
      };
      return chain;
    });

    vi.spyOn(Order, 'findById').mockImplementation(async (id) => {
      return orders.find((o) => String(o._id) === String(id)) || null;
    });

    vi.spyOn(Order, 'find').mockImplementation((query) => {
      const matched = orders.filter((o) => matchesQuery(o, query));
      const chain = {
        _pops: [],
        populate(arg) {
          chain._pops.push(arg);
          return chain;
        },
        sort: () => chain,
        async exec() {
          const wrapped = matched.map(wrapOrder);
          for (const w of wrapped) {
            for (const p of chain._pops) {
              await w.populate(p);
            }
          }
          return wrapped;
        },
        then: (resolve, reject) => chain.exec().then(resolve, reject),
      };
      return chain;
    });

    vi.spyOn(Order, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      const idx = orders.findIndex((o) => matchesQuery(o, filter));
      if (idx === -1) return null;
      Object.assign(orders[idx], update.$set || {});
      return orders[idx];
    });

    vi.spyOn(Order, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = orders.findIndex((o) => String(o._id) === String(id));
      if (idx === -1) return null;
      Object.assign(orders[idx], update.$set || {});
      return orders[idx];
    });

    vi.spyOn(Review, 'create').mockImplementation(async (data) => {
      const exists = reviews.some(
        (r) => String(r.orderId) === String(data.orderId) && String(r.reviewerId) === String(data.reviewerId)
      );
      if (exists) {
        const err = new Error('Duplicate key');
        err.code = 11000;
        throw err;
      }
      const created = {
        _id: new mongoose.Types.ObjectId(),
        tags: [],
        comment: '',
        editCount: 0,
        reportCount: 0,
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      reviews.push(created);
      return wrapReview(created);
    });

    vi.spyOn(Review, 'findById').mockImplementation(async (id) => {
      return reviews.find((r) => String(r._id) === String(id)) || null;
    });

    vi.spyOn(Review, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      const idx = reviews.findIndex((r) => matchesQuery(r, filter));
      if (idx === -1) return null;
      Object.assign(reviews[idx], update.$set || {});
      return wrapReview(reviews[idx]);
    });

    vi.spyOn(Review, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = reviews.findIndex((r) => String(r._id) === String(id));
      if (idx === -1) return null;
      if (update.$inc?.reportCount) reviews[idx].reportCount += update.$inc.reportCount;
      if (update.$set) Object.assign(reviews[idx], update.$set);
      return reviews[idx];
    });

    vi.spyOn(Review, 'updateMany').mockImplementation(async (filter, update) => {
      let modifiedCount = 0;
      for (const r of reviews) {
        if (matchesQuery(r, filter)) {
          Object.assign(r, update.$set || {});
          modifiedCount += 1;
        }
      }
      return { modifiedCount };
    });

    vi.spyOn(Review, 'find').mockImplementation((query) => {
      const matched = reviews.filter((r) => matchesQuery(r, query));
      const chain = {
        _pops: [],
        populate(arg) {
          chain._pops.push(arg);
          return chain;
        },
        sort: () => chain,
        async exec() {
          const wrapped = matched.map(wrapReview);
          for (const w of wrapped) {
            for (const p of chain._pops) {
              await w.populate(p);
            }
          }
          return wrapped;
        },
        then: (resolve, reject) => chain.exec().then(resolve, reject),
      };
      return chain;
    });

    vi.spyOn(ReviewReport, 'create').mockImplementation(async (data) => {
      const dup = reports.some(
        (rep) => String(rep.reviewId) === String(data.reviewId) && String(rep.reporterId) === String(data.reporterId)
      );
      if (dup) {
        const err = new Error('Already reported');
        err.code = 11000;
        throw err;
      }
      const created = { _id: new mongoose.Types.ObjectId(), status: 'open', ...data, createdAt: new Date() };
      reports.push(created);
      return created;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates completion status, participant auth, category ranges, max 4 tags, and rolls back Order lock on failure', async () => {
    const incompleteRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        orderId: String(incompleteOrder._id),
        categoryRatings: VALID_CLIENT_CATEGORIES,
      });
    expect(incompleteRes.status).toBe(400);
    expect(incompleteRes.body.code).toBe('ORDER_NOT_COMPLETED');

    const outsiderRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({
        orderId: String(completedOrder._id),
        categoryRatings: VALID_CLIENT_CATEGORIES,
      });
    expect(outsiderRes.status).toBe(403);

    // Cross-role category (missing onTimeDelivery/workQuality) rejected
    const wrongCategoriesRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        orderId: String(completedOrder._id),
        categoryRatings: VALID_FREELANCER_CATEGORIES,
      });
    expect(wrongCategoriesRes.status).toBe(400);

    // More than 4 tags rejected
    const tooManyTagsRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        orderId: String(completedOrder._id),
        categoryRatings: VALID_CLIENT_CATEGORIES,
        tags: ['Excellent Work', 'Delivered on Time', 'Great Communication', 'Followed Instructions', 'Highly Recommended'],
      });
    expect(tooManyTagsRes.status).toBe(400);

    // Invalid tag for client rejected
    const invalidTagRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        orderId: String(completedOrder._id),
        categoryRatings: VALID_CLIENT_CATEGORIES,
        tags: ['No Scope Creep'],
      });
    expect(invalidTagRes.status).toBe(400);

    // Simulate Review.create crash -> Order lock MUST roll back so clientReviewed returns to false
    Review.create.mockRejectedValueOnce(new Error('Simulated DB write error'));
    const failRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        orderId: String(completedOrder._id),
        categoryRatings: VALID_CLIENT_CATEGORIES,
      });
    expect(failRes.status).toBe(500);
    expect(completedOrder.clientReviewed).toBe(false);
    expect(completedOrder.isReviewed).toBe(false);
  });

  it('implements double-blind hold until both submit, allows pre-publish edit, computes overallRating & hides privateFeedback', async () => {
    // 1. Client submits review without comment (optional) + private feedback
    //    Categories [5,5,4,5,5] => overallRating = 4.8 (client-spoofed overallRating/rating ignored)
    const clientRevRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        orderId: String(completedOrder._id),
        categoryRatings: VALID_CLIENT_CATEGORIES,
        overallRating: 1,
        tags: ['Excellent Work', 'Smooth Physical Handover'],
        comment: '',
        privateFeedback: { reason: 'Other', note: 'Super helpful offline pickup' },
      });

    expect(clientRevRes.status).toBe(201);
    expect(clientRevRes.body.publishedImmediately).toBe(false);
    expect(clientRevRes.body.review.visibilityStatus).toBe('pending_counterpart');
    expect(clientRevRes.body.review.overallRating).toBe(4.8);
    expect(clientRevRes.body.review.privateFeedback).toBeUndefined();

    // Freelancer's public profile STILL shows 0 reviews & 0 rating while pending_counterpart
    const preRevealFreelancer = await request(app).get(`/api/freelancers/${freelancer._id}`);
    expect(preRevealFreelancer.status).toBe(200);
    expect(preRevealFreelancer.body.freelancer.ratingAvg).toBe(0);
    expect(preRevealFreelancer.body.reviews).toHaveLength(0);

    // Freelancer checks order review status -> knows counterpart submitted, CANNOT read score/comment!
    const fStatusRes = await request(app)
      .get(`/api/reviews/order/${completedOrder._id}`)
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(fStatusRes.status).toBe(200);
    expect(fStatusRes.body.summary.counterpartReviewed).toBe(true);
    expect(fStatusRes.body.summary.receivedReview).toBeNull();
    expect(fStatusRes.body.summary.canReview).toBe(true);

    // Pending reviews endpoint lists order for freelancer with counterpartReviewed=true
    const pendingRes = await request(app)
      .get('/api/reviews/pending')
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(pendingRes.status).toBe(200);
    expect(pendingRes.body.pendingReviews.some((p) => p.orderId === String(completedOrder._id) && p.counterpartReviewed)).toBe(true);

    // Client edits their pending review once while still unpublished
    const editRes = await request(app)
      .patch(`/api/reviews/${clientRevRes.body.review.id}`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        categoryRatings: { ...VALID_CLIENT_CATEGORIES, onTimeDelivery: 5 },
        comment: 'Neatest handwritten sheets and polite pickup coordination.',
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.review.overallRating).toBe(5);
    expect(editRes.body.review.editCount).toBe(1);

    // Duplicate review by client blocked with 409
    const dupRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        orderId: String(completedOrder._id),
        categoryRatings: VALID_CLIENT_CATEGORIES,
      });
    expect(dupRes.status).toBe(409);

    // 2. Freelancer submits review for Client [5,4,5,4,5] => 4.6 -> BOTH reveal immediately!
    const freelancerRevRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        orderId: String(completedOrder._id),
        categoryRatings: VALID_FREELANCER_CATEGORIES,
        tags: ['Clear Requirements', 'Punctual Pickup / Handover'],
        comment: 'Clear instructions and smooth handover.',
      });

    expect(freelancerRevRes.status).toBe(201);
    expect(freelancerRevRes.body.publishedImmediately).toBe(true);
    expect(freelancerRevRes.body.review.visibilityStatus).toBe('published');
    expect(freelancerRevRes.body.review.overallRating).toBe(4.6);

    // Post-reveal edit must be blocked
    const postPublishEdit = await request(app)
      .patch(`/api/reviews/${freelancerRevRes.body.review.id}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ comment: 'Trying to edit after seeing counterpart review.' });
    expect(postPublishEdit.status).toBe(400);

    // Public profiles now expose BOTH client & freelancer ratings, distribution & category averages without emails
    const pubFreelancer = await request(app).get(`/api/freelancers/${freelancer._id}`);
    expect(pubFreelancer.status).toBe(200);
    expect(pubFreelancer.body.freelancer.email).toBeUndefined();
    expect(pubFreelancer.body.freelancer.ratingAvg).toBe(5);
    expect(pubFreelancer.body.freelancer.ratingCount).toBe(1);
    expect(pubFreelancer.body.ratingStats.distribution['5']).toBe(1);
    expect(pubFreelancer.body.reviews).toHaveLength(1);
    expect(pubFreelancer.body.reviews[0].privateFeedback).toBeUndefined();

    const pubClient = await request(app).get(`/api/freelancers/users/${clientOwner._id}`);
    expect(pubClient.status).toBe(200);
    expect(pubClient.body.user.email).toBeUndefined();
    expect(pubClient.body.user.ratingAvg).toBe(4.6);
    expect(pubClient.body.user.ratingCount).toBe(1);
    expect(pubClient.body.ratingStats.categoryAverages.requirementClarity).toBe(4);
    expect(pubClient.body.reviews).toHaveLength(1);

    // 3. Client can report an inappropriate published review once (duplicates blocked)
    const reportRes = await request(app)
      .post(`/api/reviews/${freelancerRevRes.body.review.id}/report`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ reason: 'false_or_spam', details: 'Testing moderation report.' });
    expect(reportRes.status).toBe(201);

    const dupReportRes = await request(app)
      .post(`/api/reviews/${freelancerRevRes.body.review.id}/report`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ reason: 'false_or_spam' });
    expect(dupReportRes.status).toBe(409);
  });

  it('auto-publishes pending single-side review after 7 days and permanently closes counterpart submission window', async () => {
    // Seed a pending review created during the open window for an order whose 7-day window has now expired
    expiredOrder.clientReviewed = true;
    expiredOrder.isReviewed = true;
    reviews.push({
      _id: new mongoose.Types.ObjectId(),
      orderId: expiredOrder._id,
      taskId: expiredOrder.taskId,
      reviewerId: clientOwner._id,
      revieweeId: freelancer._id,
      reviewerRole: 'client',
      clientId: clientOwner._id,
      freelancerId: freelancer._id,
      rating: 4.2,
      overallRating: 4.2,
      categoryRatings: { workQuality: 4, communication: 4, onTimeDelivery: 4, requirementUnderstanding: 5, professionalism: 4 },
      tags: ['Great Communication'],
      comment: 'Solid delivery.',
      visibilityStatus: 'pending_counterpart',
      revealReason: null,
      submittedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      publishedAt: null,
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    });

    // Fetching public user reviews lazily reveals the expired pending review!
    const res = await request(app).get(`/api/reviews/user/${freelancer._id}`);
    expect(res.status).toBe(200);
    expect(res.body.reviews).toHaveLength(1);
    expect(res.body.reviews[0].visibilityStatus).toBe('published');
    expect(res.body.reviews[0].revealReason).toBe('window_expired');
    expect(res.body.stats.average).toBe(4.2);

    // Counterpart (freelancer) cannot submit after the 7-day window has closed
    const lateSubmit = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        orderId: String(expiredOrder._id),
        categoryRatings: VALID_FREELANCER_CATEGORIES,
      });
    expect(lateSubmit.status).toBe(400);
    expect(lateSubmit.body.code).toBe('REVIEW_WINDOW_EXPIRED');
  });

  it('handles legacy hydrated orders (clientReviewed: false with isReviewed: true) so freelancer can still review client', async () => {
    // Simulate a pre-migration Order hydrated by Mongoose where schema default sets clientReviewed=false
    // even though isReviewed=true on the stored document.
    completedOrder.isReviewed = true;
    completedOrder.clientReviewed = false;
    reviews.push({
      _id: new mongoose.Types.ObjectId(),
      orderId: completedOrder._id,
      taskId: completedOrder.taskId,
      clientId: clientOwner._id,
      freelancerId: freelancer._id,
      rating: 5,
      comment: 'Legacy review before two-way schema migration.',
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    });

    const freelancerStatusRes = await request(app)
      .get(`/api/reviews/order/${completedOrder._id}`)
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(freelancerStatusRes.status).toBe(200);
    expect(freelancerStatusRes.body.summary.canReview).toBe(true);
    expect(freelancerStatusRes.body.summary.counterpartReviewed).toBe(true);
    expect(freelancerStatusRes.body.summary.receivedReview?.rating).toBe(5);

    const clientStatusRes = await request(app)
      .get(`/api/reviews/order/${completedOrder._id}`)
      .set('Authorization', `Bearer ${clientToken}`);
    expect(clientStatusRes.status).toBe(200);
    expect(clientStatusRes.body.summary.canReview).toBe(false);
    expect(clientStatusRes.body.summary.hasReviewed).toBe(true);

    const freelancerSubmit = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        orderId: String(completedOrder._id),
        categoryRatings: VALID_FREELANCER_CATEGORIES,
        tags: ['Clear Requirements'],
        comment: 'Submitting freelancer review on legacy completed order.',
      });
    expect(freelancerSubmit.status).toBe(201);
    expect(freelancerSubmit.body.publishedImmediately).toBe(true);
    expect(freelancerSubmit.body.review.visibilityStatus).toBe('published');
    expect(completedOrder.freelancerReviewed).toBe(true);
  });

  it('distinguishes legacy orderId_1 unique index conflicts from genuine duplicate reviews and rolls back Order lock', async () => {
    expect(isLegacyOrderIdUniqueError({ code: 11000, keyPattern: { orderId: 1 } })).toBe(true);
    expect(isLegacyOrderIdUniqueError({ code: 11000, keyPattern: { orderId: 1, reviewerId: 1 } })).toBe(false);
    expect(
      isLegacyOrderIdUniqueError({
        code: 11000,
        message: 'E11000 duplicate key error collection: test.reviews index: orderId_1 dup key: { orderId: ObjectId(...) }',
      })
    ).toBe(true);
    expect(
      isLegacyOrderIdUniqueError({
        code: 11000,
        message: 'E11000 duplicate key error collection: test.reviews index: orderId_1_reviewerId_1 dup key',
      })
    ).toBe(false);

    Review.create.mockImplementationOnce(async () => {
      const err = new Error('E11000 duplicate key error index: orderId_1 dup key');
      err.code = 11000;
      err.keyPattern = { orderId: 1 };
      throw err;
    });

    const conflictRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        orderId: String(completedOrder._id),
        categoryRatings: VALID_FREELANCER_CATEGORIES,
      });

    expect(conflictRes.status).toBe(503);
    expect(conflictRes.body.code).toBe('REVIEW_INDEX_UPGRADED');
    expect(completedOrder.freelancerReviewed).toBe(false);
  });
});
