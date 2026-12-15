import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import {
  AdminAuditLog,
  Announcement,
  Conversation,
  Message,
  Order,
  PlatformSettings,
  Report,
  Review,
  ReviewReport,
  Task,
  User,
} from '../src/models/index.js';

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
  return {
    ...record,
    toObject() {
      return { ...this };
    },
    async populate() {
      return this;
    },
    async save() {
      this.updatedAt = new Date();
      if (onSave) onSave(this);
      return this;
    },
  };
}

function makeQueryChain(rows, { single = false, onSave } = {}) {
  let result = single
    ? rows[0]
      ? makeDoc(rows[0], onSave)
      : null
    : rows.map((r) => makeDoc(r, onSave));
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

describe('Stage 4 Reports, Unified Complaints, Announcements & Platform Settings', () => {
  const store = {
    users: [],
    tasks: [],
    orders: [],
    conversations: [],
    messages: [],
    reviews: [],
    reports: [],
    reviewReports: [],
    announcements: [],
    settingsDoc: null,
    auditLogs: [],
  };

  let adminUser;
  let clientUser;
  let freelancerUser;
  let outsiderUser;
  let adminToken;
  let clientToken;
  let freelancerToken;
  let outsiderToken;

  beforeEach(async () => {
    Object.keys(store).forEach((key) => {
      if (Array.isArray(store[key])) store[key].length = 0;
    });
    store.settingsDoc = {
      key: 'global',
      registrationsEnabled: true,
      taskPostingEnabled: true,
      maintenanceMode: false,
      maintenanceMessage: 'Scheduled maintenance underway.',
      supportEmail: 'support@campuscrew.dev',
      lastChangeReason: '',
      updatedAt: new Date(),
    };

    const now = Date.now();
    const passwordHash = await bcrypt.hash('Password@123', 10);

    adminUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Ops Admin',
      email: 'ops@campuscrew.dev',
      passwordHash,
      role: 'admin',
      accountStatus: 'active',
      tokenVersion: 0,
      createdAt: new Date(now - 90000),
    };
    clientUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Rohan Client',
      email: 'rohan@campus.edu',
      passwordHash,
      role: 'client',
      accountStatus: 'active',
      tokenVersion: 0,
      createdAt: new Date(now - 80000),
    };
    freelancerUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Ananya Dev',
      email: 'ananya@campus.edu',
      passwordHash,
      role: 'freelancer',
      accountStatus: 'active',
      tokenVersion: 0,
      createdAt: new Date(now - 70000),
    };
    outsiderUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Stranger User',
      email: 'stranger@campus.edu',
      passwordHash,
      role: 'freelancer',
      accountStatus: 'active',
      tokenVersion: 0,
      createdAt: new Date(now - 60000),
    };
    store.users.push(adminUser, clientUser, freelancerUser, outsiderUser);

    const task = {
      _id: new mongoose.Types.ObjectId(),
      clientId: clientUser._id,
      title: 'Need Slides for Campus Pitch',
      description: 'Looking for 15 slides with clean layout and charts.',
      category: 'Presentations & PPT',
      requiredSkills: ['PowerPoint'],
      budget: 80000,
      deadline: new Date(now + 86400000 * 4),
      status: 'Open',
      moderationStatus: 'visible',
      createdAt: new Date(now - 50000),
    };
    store.tasks.push(task);

    const order = {
      _id: new mongoose.Types.ObjectId(),
      taskId: task._id,
      clientId: clientUser._id,
      freelancerId: freelancerUser._id,
      orderStatus: 'In Progress',
      createdAt: new Date(now - 40000),
    };
    store.orders.push(order);

    const conversation = {
      _id: new mongoose.Types.ObjectId(),
      participants: [clientUser._id, freelancerUser._id],
      createdAt: new Date(now - 35000),
    };
    store.conversations.push(conversation);

    const message = {
      _id: new mongoose.Types.ObjectId(),
      conversationId: conversation._id,
      senderId: freelancerUser._id,
      text: 'Suspicious off-platform payment message',
      createdAt: new Date(now - 30000),
    };
    store.messages.push(message);

    const review = {
      _id: new mongoose.Types.ObjectId(),
      orderId: order._id,
      reviewerId: clientUser._id,
      revieweeId: freelancerUser._id,
      reviewerRole: 'client',
      clientId: clientUser._id,
      freelancerId: freelancerUser._id,
      rating: 2,
      overallRating: 2,
      comment: 'Spam abusive review text',
      privateFeedback: { reason: 'Other', note: 'Private admin-only note' },
      visibilityStatus: 'published',
      reportCount: 1,
      publishedAt: new Date(now - 20000),
      createdAt: new Date(now - 20000),
    };
    store.reviews.push(review);

    store.reviewReports.push({
      _id: new mongoose.Types.ObjectId(),
      reviewId: review,
      reporterId: freelancerUser,
      reason: 'Abusive Language',
      details: 'Unfair personal insult in review.',
      status: 'open',
      createdAt: new Date(now - 10000),
    });

    adminToken = signToken(adminUser);
    clientToken = signToken(clientUser);
    freelancerToken = signToken(freelancerUser);
    outsiderToken = signToken(outsiderUser);

    const saveTo = (arr) => (saved) => {
      const idx = arr.findIndex((item) => String(item._id) === String(saved._id));
      if (idx !== -1) Object.assign(arr[idx], saved);
    };

    vi.spyOn(User, 'findById').mockImplementation((id) => {
      const found = store.users.find((u) => String(u._id) === String(id));
      return makeQueryChain(found ? [found] : [], { single: true, onSave: saveTo(store.users) });
    });
    vi.spyOn(User, 'findOne').mockImplementation((query = {}) => {
      const found = store.users.find((u) => u.email === query.email);
      return makeQueryChain(found ? [found] : [], { single: true, onSave: saveTo(store.users) });
    });
    vi.spyOn(User, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = store.users.findIndex((u) => String(u._id) === String(id));
      if (idx === -1) return null;
      Object.assign(store.users[idx], update.$set || {});
      return makeDoc(store.users[idx], saveTo(store.users));
    });

    vi.spyOn(Task, 'findById').mockImplementation((id) => {
      const found = store.tasks.find((t) => String(t._id) === String(id));
      return makeQueryChain(found ? [found] : [], { single: true, onSave: saveTo(store.tasks) });
    });
    vi.spyOn(Task, 'find').mockImplementation(() => makeQueryChain(store.tasks));
    vi.spyOn(Task, 'countDocuments').mockImplementation(async () => store.tasks.length);
    vi.spyOn(Task, 'create').mockImplementation(async (data) => {
      const created = { _id: new mongoose.Types.ObjectId(), ...data, createdAt: new Date() };
      store.tasks.push(created);
      return makeDoc(created, saveTo(store.tasks));
    });

    vi.spyOn(Order, 'findById').mockImplementation((id) => {
      const found = store.orders.find((o) => String(o._id) === String(id));
      return makeQueryChain(found ? [found] : [], { single: true });
    });
    vi.spyOn(Conversation, 'findById').mockImplementation((id) => {
      const found = store.conversations.find((c) => String(c._id) === String(id));
      return makeQueryChain(found ? [found] : [], { single: true });
    });
    vi.spyOn(Message, 'findById').mockImplementation((id) => {
      const found = store.messages.find((m) => String(m._id) === String(id));
      return makeQueryChain(found ? [found] : [], { single: true });
    });

    vi.spyOn(Review, 'findById').mockImplementation((id) => {
      const found = store.reviews.find((r) => String(r._id) === String(id));
      return makeQueryChain(found ? [found] : [], { single: true, onSave: saveTo(store.reviews) });
    });
    vi.spyOn(Review, 'find').mockImplementation((query = {}) => {
      const rows = store.reviews.filter(
        (r) => !query.$and || !r.visibilityStatus || r.visibilityStatus === 'published'
      );
      return makeQueryChain(rows, { onSave: saveTo(store.reviews) });
    });

    vi.spyOn(Report, 'findOne').mockImplementation(async (query = {}) => {
      const found = store.reports.find(
        (r) =>
          String(r.reporterId?._id || r.reporterId) === String(query.reporterId) &&
          r.targetType === query.targetType &&
          String(r.targetId) === String(query.targetId)
      );
      return found ? makeDoc(found, saveTo(store.reports)) : null;
    });
    vi.spyOn(Report, 'findById').mockImplementation((id) => {
      const found = store.reports.find((r) => String(r._id) === String(id));
      return makeQueryChain(found ? [found] : [], { single: true, onSave: saveTo(store.reports) });
    });
    vi.spyOn(Report, 'find').mockImplementation((query = {}) => {
      const rows = query.reporterId
        ? store.reports.filter(
            (r) => String(r.reporterId?._id || r.reporterId) === String(query.reporterId)
          )
        : store.reports;
      return makeQueryChain(rows, { onSave: saveTo(store.reports) });
    });
    vi.spyOn(Report, 'create').mockImplementation(async (data) => {
      const reporterObj = store.users.find((u) => String(u._id) === String(data.reporterId));
      const targetUserObj = store.users.find((u) => String(u._id) === String(data.targetUserId));
      const created = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        status: 'pending',
        reporterId: reporterObj || data.reporterId,
        targetUserId: targetUserObj || data.targetUserId,
        createdAt: new Date(),
      };
      store.reports.push(created);
      return makeDoc(created, saveTo(store.reports));
    });

    vi.spyOn(ReviewReport, 'findById').mockImplementation((id) => {
      const found = store.reviewReports.find((r) => String(r._id) === String(id));
      return makeQueryChain(found ? [found] : [], {
        single: true,
        onSave: saveTo(store.reviewReports),
      });
    });
    vi.spyOn(ReviewReport, 'find').mockImplementation(() =>
      makeQueryChain(store.reviewReports, { onSave: saveTo(store.reviewReports) })
    );

    vi.spyOn(Announcement, 'find').mockImplementation((query = {}) => {
      let rows = [...store.announcements];
      if (query.isActive !== undefined) rows = rows.filter((a) => a.isActive === query.isActive);
      if (query.audience?.$in) {
        rows = rows.filter((a) => query.audience.$in.includes(a.audience));
      } else if (query.audience) {
        rows = rows.filter((a) => a.audience === query.audience);
      }
      if (query.$or && query.isActive === true) {
        const now = Date.now();
        rows = rows.filter((a) => !a.expiresAt || new Date(a.expiresAt).getTime() > now);
      }
      return makeQueryChain(rows, { onSave: saveTo(store.announcements) });
    });
    vi.spyOn(Announcement, 'findById').mockImplementation((id) => {
      const found = store.announcements.find((a) => String(a._id) === String(id));
      return makeQueryChain(found ? [found] : [], {
        single: true,
        onSave: saveTo(store.announcements),
      });
    });
    vi.spyOn(Announcement, 'countDocuments').mockImplementation(
      async () => store.announcements.length
    );
    vi.spyOn(Announcement, 'create').mockImplementation(async (data) => {
      const creatorObj = store.users.find((u) => String(u._id) === String(data.createdBy));
      const created = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        createdBy: creatorObj || data.createdBy,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      store.announcements.push(created);
      return makeDoc(created, saveTo(store.announcements));
    });

    vi.spyOn(PlatformSettings, 'findOne').mockImplementation(async () => store.settingsDoc);
    vi.spyOn(PlatformSettings, 'findOneAndUpdate').mockImplementation(async (_query, update) => {
      store.settingsDoc = {
        ...store.settingsDoc,
        ...(update.$set || {}),
        updatedAt: new Date(),
      };
      return store.settingsDoc;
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

  it('validates user report submission, participant checks, duplicate blocking, and unified admin resolution', async () => {
    // Outsider cannot report an order they are not part of
    const outsiderOrderReport = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({
        targetType: 'order',
        targetId: String(store.orders[0]._id),
        category: 'non_delivery',
        reason: 'Trying to report someone else order',
      });
    expect(outsiderOrderReport.status).toBe(403);

    // Self-report blocked
    const selfReport = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        targetType: 'user',
        targetId: String(clientUser._id),
        category: 'spam',
        reason: 'Self report probe',
      });
    expect(selfReport.status).toBe(400);

    // Client reports freelancer's suspicious message
    const msgReportRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        targetType: 'message',
        targetId: String(store.messages[0]._id),
        category: 'off_platform_payment',
        reason: 'Asked me to pay outside CampusCrew.',
      });
    expect(msgReportRes.status).toBe(201);
    expect(msgReportRes.body.report.status).toBe('pending');

    // Duplicate report rejected
    const dupReportRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        targetType: 'message',
        targetId: String(store.messages[0]._id),
        category: 'off_platform_payment',
        reason: 'Duplicate attempt on same message.',
      });
    expect(dupReportRes.status).toBe(409);

    // Reporter sees own reports
    const myReportsRes = await request(app)
      .get('/api/reports/my')
      .set('Authorization', `Bearer ${clientToken}`);
    expect(myReportsRes.status).toBe(200);
    expect(myReportsRes.body.reports).toHaveLength(1);

    // Unified Admin Reports lists both Report and separate ReviewReport without privateFeedback
    const adminListRes = await request(app)
      .get('/api/admin/reports')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminListRes.status).toBe(200);
    expect(adminListRes.body.summary.total).toBe(2);
    expect(adminListRes.body.summary.generalCount).toBe(1);
    expect(adminListRes.body.summary.reviewReportCount).toBe(1);
    const reviewItem = adminListRes.body.reports.find((r) => r.source === 'review');
    expect(reviewItem).toBeTruthy();
    expect(reviewItem.status).toBe('pending');
    expect(JSON.stringify(reviewItem)).not.toContain('Private admin-only note');

    // Admin resolves the ReviewReport AND triggers hide_review moderation in one call
    const resolveReviewReport = await request(app)
      .patch(`/api/admin/reports/${reviewItem.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        source: 'review',
        status: 'resolved',
        moderationAction: 'hide_review',
        reason: 'Confirmed personal abuse in review text.',
        resolutionNote: 'Hidden abusive review and updated reporter.',
      });
    expect(resolveReviewReport.status).toBe(200);
    expect(resolveReviewReport.body.report.rawStatus).toBe('action_taken');
    expect(store.reviews[0].visibilityStatus).toBe('hidden_by_moderation');

    // Admin resolves general message report with user suspension
    const resolveGeneral = await request(app)
      .patch(`/api/admin/reports/${msgReportRes.body.report.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        source: 'general',
        status: 'resolved',
        moderationAction: 'suspend_user',
        suspensionDays: 5,
        reason: 'Solicited off-platform payment.',
      });
    expect(resolveGeneral.status).toBe(200);
    expect(resolveGeneral.body.report.status).toBe('resolved');
    expect(freelancerUser.accountStatus).toBe('suspended');
  });

  it('creates, filters by role, and deactivates platform announcements with audit logs', async () => {
    const createForFreelancers = await request(app)
      .post('/api/admin/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Handwritten Task Guidelines',
        message: 'Always confirm pickup landmarks before committing.',
        severity: 'info',
        audience: 'freelancers',
        reason: 'Publish physical safety guidance.',
      });
    expect(createForFreelancers.status).toBe(201);

    const createForAll = await request(app)
      .post('/api/admin/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'CampusCrew Launch Week',
        message: 'Zero platform commission during initial campus launch.',
        severity: 'success',
        audience: 'all',
        reason: 'Announce public campus launch.',
      });
    expect(createForAll.status).toBe(201);

    // Unauthenticated viewer only receives audience 'all'
    const anonStatus = await request(app).get('/api/platform/status');
    expect(anonStatus.status).toBe(200);
    expect(anonStatus.body.announcements).toHaveLength(1);
    expect(anonStatus.body.announcements[0].title).toBe('CampusCrew Launch Week');

    // Freelancer receives both 'all' and 'freelancers'
    const freelancerStatus = await request(app)
      .get('/api/platform/status')
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(freelancerStatus.status).toBe(200);
    expect(freelancerStatus.body.announcements).toHaveLength(2);

    // Deactivate announcement removes it from public status
    const deactivateRes = await request(app)
      .patch(`/api/admin/announcements/${createForFreelancers.body.announcement.id}/deactivate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Campaign ended.' });
    expect(deactivateRes.status).toBe(200);
    expect(deactivateRes.body.announcement.isActive).toBe(false);

    const afterDeactivate = await request(app)
      .get('/api/platform/status')
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(afterDeactivate.body.announcements).toHaveLength(1);
  });

  it('enforces PlatformSettings toggles (registrations, task posting, maintenance mode) while preserving admin access', async () => {
    // 1. Disable registrations
    const disableReg = await request(app)
      .patch('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        registrationsEnabled: false,
        reason: 'Pause signups during moderation audit.',
      });
    expect(disableReg.status).toBe(200);
    expect(disableReg.body.settings.registrationsEnabled).toBe(false);

    const regAttempt = await request(app).post('/api/auth/register').send({
      name: 'New Student',
      email: 'new.student@campus.edu',
      password: 'Password@123',
      role: 'client',
    });
    expect(regAttempt.status).toBe(403);
    expect(regAttempt.body.code).toBe('REGISTRATIONS_DISABLED');

    // 2. Disable task posting
    await request(app)
      .patch('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        taskPostingEnabled: false,
        reason: 'Temporary task posting pause.',
      });

    const taskAttempt = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        title: 'Blocked New Task Posting',
        description: 'Should be blocked while taskPostingEnabled is false.',
        category: 'Programming & Development',
        requiredSkills: ['Node.js'],
        budget: 500,
        deadline: new Date(Date.now() + 86400000 * 3).toISOString(),
      });
    expect(taskAttempt.status).toBe(403);
    expect(taskAttempt.body.code).toBe('TASK_POSTING_DISABLED');

    // 3. Enable maintenance mode -> blocks normal users, allows admin login & admin routes
    await request(app)
      .patch('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        maintenanceMode: true,
        maintenanceMessage: 'Database upgrade in progress.',
        reason: 'Scheduled maintenance window.',
      });

    const publicTasksBlocked = await request(app).get('/api/tasks');
    expect(publicTasksBlocked.status).toBe(503);
    expect(publicTasksBlocked.body.code).toBe('MAINTENANCE_MODE');

    const clientLoginBlocked = await request(app).post('/api/auth/login').send({
      email: 'rohan@campus.edu',
      password: 'Password@123',
    });
    expect(clientLoginBlocked.status).toBe(503);
    expect(clientLoginBlocked.body.code).toBe('MAINTENANCE_MODE');

    // Admin login, health, platform status, and admin endpoints remain available
    const adminLoginAllowed = await request(app).post('/api/auth/login').send({
      email: 'ops@campuscrew.dev',
      password: 'Password@123',
    });
    expect(adminLoginAllowed.status).toBe(200);

    const healthOk = await request(app).get('/api/health');
    expect(healthOk.status).toBe(200);

    const platformOk = await request(app).get('/api/platform/status');
    expect(platformOk.status).toBe(200);
    expect(platformOk.body.settings.maintenanceMode).toBe(true);

    const adminSettingsOk = await request(app)
      .get('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminSettingsOk.status).toBe(200);
    expect(store.auditLogs.filter((l) => l.action === 'settings_updated')).toHaveLength(3);
  });
});
