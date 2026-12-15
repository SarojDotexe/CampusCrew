import http from 'node:http';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { io as ioc } from 'socket.io-client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { optionalAuth, requireAuth, requireRole } from '../src/middleware/auth.js';
import {
  AdminAuditLog,
  Announcement,
  PlatformSettings,
  Report,
  Review,
  Task,
  User,
} from '../src/models/index.js';
import { provisionAdminFromEnv } from '../src/scripts/createAdmin.js';
import { disconnectUserSockets, initSocketServer } from '../src/socket/index.js';
import { inspectPreMigrationState } from '../src/utils/reviewMigration.js';

function makeUserDoc(record) {
  return {
    ...record,
    toObject() {
      return { ...this };
    },
    async save() {
      this.updatedAt = new Date();
      return this;
    },
  };
}

describe('Stage 1 Admin Models & Append-Only Audit Guarantees', () => {
  it('supports admin role, accountStatus, and strips moderation secrets on User/Task/Review JSON', async () => {
    const adminId = new mongoose.Types.ObjectId();
    const user = new User({
      name: 'Platform Admin',
      email: 'ops@campuscrew.dev',
      passwordHash: 'hashed-value',
      role: 'admin',
      accountStatus: 'suspended',
      suspendedUntil: new Date(Date.now() + 86400000),
      moderationReason: 'Internal safety note',
      moderatedBy: adminId,
      moderatedAt: new Date(),
      tokenVersion: 2,
    });
    await expect(user.validate()).resolves.toBeUndefined();
    const userJson = user.toJSON();
    expect(userJson.role).toBe('admin');
    expect(userJson.accountStatus).toBe('suspended');
    expect(userJson.tokenVersion).toBe(2);
    expect(userJson.moderationReason).toBeUndefined();
    expect(userJson.moderatedBy).toBeUndefined();
    expect(User.schema.path('moderationReason').options.select).toBe(false);
    expect(User.schema.path('moderatedBy').options.select).toBe(false);

    const task = new Task({
      clientId: new mongoose.Types.ObjectId(),
      title: 'Moderated sample task',
      description: 'Detailed task description for moderation validation check.',
      category: 'Programming & Development',
      budget: 50000,
      requiredSkills: ['React'],
      deadline: new Date(Date.now() + 86400000),
      moderationStatus: 'hidden',
      moderationReason: 'Hidden pending verification',
      moderatedBy: adminId,
      moderatedAt: new Date(),
    });
    await expect(task.validate()).resolves.toBeUndefined();
    const taskJson = task.toJSON();
    expect(taskJson.moderationStatus).toBe('hidden');
    expect(taskJson.moderationReason).toBeUndefined();
    expect(taskJson.moderatedBy).toBeUndefined();

    const review = new Review({
      orderId: new mongoose.Types.ObjectId(),
      reviewerId: new mongoose.Types.ObjectId(),
      revieweeId: new mongoose.Types.ObjectId(),
      reviewerRole: 'client',
      clientId: new mongoose.Types.ObjectId(),
      freelancerId: new mongoose.Types.ObjectId(),
      rating: 4,
      moderationReason: 'Flagged by moderator',
      moderatedBy: adminId,
    });
    const reviewJson = review.toJSON();
    expect(reviewJson.moderationReason).toBeUndefined();
    expect(reviewJson.moderatedBy).toBeUndefined();
  });

  it('validates Report self-report prevention and unique composite index, Announcement, PlatformSettings, and AdminAuditLog immutability', async () => {
    const userId = new mongoose.Types.ObjectId();
    const selfReport = new Report({
      reporterId: userId,
      targetType: 'user',
      targetId: userId,
      category: 'harassment',
      reason: 'Attempting self report',
    });
    await expect(selfReport.validate()).rejects.toThrow(/own account/i);

    const validReport = new Report({
      reporterId: userId,
      targetType: 'task',
      targetId: new mongoose.Types.ObjectId(),
      category: 'fraud_scam',
      reason: 'Suspicious off-platform request.',
    });
    await expect(validReport.validate()).resolves.toBeUndefined();
    const reportIndexes = Report.schema.indexes();
    expect(
      reportIndexes.some(
        ([fields, opts]) =>
          fields.reporterId === 1 &&
          fields.targetType === 1 &&
          fields.targetId === 1 &&
          opts.unique === true
      )
    ).toBe(true);

    const announcement = new Announcement({
      title: 'Scheduled Maintenance',
      message: 'We will perform an index upgrade tonight.',
      severity: 'info',
      audience: 'all',
      createdBy: userId,
    });
    await expect(announcement.validate()).resolves.toBeUndefined();

    const settings = new PlatformSettings({});
    await expect(settings.validate()).resolves.toBeUndefined();
    expect(settings.key).toBe('global');
    expect(settings.registrationsEnabled).toBe(true);
    expect(settings.taskPostingEnabled).toBe(true);
    expect(settings.maintenanceMode).toBe(false);

    const auditEntry = new AdminAuditLog({
      adminId: userId,
      adminEmail: 'admin@campuscrew.dev',
      action: 'settings_updated',
      targetType: 'settings',
      targetId: 'global',
      reason: 'Initial verification test',
    });
    await expect(auditEntry.validate()).resolves.toBeUndefined();

    // Existing saved AdminAuditLog cannot be re-saved, updated, or deleted via query/document hooks
    auditEntry.isNew = false;
    await expect(auditEntry.save()).rejects.toThrow(/append-only/i);
    await expect(AdminAuditLog.updateOne({ _id: auditEntry._id }, { reason: 'tamper' })).rejects.toThrow(
      /append-only/i
    );
    await expect(AdminAuditLog.findOneAndUpdate({ _id: auditEntry._id }, { reason: 'tamper' })).rejects.toThrow(
      /append-only/i
    );
    await expect(AdminAuditLog.deleteOne({ _id: auditEntry._id })).rejects.toThrow(/append-only/i);
    await expect(AdminAuditLog.deleteMany({})).rejects.toThrow(/append-only/i);
    await expect(AdminAuditLog.findOneAndDelete({ _id: auditEntry._id })).rejects.toThrow(
      /append-only/i
    );
  });
});

describe('Stage 1 Auth Hardening, Session Revocation & Privilege Escalation Prevention', () => {
  const users = [];

  beforeEach(() => {
    users.length = 0;

    vi.spyOn(User, 'findOne').mockImplementation((query) => {
      const found = users.find((u) => u.email === query.email);
      const doc = found ? makeUserDoc(found) : null;
      return {
        select: async () => doc,
        then: (resolve, reject) => Promise.resolve(doc).then(resolve, reject),
      };
    });

    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      const found = users.find((u) => String(u._id) === String(id));
      return found ? makeUserDoc(found) : null;
    });

    vi.spyOn(User, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = users.findIndex((u) => String(u._id) === String(id));
      if (idx === -1) return null;
      users[idx] = {
        ...users[idx],
        ...(update.$set || {}),
        updatedAt: new Date(),
      };
      return makeUserDoc(users[idx]);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocks public admin registration and ignores privilege/moderation fields in profile updates', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Attacker',
      email: 'attacker@campus.edu',
      password: 'Password@123',
      role: 'admin',
    });
    expect(regRes.status).toBe(400);

    const clientUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Regular Client',
      email: 'client@campus.edu',
      passwordHash: await bcrypt.hash('Password@123', 10),
      role: 'client',
      accountStatus: 'active',
      tokenVersion: 0,
      bio: 'Original bio',
    };
    users.push(clientUser);

    const token = jwt.sign(
      { sub: String(clientUser._id), role: 'client', ver: 0 },
      env.jwtSecret,
      { expiresIn: '1d' }
    );

    const patchRes = await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bio: 'Updated bio',
        role: 'admin',
        accountStatus: 'banned',
        tokenVersion: 99,
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.user.bio).toBe('Updated bio');
    expect(patchRes.body.user.role).toBe('client');
    expect(patchRes.body.user.accountStatus).toBe('active');
    expect(users[0].role).toBe('client');
    expect(users[0].tokenVersion).toBe(0);
  });

  it('rejects banned/suspended logins and auto-lifts expired suspensions on login', async () => {
    const passwordHash = await bcrypt.hash('Password@123', 10);

    users.push(
      {
        _id: new mongoose.Types.ObjectId(),
        name: 'Banned User',
        email: 'banned@campus.edu',
        passwordHash,
        role: 'freelancer',
        accountStatus: 'banned',
        tokenVersion: 0,
      },
      {
        _id: new mongoose.Types.ObjectId(),
        name: 'Suspended User',
        email: 'suspended@campus.edu',
        passwordHash,
        role: 'freelancer',
        accountStatus: 'suspended',
        suspendedUntil: new Date(Date.now() + 3600000),
        tokenVersion: 0,
      },
      {
        _id: new mongoose.Types.ObjectId(),
        name: 'Expired Suspension User',
        email: 'lifted@campus.edu',
        passwordHash,
        role: 'client',
        accountStatus: 'suspended',
        suspendedUntil: new Date(Date.now() - 60000),
        tokenVersion: 1,
      }
    );

    const bannedRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'banned@campus.edu', password: 'Password@123' });
    expect(bannedRes.status).toBe(403);
    expect(bannedRes.body.code).toBe('ACCOUNT_BANNED');

    const suspendedRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'suspended@campus.edu', password: 'Password@123' });
    expect(suspendedRes.status).toBe(403);
    expect(suspendedRes.body.code).toBe('ACCOUNT_SUSPENDED');

    const liftedRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'lifted@campus.edu', password: 'Password@123' });
    expect(liftedRes.status).toBe(200);
    expect(liftedRes.body.user.accountStatus).toBe('active');
    expect(users[2].accountStatus).toBe('active');
    expect(users[2].suspendedUntil).toBeNull();
  });

  it('enforces tokenVersion revocation, legacy token compat, account status, optionalAuth, and requireRole("admin")', async () => {
    const adminUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Admin One',
      email: 'admin@campuscrew.dev',
      role: 'admin',
      accountStatus: 'active',
      tokenVersion: 2,
    };
    const legacyUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Legacy Client',
      email: 'legacy@campus.edu',
      role: 'client',
      accountStatus: 'active',
      // No tokenVersion / accountStatus defaults simulated
    };
    const bannedUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Banned Client',
      email: 'bad@campus.edu',
      role: 'client',
      accountStatus: 'banned',
      tokenVersion: 0,
    };
    users.push(adminUser, legacyUser, bannedUser);

    const runMiddleware = (middleware, headers = {}) =>
      new Promise((resolve) => {
        const req = { headers, cookies: {} };
        const res = {};
        middleware(req, res, (err) => resolve({ err, req }));
      });

    // Stale ver token rejected
    const staleToken = jwt.sign(
      { sub: String(adminUser._id), role: 'admin', ver: 1 },
      env.jwtSecret,
      { expiresIn: '1h' }
    );
    const staleResult = await runMiddleware(requireAuth, {
      authorization: `Bearer ${staleToken}`,
    });
    expect(staleResult.err?.statusCode).toBe(401);
    expect(staleResult.err?.code).toBe('SESSION_REVOKED');

    // Legacy token without ver still passes when user.tokenVersion is 0/undefined
    const legacyToken = jwt.sign(
      { sub: String(legacyUser._id), role: 'client' },
      env.jwtSecret,
      { expiresIn: '1h' }
    );
    const legacyResult = await runMiddleware(requireAuth, {
      authorization: `Bearer ${legacyToken}`,
    });
    expect(legacyResult.err).toBeUndefined();
    expect(legacyResult.req.user.id).toBe(String(legacyUser._id));

    // requireRole('admin') denies client and admits admin
    const deniedAdmin = await runMiddleware(requireRole('admin'));
    expect(deniedAdmin.err?.statusCode).toBe(401);
    const roleCheckClient = await new Promise((resolve) => {
      requireRole('admin')(legacyResult.req, {}, (err) => resolve(err));
    });
    expect(roleCheckClient?.statusCode).toBe(403);

    const validAdminToken = jwt.sign(
      { sub: String(adminUser._id), role: 'admin', ver: 2 },
      env.jwtSecret,
      { expiresIn: '1h' }
    );
    const validAdminAuth = await runMiddleware(requireAuth, {
      authorization: `Bearer ${validAdminToken}`,
    });
    expect(validAdminAuth.err).toBeUndefined();
    const roleCheckAdmin = await new Promise((resolve) => {
      requireRole('admin')(validAdminAuth.req, {}, (err) => resolve(err));
    });
    expect(roleCheckAdmin).toBeUndefined();

    // optionalAuth downgrades banned/revoked token to req.user = null
    const bannedToken = jwt.sign(
      { sub: String(bannedUser._id), role: 'client', ver: 0 },
      env.jwtSecret,
      { expiresIn: '1h' }
    );
    const optBanned = await runMiddleware(optionalAuth, {
      authorization: `Bearer ${bannedToken}`,
    });
    expect(optBanned.err).toBeUndefined();
    expect(optBanned.req.user).toBeNull();
  });
});

describe('Stage 1 Socket.IO Session Enforcement & Provisioning / Migration Safety', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects banned or stale-token Socket.IO connections and disconnects active sockets on revocation', async () => {
    const activeUser = {
      _id: new mongoose.Types.ObjectId(),
      role: 'freelancer',
      accountStatus: 'active',
      tokenVersion: 1,
    };
    const bannedUser = {
      _id: new mongoose.Types.ObjectId(),
      role: 'client',
      accountStatus: 'banned',
      tokenVersion: 0,
    };

    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      if (String(id) === String(activeUser._id)) return makeUserDoc(activeUser);
      if (String(id) === String(bannedUser._id)) return makeUserDoc(bannedUser);
      return null;
    });

    const server = http.createServer(app);
    const io = initSocketServer(server);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const bannedToken = jwt.sign(
        { sub: String(bannedUser._id), role: 'client', ver: 0 },
        env.jwtSecret,
        { expiresIn: '1h' }
      );
      const bannedErr = await new Promise((resolve) => {
        const s = ioc(baseUrl, { auth: { token: bannedToken }, reconnection: false });
        s.on('connect_error', (err) => {
          s.close();
          resolve(err.message);
        });
      });
      expect(bannedErr).toMatch(/banned/i);

      const staleToken = jwt.sign(
        { sub: String(activeUser._id), role: 'freelancer', ver: 0 },
        env.jwtSecret,
        { expiresIn: '1h' }
      );
      const staleErr = await new Promise((resolve) => {
        const s = ioc(baseUrl, { auth: { token: staleToken }, reconnection: false });
        s.on('connect_error', (err) => {
          s.close();
          resolve(err.message);
        });
      });
      expect(staleErr).toMatch(/invalidated|revoked/i);

      const validToken = jwt.sign(
        { sub: String(activeUser._id), role: 'freelancer', ver: 1 },
        env.jwtSecret,
        { expiresIn: '1h' }
      );

      const socket = ioc(baseUrl, { auth: { token: validToken }, reconnection: false });
      await new Promise((resolve, reject) => {
        socket.on('connect', resolve);
        socket.on('connect_error', reject);
      });

      const disconnectedPromise = new Promise((resolve) => {
        socket.on('disconnect', (reason) => resolve(reason));
      });
      disconnectUserSockets(String(activeUser._id));
      const reason = await disconnectedPromise;
      expect(reason).toBeTruthy();
      socket.close();
    } finally {
      await new Promise((resolve) => io.close(resolve));
    }
  });

  it('provisions admin accounts safely via env vars without exposing secrets and audits creation', async () => {
    const store = [];
    const logs = [];

    vi.spyOn(User, 'findOne').mockImplementation((query) => {
      const found = store.find((u) => u.email === query.email);
      const doc = found ? makeUserDoc(found) : null;
      return {
        select: async () => doc,
      };
    });
    vi.spyOn(User, 'create').mockImplementation(async (data) => {
      const created = { _id: new mongoose.Types.ObjectId(), ...data };
      store.push(created);
      return makeUserDoc(created);
    });
    vi.spyOn(AdminAuditLog, 'create').mockImplementation(async (entry) => {
      logs.push(entry);
      return entry;
    });

    await expect(
      provisionAdminFromEnv({ email: 'bad-email', password: 'StrongPassword#123' })
    ).rejects.toThrow(/ADMIN_EMAIL/i);

    await expect(
      provisionAdminFromEnv({ email: 'ops@campuscrew.dev', password: 'short' })
    ).rejects.toThrow(/12 characters/i);

    const logger = { log: vi.fn() };
    const first = await provisionAdminFromEnv({
      email: 'ops@campuscrew.dev',
      password: 'VerySecureAdminPassword#2026',
      name: 'Ops Admin',
      logger,
    });
    expect(first.status).toBe('created');
    expect(store).toHaveLength(1);
    expect(store[0].role).toBe('admin');
    expect(await bcrypt.compare('VerySecureAdminPassword#2026', store[0].passwordHash)).toBe(true);
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe('admin_provisioned');
    expect(logger.log.mock.calls.flat().join(' ')).not.toContain('VerySecureAdminPassword#2026');

    const second = await provisionAdminFromEnv({
      email: 'ops@campuscrew.dev',
      password: 'VerySecureAdminPassword#2026',
      logger,
    });
    expect(second.status).toBe('unchanged');
  });

  it('reports pre-migration index state and duplicate/orphan conflicts cleanly in dry-run check', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);

    const mockReviewsCollection = {
      indexes: async () => [{ name: 'orderId_1', key: { orderId: 1 }, unique: true }],
      countDocuments: async () => 5,
      aggregate: (pipeline) => ({
        toArray: async () => {
          const stage = JSON.stringify(pipeline);
          if (stage.includes('effectiveReviewerId')) {
            return [{ _id: { orderId: 'o1', reviewerId: 'u1' }, count: 2, reviewIds: ['r1', 'r2'] }];
          }
          if (stage.includes('effectiveReviewerRole')) {
            return [];
          }
          return [{ _id: 'r3', orderId: 'missing-order' }];
        },
      }),
    };
    const mockOrdersCollection = {
      indexes: async () => [{ name: '_id_', key: { _id: 1 }, unique: false }],
      countDocuments: async () => 4,
    };
    const mockUsersCollection = {
      indexes: async () => [{ name: 'email_1', key: { email: 1 }, unique: true }],
      countDocuments: async () => 10,
    };

    vi.spyOn(mongoose.connection, 'collection').mockImplementation((name) => {
      if (name === 'reviews') return mockReviewsCollection;
      if (name === 'orders') return mockOrdersCollection;
      if (name === 'users') return mockUsersCollection;
      throw new Error(`Unexpected collection ${name}`);
    });

    const precheck = await inspectPreMigrationState();
    expect(precheck.skipped).toBe(false);
    expect(precheck.indexes.reviews[0].name).toBe('orderId_1');
    expect(precheck.counts).toEqual({ totalReviews: 5, totalCompletedOrders: 4, totalUsers: 10 });
    expect(precheck.conflicts.duplicateOrderReviewerPairsCount).toBe(1);
    expect(precheck.conflicts.orphanReviewsCount).toBe(1);
    expect(precheck.conflicts.hasConflicts).toBe(true);
  });
});
