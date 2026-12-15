import http from 'node:http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { io as ioc } from 'socket.io-client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import {
  AdminAuditLog,
  Order,
  Proposal,
  Review,
  Task,
  User,
} from '../src/models/index.js';
import { initSocketServer } from '../src/socket/index.js';

function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      ver: Number(user.tokenVersion ?? 0),
    },
    env.jwtSecret,
    { expiresIn: '1h' }
  );
}

function makeDoc(record, onSave) {
  const doc = {
    ...record,
    toObject() {
      return { ...this };
    },
    populate() {
      return Promise.resolve(this);
    },
    async save() {
      this.updatedAt = new Date();
      if (onSave) onSave(this);
      return this;
    },
  };
  return doc;
}

function makeQueryChain(rows, { single = false, onSave } = {}) {
  let result = single ? (rows[0] ? makeDoc(rows[0], onSave) : null) : rows.map((r) => makeDoc(r, onSave));
  const chain = {
    select() {
      return chain;
    },
    populate() {
      return chain;
    },
    sort() {
      return chain;
    },
    skip(n) {
      if (!single && Array.isArray(result)) result = result.slice(n);
      return chain;
    },
    limit(n) {
      if (!single && Array.isArray(result)) result = result.slice(0, n);
      return chain;
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
  return chain;
}

describe('Stage 3 User, Task & Review Moderation + Public Enforcement', () => {
  const store = {
    users: [],
    tasks: [],
    proposals: [],
    orders: [],
    reviews: [],
    auditLogs: [],
  };

  let adminUser;
  let otherAdminUser;
  let clientUser;
  let freelancerUser;
  let adminToken;
  let clientToken;
  let freelancerToken;

  beforeEach(() => {
    Object.values(store).forEach((arr) => {
      arr.length = 0;
    });

    const now = Date.now();
    adminUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Primary Admin',
      email: 'admin1@campuscrew.dev',
      role: 'admin',
      accountStatus: 'active',
      tokenVersion: 0,
      createdAt: new Date(now - 60000),
    };
    otherAdminUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Secondary Admin',
      email: 'admin2@campuscrew.dev',
      role: 'admin',
      accountStatus: 'active',
      tokenVersion: 0,
      createdAt: new Date(now - 55000),
    };
    clientUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Rohan Client',
      email: 'rohan@campus.edu',
      role: 'client',
      accountStatus: 'active',
      tokenVersion: 0,
      rating: { average: 0, count: 0, distribution: {}, categoryAverages: {} },
      createdAt: new Date(now - 40000),
    };
    freelancerUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Ananya Freelancer',
      email: 'ananya@campus.edu',
      role: 'freelancer',
      accountStatus: 'active',
      tokenVersion: 0,
      rating: { average: 5, count: 1, distribution: { 5: 1, 4: 0, 3: 0, 2: 0, 1: 0 }, categoryAverages: {} },
      createdAt: new Date(now - 30000),
    };
    store.users.push(adminUser, otherAdminUser, clientUser, freelancerUser);

    const openTask = {
      _id: new mongoose.Types.ObjectId(),
      clientId: clientUser._id,
      title: 'Valid Task Visible to All',
      description: 'Public task available for student freelancers.',
      category: 'Programming & Development',
      requiredSkills: ['React'],
      budget: 100000,
      deadline: new Date(now + 86400000 * 5),
      status: 'Open',
      moderationStatus: 'visible',
      isPhysicalRequired: false,
      proposalCount: 0,
      createdAt: new Date(now - 20000),
    };
    store.tasks.push(openTask);

    const order = {
      _id: new mongoose.Types.ObjectId(),
      taskId: openTask._id,
      clientId: clientUser._id,
      freelancerId: freelancerUser._id,
      orderStatus: 'Completed',
      completedAt: new Date(now - 10000),
      reviewWindowExpiresAt: new Date(now + 86400000),
    };
    store.orders.push(order);

    const publishedReview = {
      _id: new mongoose.Types.ObjectId(),
      orderId: order._id,
      reviewerId: clientUser._id,
      revieweeId: freelancerUser._id,
      reviewerRole: 'client',
      clientId: clientUser._id,
      freelancerId: freelancerUser._id,
      rating: 5,
      overallRating: 5,
      categoryRatings: {
        workQuality: 5,
        communication: 5,
        onTimeDelivery: 5,
        requirementUnderstanding: 5,
        professionalism: 5,
      },
      comment: 'Abusive spam comment hidden later.',
      visibilityStatus: 'published',
      publishedAt: new Date(now - 5000),
      revealReason: 'both_submitted',
      createdAt: new Date(now - 5000),
    };
    const pendingReview = {
      _id: new mongoose.Types.ObjectId(),
      orderId: new mongoose.Types.ObjectId(),
      reviewerId: freelancerUser._id,
      revieweeId: clientUser._id,
      reviewerRole: 'freelancer',
      clientId: clientUser._id,
      freelancerId: freelancerUser._id,
      rating: 4,
      overallRating: 4,
      comment: 'Pre-reveal review inside blind window.',
      visibilityStatus: 'pending_counterpart',
      publishedAt: null,
      revealReason: null,
      createdAt: new Date(now - 3000),
    };
    store.reviews.push(publishedReview, pendingReview);

    adminToken = signToken(adminUser);
    clientToken = signToken(clientUser);
    freelancerToken = signToken(freelancerUser);

    const persistUser = (saved) => {
      const idx = store.users.findIndex((u) => String(u._id) === String(saved._id));
      if (idx !== -1) store.users[idx] = { ...store.users[idx], ...saved };
    };
    const persistTask = (saved) => {
      const idx = store.tasks.findIndex((t) => String(t._id) === String(saved._id));
      if (idx !== -1) store.tasks[idx] = { ...store.tasks[idx], ...saved };
    };
    const persistReview = (saved) => {
      const idx = store.reviews.findIndex((r) => String(r._id) === String(saved._id));
      if (idx !== -1) store.reviews[idx] = { ...store.reviews[idx], ...saved };
    };

    vi.spyOn(User, 'findById').mockImplementation((id) => {
      const found = store.users.find((u) => String(u._id) === String(id));
      return makeQueryChain(found ? [found] : [], { single: true, onSave: persistUser });
    });
    vi.spyOn(User, 'find').mockImplementation((query = {}) => {
      let rows = [...store.users];
      if (query.role) rows = rows.filter((u) => u.role === query.role);
      if (query.accountStatus?.$nin) {
        rows = rows.filter((u) => !query.accountStatus.$nin.includes(u.accountStatus || 'active'));
      }
      return makeQueryChain(rows, { onSave: persistUser });
    });
    vi.spyOn(User, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = store.users.findIndex((u) => String(u._id) === String(id));
      if (idx === -1) return null;
      Object.assign(store.users[idx], update.$set || {});
      return makeDoc(store.users[idx], persistUser);
    });

    vi.spyOn(Task, 'findById').mockImplementation((id) => {
      const found = store.tasks.find((t) => String(t._id) === String(id));
      return makeQueryChain(found ? [found] : [], { single: true, onSave: persistTask });
    });
    vi.spyOn(Task, 'find').mockImplementation((query = {}) => {
      let rows = [...store.tasks];
      if (query.moderationStatus?.$nin) {
        rows = rows.filter(
          (t) => !query.moderationStatus.$nin.includes(t.moderationStatus || 'visible')
        );
      }
      if (query.status) rows = rows.filter((t) => t.status === query.status);
      return makeQueryChain(rows, { onSave: persistTask });
    });
    vi.spyOn(Task, 'countDocuments').mockImplementation(async (query = {}) => {
      let rows = [...store.tasks];
      if (query.moderationStatus?.$nin) {
        rows = rows.filter(
          (t) => !query.moderationStatus.$nin.includes(t.moderationStatus || 'visible')
        );
      }
      return rows.length;
    });

    vi.spyOn(Proposal, 'findOne').mockResolvedValue(null);
    vi.spyOn(Order, 'find').mockImplementation(() => makeQueryChain([]));

    vi.spyOn(Review, 'findById').mockImplementation((id) => {
      const found = store.reviews.find((r) => String(r._id) === String(id));
      return makeQueryChain(found ? [found] : [], { single: true, onSave: persistReview });
    });
    vi.spyOn(Review, 'find').mockImplementation((query = {}) => {
      let rows = [...store.reviews];
      if (query.$and) {
        rows = rows.filter((r) => {
          const matchesTarget =
            String(r.revieweeId) === String(query.$and[0]?.$or?.[0]?.revieweeId);
          const isPublished = !r.visibilityStatus || r.visibilityStatus === 'published';
          return matchesTarget && isPublished;
        });
      }
      return makeQueryChain(rows, { onSave: persistReview });
    });

    vi.spyOn(AdminAuditLog, 'create').mockImplementation(async (payload) => {
      const data = Array.isArray(payload) ? payload[0] : payload;
      const created = { _id: new mongoose.Types.ObjectId(), ...data, createdAt: new Date() };
      store.auditLogs.push(created);
      return created;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('suspends, bans, reactivates, and revokes sessions with audit logs and live Socket.IO disconnect', async () => {
    const server = http.createServer(app);
    const io = initSocketServer(server);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      // Connect freelancer socket first
      const socket = ioc(baseUrl, { auth: { token: freelancerToken }, reconnection: false });
      await new Promise((resolve, reject) => {
        socket.on('connect', resolve);
        socket.on('connect_error', reject);
      });
      const disconnected = new Promise((resolve) => {
        socket.on('disconnect', (reason) => resolve(reason));
      });

      // Suspend freelancer for 7 days
      const suspendRes = await request(app)
        .patch(`/api/admin/users/${freelancerUser._id}/suspend`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Multiple spam reports received.', durationDays: 7 });

      expect(suspendRes.status).toBe(200);
      expect(suspendRes.body.user.accountStatus).toBe('suspended');
      expect(suspendRes.body.user.tokenVersion).toBe(1);
      expect(suspendRes.body.user.suspendedUntil).toBeTruthy();
      expect(await disconnected).toBeTruthy();
      socket.close();

      // Suspended freelancer's existing API calls immediately fail
      const blockedMe = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${freelancerToken}`);
      expect(blockedMe.status).toBe(403);
      expect(blockedMe.body.code).toBe('ACCOUNT_SUSPENDED');

      // Featured freelancers excludes suspended user
      const featured = await request(app).get('/api/freelancers');
      expect(featured.status).toBe(200);
      expect(featured.body.freelancers).toHaveLength(0);

      // Reactivate freelancer
      const reactivateRes = await request(app)
        .patch(`/api/admin/users/${freelancerUser._id}/reactivate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Appeal approved after review.' });
      expect(reactivateRes.status).toBe(200);
      expect(reactivateRes.body.user.accountStatus).toBe('active');
      expect(reactivateRes.body.user.suspendedUntil).toBeNull();

      // Revoke sessions on active client without banning/suspending
      const revokeRes = await request(app)
        .post(`/api/admin/users/${clientUser._id}/revoke-sessions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Suspicious login location detected.' });
      expect(revokeRes.status).toBe(200);
      expect(revokeRes.body.user.accountStatus).toBe('active');
      expect(revokeRes.body.user.tokenVersion).toBe(1);

      const oldClientCall = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${clientToken}`);
      expect(oldClientCall.status).toBe(401);
      expect(oldClientCall.body.code).toBe('SESSION_REVOKED');

      // Ban freelancer and ensure public profile disappears
      const banRes = await request(app)
        .patch(`/api/admin/users/${freelancerUser._id}/ban`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Confirmed fraud pattern.' });
      expect(banRes.status).toBe(200);
      expect(banRes.body.user.accountStatus).toBe('banned');

      const pubProfile = await request(app).get(`/api/freelancers/${freelancerUser._id}`);
      expect(pubProfile.status).toBe(404);
      const adminProfileProbe = await request(app).get(`/api/freelancers/users/${adminUser._id}`);
      expect(adminProfileProbe.status).toBe(404);

      // Self-moderation and moderating other admins are blocked
      const selfSuspend = await request(app)
        .patch(`/api/admin/users/${adminUser._id}/suspend`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Self moderation attempt' });
      expect(selfSuspend.status).toBe(400);

      const modOtherAdmin = await request(app)
        .patch(`/api/admin/users/${otherAdminUser._id}/ban`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Trying to ban peer admin' });
      expect(modOtherAdmin.status).toBe(403);

      expect(store.auditLogs.map((l) => l.action)).toEqual([
        'user_suspended',
        'user_reactivated',
        'user_sessions_revoked',
        'user_banned',
      ]);
    } finally {
      await new Promise((resolve) => io.close(resolve));
    }
  });

  it('moderates tasks (hide/restore/remove) and blocks public browsing, edits, and proposals on moderated tasks', async () => {
    const taskId = store.tasks[0]._id;

    // Non-admin blocked
    const forbidden = await request(app)
      .patch(`/api/admin/tasks/${taskId}/moderate`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ moderationStatus: 'hidden', reason: 'Attempt bypass' });
    expect(forbidden.status).toBe(403);

    // Hide task
    const hideRes = await request(app)
      .patch(`/api/admin/tasks/${taskId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ moderationStatus: 'hidden', reason: 'Contains suspicious contact prompt.' });
    expect(hideRes.status).toBe(200);
    expect(hideRes.body.task.moderationStatus).toBe('hidden');

    // Public list excludes hidden task
    const listRes = await request(app).get('/api/tasks');
    expect(listRes.status).toBe(200);
    expect(listRes.body.tasks).toHaveLength(0);

    // Non-owner cannot view hidden task, while owner can still inspect it
    const strangerView = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(strangerView.status).toBe(404);

    const ownerView = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${clientToken}`);
    expect(ownerView.status).toBe(200);
    expect(ownerView.body.task.moderationStatus).toBe('hidden');

    // Owner cannot edit a moderated task
    const ownerEdit = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ title: 'Updated Title Attempt' });
    expect(ownerEdit.status).toBe(403);
    expect(ownerEdit.body.code).toBe('TASK_MODERATED');

    // Freelancer cannot submit proposal to hidden task
    const propAttempt = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        taskId: String(taskId),
        proposedPrice: 900,
        estimatedDelivery: 2,
        coverMessage: 'I would like to complete this task promptly and accurately.',
      });
    expect(propAttempt.status).toBe(400);
    expect(propAttempt.body.code).toBe('TASK_UNAVAILABLE');

    // Remove task -> even owner gets 404 on /api/tasks/:id
    const removeRes = await request(app)
      .patch(`/api/admin/tasks/${taskId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ moderationStatus: 'removed', reason: 'Confirmed prohibited academic fraud.' });
    expect(removeRes.status).toBe(200);

    const ownerAfterRemove = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${clientToken}`);
    expect(ownerAfterRemove.status).toBe(404);

    // Restore back to visible
    const restoreRes = await request(app)
      .patch(`/api/admin/tasks/${taskId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ moderationStatus: 'visible', reason: 'Clarified task scope with client.' });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.task.moderationStatus).toBe('visible');

    const listRestored = await request(app).get('/api/tasks');
    expect(listRestored.body.tasks).toHaveLength(1);
  });

  it('hides and restores reviews while preserving double-blind state and recalculating public ratings', async () => {
    const publishedReviewId = store.reviews[0]._id;
    const pendingReviewId = store.reviews[1]._id;

    // Hide published review
    const hideRes = await request(app)
      .patch(`/api/admin/reviews/${publishedReviewId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'hide', reason: 'Contains abusive harassment.' });

    expect(hideRes.status).toBe(200);
    expect(hideRes.body.review.visibilityStatus).toBe('hidden_by_moderation');
    // Freelancer rating immediately recomputed to 0 reviews / 0 average
    expect(freelancerUser.rating.count).toBe(0);
    expect(freelancerUser.rating.average).toBe(0);

    // Public reviews endpoint omits hidden review
    const pubReviews = await request(app).get(`/api/reviews/user/${freelancerUser._id}`);
    expect(pubReviews.status).toBe(200);
    expect(pubReviews.body.reviews).toHaveLength(0);

    // Restore published review -> returns to 'published' & restores rating to 5
    const restorePublished = await request(app)
      .patch(`/api/admin/reviews/${publishedReviewId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'restore', reason: 'Escalation cleared false positive.' });

    expect(restorePublished.status).toBe(200);
    expect(restorePublished.body.review.visibilityStatus).toBe('published');
    expect(freelancerUser.rating.count).toBe(1);
    expect(freelancerUser.rating.average).toBe(5);

    // Hiding & restoring a pre-reveal review preserves double-blind pending_counterpart status
    await request(app)
      .patch(`/api/admin/reviews/${pendingReviewId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'hide', reason: 'Temporary review hold.' });

    const restorePending = await request(app)
      .patch(`/api/admin/reviews/${pendingReviewId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'restore', reason: 'Cleared hold before blind window.' });

    expect(restorePending.status).toBe(200);
    expect(restorePending.body.review.visibilityStatus).toBe('pending_counterpart');
    expect(store.auditLogs.some((l) => l.action === 'review_hidden')).toBe(true);
    expect(store.auditLogs.some((l) => l.action === 'review_restored')).toBe(true);
  });
});
