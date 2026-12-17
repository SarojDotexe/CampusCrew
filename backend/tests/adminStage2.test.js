import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import {
  AdminAuditLog,
  Order,
  Proposal,
  Report,
  Review,
  ReviewReport,
  Task,
  User,
} from '../src/models/index.js';
import { auditService } from '../src/services/auditService.js';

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

function makeQueryChain(rows, { single = false } = {}) {
  let result = single ? rows[0] || null : [...rows];
  const chain = {
    select() {
      return chain;
    },
    populate() {
      return chain;
    },
    sort(sortObj) {
      if (!single && Array.isArray(result) && sortObj?.createdAt === -1) {
        result = [...result].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      return chain;
    },
    skip(n) {
      if (!single && Array.isArray(result)) {
        result = result.slice(n);
      }
      return chain;
    },
    limit(n) {
      if (!single && Array.isArray(result)) {
        result = result.slice(0, n);
      }
      return chain;
    },
    distinct() {
      return Promise.resolve(rows.map((r) => r._id));
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
  return chain;
}

function matchRegexOrString(val, cond) {
  if (cond instanceof RegExp) return cond.test(String(val || ''));
  return String(val || '') === String(cond);
}

function matchesSimpleFilter(doc, query = {}) {
  if (!query || Object.keys(query).length === 0) return true;
  for (const [key, cond] of Object.entries(query)) {
    if (key === '$or') {
      const ok = cond.some((clause) => matchesSimpleFilter(doc, clause));
      if (!ok) return false;
      continue;
    }
    if (key === '$and') {
      const ok = cond.every((clause) => matchesSimpleFilter(doc, clause));
      if (!ok) return false;
      continue;
    }

    const docVal = doc[key]?._id ? doc[key]._id : doc[key];
    if (cond && typeof cond === 'object' && !(cond instanceof RegExp) && !mongoose.isValidObjectId(cond)) {
      if ('$in' in cond) {
        if (!cond.$in.some((item) => String(item) === String(docVal))) return false;
      }
      if ('$nin' in cond) {
        if (cond.$nin.some((item) => String(item) === String(docVal))) return false;
      }
      if ('$gt' in cond) {
        if (!(Number(docVal ?? 0) > Number(cond.$gt))) return false;
      }
      if ('$exists' in cond) {
        const exists = docVal !== undefined;
        if (cond.$exists !== exists) return false;
      }
    } else if (!matchRegexOrString(docVal, cond)) {
      return false;
    }
  }
  return true;
}

describe('Stage 2 Admin API, RBAC, Audit Logging & Read-Only Order Oversight', () => {
  const store = {
    users: [],
    tasks: [],
    proposals: [],
    orders: [],
    reviews: [],
    reports: [],
    reviewReports: [],
    auditLogs: [],
  };

  let adminUser;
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
      name: 'Ops Admin',
      email: 'ops.admin@campuscrew.dev',
      passwordHash: 'secret-bcrypt-hash',
      role: 'admin',
      accountStatus: 'active',
      tokenVersion: 1,
      createdAt: new Date(now - 50000),
    };
    clientUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Rohan Client',
      email: 'rohan@campus.edu',
      passwordHash: 'secret-client-hash',
      role: 'client',
      accountStatus: 'active',
      tokenVersion: 0,
      collegeName: 'IIT Kharagpur',
      createdAt: new Date(now - 40000),
    };
    freelancerUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Ananya Dev',
      email: 'ananya@campus.edu',
      passwordHash: 'secret-freelancer-hash',
      role: 'freelancer',
      accountStatus: 'suspended',
      suspendedUntil: new Date(now + 86400000),
      moderationReason: 'Temporary cooldown',
      tokenVersion: 0,
      collegeName: 'Jadavpur University',
      createdAt: new Date(now - 30000),
    };
    store.users.push(adminUser, clientUser, freelancerUser);

    const physicalTask = {
      _id: new mongoose.Types.ObjectId(),
      clientId: clientUser,
      title: 'Handwritten Physics Assignment',
      description: 'Need neat handwritten assignment pages delivered.',
      category: 'Assignments & Documentation',
      requiredSkills: ['Handwriting'],
      budget: 120000,
      deadline: new Date(now + 86400000 * 3),
      status: 'Open',
      moderationStatus: 'visible',
      isPhysicalRequired: true,
      pickupPoint: {
        locationName: 'Main Campus Gate 2',
        address: 'Room 402, Azad Hall, Secret Street',
        city: 'Kharagpur',
        state: 'West Bengal',
        pinCode: '721302',
        contactPhone: '+91 9876543210',
        instructions: 'Call near gate',
      },
      createdAt: new Date(now - 20000),
      updatedAt: new Date(now - 20000),
    };
    const hiddenTask = {
      _id: new mongoose.Types.ObjectId(),
      clientId: clientUser,
      title: 'Suspicious Off-Platform Offer',
      description: 'Send Telegram message for unverified payout.',
      category: 'Programming & Development',
      requiredSkills: ['JavaScript'],
      budget: 50000,
      deadline: new Date(now + 86400000 * 5),
      status: 'Open',
      moderationStatus: 'hidden',
      moderationReason: 'Policy violation review',
      isPhysicalRequired: false,
      createdAt: new Date(now - 10000),
      updatedAt: new Date(now - 10000),
    };
    store.tasks.push(physicalTask, hiddenTask);

    const proposal = {
      _id: new mongoose.Types.ObjectId(),
      taskId: physicalTask._id,
      freelancerId: freelancerUser._id,
      status: 'Accepted',
    };
    store.proposals.push(proposal);

    const order = {
      _id: new mongoose.Types.ObjectId(),
      taskId: physicalTask,
      proposalId: proposal._id,
      clientId: clientUser,
      freelancerId: freelancerUser,
      agreedPrice: 120000,
      currency: 'INR',
      commissionRate: 0,
      platformCommission: 0,
      freelancerEarnings: 120000,
      paymentStatus: 'NOT_REQUIRED',
      payoutStatus: 'NOT_STARTED',
      orderStatus: 'In Progress',
      createdAt: new Date(now - 15000),
      updatedAt: new Date(now - 15000),
    };
    store.orders.push(order);

    const review = {
      _id: new mongoose.Types.ObjectId(),
      orderId: order,
      taskId: physicalTask,
      reviewerId: clientUser,
      revieweeId: freelancerUser,
      reviewerRole: 'client',
      clientId: clientUser,
      freelancerId: freelancerUser,
      rating: 5,
      overallRating: 5,
      comment: 'Great work on time.',
      privateFeedback: { reason: 'Other', note: 'Confidential note never exposed' },
      visibilityStatus: 'published',
      reportCount: 1,
      moderationReason: '',
      moderatedBy: adminUser._id,
      createdAt: new Date(now - 12000),
    };
    store.reviews.push(review);

    store.reports.push({
      _id: new mongoose.Types.ObjectId(),
      reporterId: freelancerUser._id,
      targetType: 'order',
      targetId: order._id,
      targetUserId: clientUser._id,
      category: 'non_delivery',
      reason: 'Need admin review of handover delay',
      status: 'pending',
      createdAt: new Date(now - 8000),
    });

    store.reviewReports.push({
      _id: new mongoose.Types.ObjectId(),
      reviewId: review._id,
      reporterId: freelancerUser._id,
      reason: 'Abusive Language',
      status: 'open',
      createdAt: new Date(now - 7000),
    });

    store.auditLogs.push({
      _id: new mongoose.Types.ObjectId(),
      adminId: adminUser,
      adminEmail: adminUser.email,
      action: 'user_suspended',
      targetType: 'user',
      targetId: freelancerUser._id,
      reason: 'Initial moderation suspension for test',
      metadata: { days: 3 },
      ipAddress: '127.0.0.1',
      userAgent: 'vitest',
      createdAt: new Date(now - 5000),
    });

    adminToken = signToken(adminUser);
    clientToken = signToken(clientUser);
    freelancerToken = signToken({ ...freelancerUser, accountStatus: 'active' });

    // Wire in-memory Mongoose spies
    vi.spyOn(User, 'findById').mockImplementation((id) => {
      const found = store.users.find((u) => String(u._id) === String(id));
      return makeQueryChain(found ? [{ ...found, toObject: () => ({ ...found }) }] : [], {
        single: true,
      });
    });
    vi.spyOn(User, 'find').mockImplementation((query = {}) =>
      makeQueryChain(
        store.users.filter((u) => matchesSimpleFilter(u, query))
      )
    );
    vi.spyOn(User, 'countDocuments').mockImplementation(async (query = {}) =>
      store.users.filter((u) => matchesSimpleFilter(u, query)).length
    );

    vi.spyOn(Task, 'find').mockImplementation((query = {}) =>
      makeQueryChain(
        store.tasks.filter((t) => matchesSimpleFilter(t, query))
      )
    );
    vi.spyOn(Task, 'countDocuments').mockImplementation(async (query = {}) =>
      store.tasks.filter((t) => matchesSimpleFilter(t, query)).length
    );

    vi.spyOn(Proposal, 'countDocuments').mockImplementation(async (query = {}) =>
      store.proposals.filter((p) => matchesSimpleFilter(p, query)).length
    );

    vi.spyOn(Order, 'find').mockImplementation((query = {}) =>
      makeQueryChain(
        store.orders.filter((o) => matchesSimpleFilter(o, query))
      )
    );
    vi.spyOn(Order, 'findById').mockImplementation((id) => {
      const found = store.orders.find((o) => String(o._id) === String(id));
      return makeQueryChain(found ? [found] : [], { single: true });
    });
    vi.spyOn(Order, 'countDocuments').mockImplementation(async (query = {}) =>
      store.orders.filter((o) => matchesSimpleFilter(o, query)).length
    );

    vi.spyOn(Review, 'find').mockImplementation((query = {}) =>
      makeQueryChain(
        store.reviews.filter((r) => matchesSimpleFilter(r, query))
      )
    );
    vi.spyOn(Review, 'countDocuments').mockImplementation(async (query = {}) =>
      store.reviews.filter((r) => matchesSimpleFilter(r, query)).length
    );

    vi.spyOn(Report, 'find').mockImplementation((query = {}) =>
      makeQueryChain(
        store.reports.filter((r) => matchesSimpleFilter(r, query))
      )
    );
    vi.spyOn(Report, 'countDocuments').mockImplementation(async (query = {}) =>
      store.reports.filter((r) => matchesSimpleFilter(r, query)).length
    );

    vi.spyOn(ReviewReport, 'find').mockImplementation((query = {}) =>
      makeQueryChain(
        store.reviewReports.filter((r) => matchesSimpleFilter(r, query))
      )
    );
    vi.spyOn(ReviewReport, 'countDocuments').mockImplementation(async (query = {}) =>
      store.reviewReports.filter((r) => matchesSimpleFilter(r, query)).length
    );

    vi.spyOn(AdminAuditLog, 'find').mockImplementation((query = {}) =>
      makeQueryChain(
        store.auditLogs.filter((l) => matchesSimpleFilter(l, query))
      )
    );
    vi.spyOn(AdminAuditLog, 'countDocuments').mockImplementation(async (query = {}) =>
      store.auditLogs.filter((l) => matchesSimpleFilter(l, query)).length
    );
    vi.spyOn(AdminAuditLog, 'create').mockImplementation(async (payload) => {
      const data = Array.isArray(payload) ? payload[0] : payload;
      const created = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        createdAt: new Date(),
      };
      store.auditLogs.push(created);
      return Array.isArray(payload) ? [created] : created;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('enforces admin RBAC across /api/admin endpoints and blocks unauthenticated, non-admin, and revoked tokens', async () => {
    const unauth = await request(app).get('/api/admin/dashboard');
    expect(unauth.status).toBe(401);

    const asClient = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${clientToken}`);
    expect(asClient.status).toBe(403);

    const asSuspendedFreelancer = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(asSuspendedFreelancer.status).toBe(403);
    expect(asSuspendedFreelancer.body.code).toBe('ACCOUNT_SUSPENDED');

    const staleAdminToken = signToken({ ...adminUser, tokenVersion: 0 });
    const asStaleAdmin = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${staleAdminToken}`);
    expect(asStaleAdmin.status).toBe(401);
    expect(asStaleAdmin.body.code).toBe('SESSION_REVOKED');

    const asValidAdmin = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(asValidAdmin.status).toBe(200);
    expect(asValidAdmin.body.success).toBe(true);
  });

  it('returns accurate dashboard metrics and recent audit logs on GET /api/admin/dashboard', async () => {
    const res = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const { metrics, recentAuditLogs } = res.body.dashboard;
    expect(metrics.users).toEqual({
      total: 3,
      clients: 1,
      freelancers: 1,
      admins: 1,
      suspended: 1,
      banned: 0,
    });
    expect(metrics.tasks).toEqual({
      total: 2,
      open: 1,
      hidden: 1,
      removed: 0,
      physical: 1,
    });
    expect(metrics.orders).toEqual({
      total: 1,
      active: 1,
      completed: 0,
    });
    expect(metrics.reviews).toEqual({
      total: 1,
      published: 1,
      hidden: 0,
    });
    expect(metrics.reports.pending).toBe(2);
    expect(recentAuditLogs).toHaveLength(1);
    expect(recentAuditLogs[0].action).toBe('user_suspended');
    expect(recentAuditLogs[0].targetLabel).toBe('Ananya Dev (ananya@campus.edu)');
    expect(recentAuditLogs[0].targetSummary?.email).toBe('ananya@campus.edu');
  });

  it('lists and inspects users without exposing passwordHash and safely validates IDs', async () => {
    const listRes = await request(app)
      .get('/api/admin/users?accountStatus=suspended&search=Ananya')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.users).toHaveLength(1);
    expect(listRes.body.users[0].email).toBe('ananya@campus.edu');
    expect(listRes.body.users[0].passwordHash).toBeUndefined();
    expect(listRes.body.users[0].moderationReason).toBe('Temporary cooldown');

    const badIdRes = await request(app)
      .get('/api/admin/users/not-an-id')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badIdRes.status).toBe(400);

    const detailRes = await request(app)
      .get(`/api/admin/users/${clientUser._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.user.passwordHash).toBeUndefined();
    expect(detailRes.body.activitySummary.tasksPosted).toBe(2);
    expect(detailRes.body.activitySummary.ordersAsClient).toBe(1);
  });

  it('lists tasks with moderation filters while stripping full private pickup addresses', async () => {
    const res = await request(app)
      .get('/api/admin/tasks?moderationStatus=visible&isPhysicalRequired=true')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.tasks).toHaveLength(1);
    const task = res.body.tasks[0];
    expect(task.moderationStatus).toBe('visible');
    expect(task.pickupPreview.locationName).toBe('Main Campus Gate 2');
    expect(task.pickupPoint).toBeNull();
  });

  it('keeps Order Management strictly read-only and returns order reports on detail inspection', async () => {
    const listRes = await request(app)
      .get('/api/admin/orders?search=Handwritten')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.orders).toHaveLength(1);
    expect(listRes.body.orders[0].agreedPrice).toBe(1200);

    const orderId = store.orders[0]._id;
    const detailRes = await request(app)
      .get(`/api/admin/orders/${orderId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.order.id).toBe(String(orderId));
    expect(detailRes.body.relatedReports.orderReports).toHaveLength(1);
    expect(detailRes.body.relatedReports.reviewReports).toHaveLength(1);

    // No mutation routes may exist on /api/admin/orders
    const patchRes = await request(app)
      .patch(`/api/admin/orders/${orderId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ agreedPrice: 100 });
    expect(patchRes.status).toBe(404);

    const deleteRes = await request(app)
      .delete(`/api/admin/orders/${orderId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(404);
  });

  it('lists reviews for moderation triage without exposing privateFeedback or moderatedBy', async () => {
    const res = await request(app)
      .get('/api/admin/reviews?reportedOnly=true')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.reviews).toHaveLength(1);
    expect(res.body.reviews[0].reportCount).toBe(1);
    expect(res.body.reviews[0].privateFeedback).toBeUndefined();
    expect(res.body.reviews[0].moderatedBy).toBeUndefined();
  });

  it('records append-only audit entries via auditService and enforces read-only /api/admin/audit-logs', async () => {
    await expect(
      auditService.recordAdminAudit({
        adminId: adminUser._id,
        adminEmail: adminUser.email,
        action: 'task_hidden',
        targetType: 'task',
        targetId: store.tasks[0]._id,
        reason: '   ',
      })
    ).rejects.toThrow(/reason is required/i);

    const recorded = await auditService.recordAdminAudit({
      adminId: adminUser._id,
      adminEmail: adminUser.email,
      action: 'task_hidden',
      targetType: 'task',
      targetId: store.tasks[0]._id,
      reason: 'Hidden after suspicious links check',
      metadata: { previousModerationStatus: 'visible' },
      req: {
        headers: { 'x-forwarded-for': '203.0.113.10', 'user-agent': 'CampusTest/1.0' },
      },
    });

    expect(recorded.action).toBe('task_hidden');
    expect(recorded.ipAddress).toBe('203.0.113.10');
    expect(recorded.userAgent).toBe('CampusTest/1.0');

    const logsRes = await request(app)
      .get('/api/admin/audit-logs?action=task_hidden')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.logs).toHaveLength(1);
    expect(logsRes.body.logs[0].reason).toBe('Hidden after suspicious links check');
    expect(logsRes.body.logs[0].targetLabel).toBe('Handwritten Physics Assignment');

    const byTargetEmailRes = await request(app)
      .get('/api/admin/audit-logs?search=ananya@campus.edu')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(byTargetEmailRes.status).toBe(200);
    expect(byTargetEmailRes.body.logs).toHaveLength(1);
    expect(byTargetEmailRes.body.logs[0].action).toBe('user_suspended');

    // Audit log mutation routes must not exist
    const deleteAttempt = await request(app)
      .delete(`/api/admin/audit-logs/${store.auditLogs[0]._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteAttempt.status).toBe(404);

    const patchAttempt = await request(app)
      .patch(`/api/admin/audit-logs/${store.auditLogs[0]._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Tampered' });
    expect(patchAttempt.status).toBe(404);
  });
});
