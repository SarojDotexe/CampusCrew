import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { Order } from '../src/models/Order.js';
import { Review } from '../src/models/Review.js';
import { User } from '../src/models/User.js';

const users = [];
const tasks = [];
const orders = [];
const reviews = [];

function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: '1d' });
}

function wrapReview(rec) {
  return {
    ...rec,
    async populate(arg) {
      if (arg === 'clientId') {
        const u = users.find((x) => String(x._id) === String(rec.clientId));
        if (u) this.clientId = { ...u };
      } else if (arg && typeof arg === 'object' && arg.path === 'orderId') {
        const o = orders.find((x) => String(x._id) === String(rec.orderId));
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

describe('Reviews, Ratings & Public Freelancer Profiles (Phase 10)', () => {
  let clientOwner;
  let otherClient;
  let freelancer;
  let completedOrder;
  let secondCompletedOrder;
  let incompleteOrder;

  let clientToken;
  let otherClientToken;
  let freelancerToken;

  beforeEach(() => {
    users.length = 0;
    tasks.length = 0;
    orders.length = 0;
    reviews.length = 0;

    clientOwner = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Rohan Chatterjee',
      email: 'rohan@campus.edu',
      role: 'client',
      collegeName: 'Techno India University',
    };
    otherClient = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Sneha Mukherjee',
      email: 'sneha@campus.edu',
      role: 'client',
      collegeName: 'Jadavpur University',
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
      rating: { average: 0, count: 0 },
      completedJobs: 2,
      portfolio: [],
    };

    const taskOne = { _id: new mongoose.Types.ObjectId(), title: 'DBMS Lab Copy' };
    const taskTwo = { _id: new mongoose.Types.ObjectId(), title: 'React Portfolio' };

    completedOrder = {
      _id: new mongoose.Types.ObjectId(),
      taskId: taskOne._id,
      clientId: clientOwner._id,
      freelancerId: freelancer._id,
      orderStatus: 'Completed',
      isReviewed: false,
    };
    secondCompletedOrder = {
      _id: new mongoose.Types.ObjectId(),
      taskId: taskTwo._id,
      clientId: otherClient._id,
      freelancerId: freelancer._id,
      orderStatus: 'Completed',
      isReviewed: false,
    };
    incompleteOrder = {
      _id: new mongoose.Types.ObjectId(),
      taskId: taskTwo._id,
      clientId: clientOwner._id,
      freelancerId: freelancer._id,
      orderStatus: 'In Progress',
      isReviewed: false,
    };

    users.push(clientOwner, otherClient, freelancer);
    tasks.push(taskOne, taskTwo);
    orders.push(completedOrder, secondCompletedOrder, incompleteOrder);

    clientToken = signToken(clientOwner);
    otherClientToken = signToken(otherClient);
    freelancerToken = signToken(freelancer);

    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      return users.find((u) => String(u._id) === String(id)) || null;
    });

    vi.spyOn(User, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = users.findIndex((u) => String(u._id) === String(id));
      if (idx === -1) return null;
      Object.assign(users[idx], update.$set || {});
      return users[idx];
    });

    vi.spyOn(User, 'find').mockImplementation((query) => {
      const matched = users.filter((u) => !query.role || u.role === query.role);
      const chain = {
        sort() {
          return chain;
        },
        limit() {
          return chain;
        },
        async exec() {
          return matched;
        },
        then: (resolve, reject) => chain.exec().then(resolve, reject),
      };
      return chain;
    });

    vi.spyOn(Order, 'findById').mockImplementation(async (id) => {
      return orders.find((o) => String(o._id) === String(id)) || null;
    });

    vi.spyOn(Order, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      const idx = orders.findIndex(
        (o) =>
          String(o._id) === String(filter._id) &&
          o.orderStatus === filter.orderStatus &&
          o.isReviewed === filter.isReviewed
      );
      if (idx === -1) return null;
      Object.assign(orders[idx], update.$set || {});
      return orders[idx];
    });

    vi.spyOn(Review, 'create').mockImplementation(async (data) => {
      const created = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      reviews.push(created);
      return wrapReview(created);
    });

    vi.spyOn(Review, 'find').mockImplementation((query) => {
      const matched = reviews.filter(
        (r) => String(r.freelancerId) === String(query.freelancerId)
      );
      const chain = {
        _pops: [],
        populate(arg) {
          chain._pops.push(arg);
          return chain;
        },
        sort() {
          return chain;
        },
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
  });

  it('blocks reviewing incomplete orders, wrong users, and out-of-range ratings', async () => {
    const incompleteRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        orderId: String(incompleteOrder._id),
        rating: 5,
        comment: 'Trying to review an order that is still in progress.',
      });
    expect(incompleteRes.status).toBe(400);
    expect(incompleteRes.body.code).toBe('ORDER_NOT_COMPLETED');

    const wrongClientRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${otherClientToken}`)
      .send({
        orderId: String(completedOrder._id),
        rating: 5,
        comment: 'Trying to review another client order.',
      });
    expect(wrongClientRes.status).toBe(403);

    const freelancerRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        orderId: String(completedOrder._id),
        rating: 5,
        comment: 'Freelancer cannot review their own order.',
      });
    expect(freelancerRes.status).toBe(403);

    const badRatingRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        orderId: String(completedOrder._id),
        rating: 6,
        comment: 'Rating out of bounds validation test.',
      });
    expect(badRatingRes.status).toBe(400);
  });

  it('submits review, blocks duplicates, recalculates rating average, and serves public profile without email', async () => {
    const rev1 = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        orderId: String(completedOrder._id),
        rating: 5,
        comment: 'Super neat handwriting and clean pencil ER diagrams!',
      });

    expect(rev1.status).toBe(201);
    expect(rev1.body.freelancerRating).toEqual({ average: 5, count: 1 });
    expect(rev1.body.review.taskTitle).toBe('DBMS Lab Copy');

    // Duplicate review on same order rejected
    const dupRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        orderId: String(completedOrder._id),
        rating: 1,
        comment: 'Duplicate review attempt must be rejected.',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_REVIEW');

    // Second client submits 4-star review -> average becomes 4.5 (count: 2)
    const rev2 = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${otherClientToken}`)
      .send({
        orderId: String(secondCompletedOrder._id),
        rating: 4,
        comment: 'Great React portfolio layout and fast delivery.',
      });
    expect(rev2.status).toBe(201);
    expect(rev2.body.freelancerRating).toEqual({ average: 4.5, count: 2 });

    // Public freelancer profile exposes rating + reviews, omits private email
    const profileRes = await request(app).get(`/api/freelancers/${freelancer._id}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.freelancer.email).toBeUndefined();
    expect(profileRes.body.freelancer.ratingAvg).toBe(4.5);
    expect(profileRes.body.freelancer.ratingCount).toBe(2);
    expect(profileRes.body.reviews).toHaveLength(2);
  });
});
