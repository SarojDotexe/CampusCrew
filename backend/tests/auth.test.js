import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';
import { User } from '../src/models/User.js';

// In-memory store backing User model calls so Supertest runs fast without live Atlas URI
const inMemoryUsers = [];

function makeDoc(record) {
  return {
    ...record,
    toObject() {
      return { ...this };
    },
  };
}

describe('Auth & Authorization APIs (Phase 4)', () => {
  beforeEach(() => {
    inMemoryUsers.length = 0;

    vi.spyOn(User, 'findOne').mockImplementation((query) => {
      const found = inMemoryUsers.find((u) => u.email === query.email);
      const result = found ? makeDoc(found) : null;
      return {
        select: async () => result,
        then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
      };
    });

    vi.spyOn(User, 'create').mockImplementation(async (data) => {
      const created = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        rating: { average: 0, count: 0 },
        completedJobs: 0,
        portfolio: [],
        profilePicture: { url: '', publicId: '' },
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      inMemoryUsers.push(created);
      return makeDoc(created);
    });

    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      const found = inMemoryUsers.find((u) => String(u._id) === String(id));
      return found ? makeDoc(found) : null;
    });

    vi.spyOn(User, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = inMemoryUsers.findIndex((u) => String(u._id) === String(id));
      if (idx === -1) return null;
      inMemoryUsers[idx] = {
        ...inMemoryUsers[idx],
        ...(update.$set || {}),
        updatedAt: new Date(),
      };
      return makeDoc(inMemoryUsers[idx]);
    });
  });

  it('registers a client, hashes password with bcrypt, sets HttpOnly cookie, and hides passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Rohan Chatterjee',
      email: 'rohan@campus.edu',
      password: 'Password@123',
      role: 'client',
      collegeName: 'Techno India University',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.user.email).toBe('rohan@campus.edu');
    expect(res.body.user.role).toBe('client');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.token).toBeTruthy();

    const setCookie = res.headers['set-cookie']?.[0] || '';
    expect(setCookie).toContain('campuscrew_token=');
    expect(setCookie).toContain('HttpOnly');

    // Stored hash must not match plain text and must verify via bcrypt.compare
    const stored = inMemoryUsers[0];
    expect(stored.passwordHash).not.toBe('Password@123');
    expect(await bcrypt.compare('Password@123', stored.passwordHash)).toBe(true);
  });

  it('rejects incomplete freelancer registration via Zod validation', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Ananya Roy',
      email: 'ananya@campus.edu',
      password: 'Password@123',
      role: 'freelancer',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('registers a valid freelancer and prevents duplicate email registration', async () => {
    const payload = {
      name: 'Ananya Roy',
      email: 'ananya@campus.edu',
      password: 'Password@123',
      role: 'freelancer',
      collegeName: 'Techno India University',
      programEnrolled: 'B.Tech CSE',
      academicYear: '3rd Year',
      skills: ['React', 'Lab Copies'],
      bio: 'Building clean student web apps and handwritten practical lab copies.',
    };

    const first = await request(app).post('/api/auth/register').send(payload);
    expect(first.status).toBe(201);
    expect(first.body.user.role).toBe('freelancer');

    const duplicate = await request(app).post('/api/auth/register').send(payload);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe('EMAIL_EXISTS');
  });

  it('logs in with valid credentials and rejects invalid password with 401', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Rohan Chatterjee',
      email: 'rohan@campus.edu',
      password: 'Password@123',
      role: 'client',
    });

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'rohan@campus.edu',
      password: 'WrongPassword',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.code).toBe('INVALID_CREDENTIALS');

    const goodLogin = await request(app).post('/api/auth/login').send({
      email: 'rohan@campus.edu',
      password: 'Password@123',
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.user.email).toBe('rohan@campus.edu');
    expect(goodLogin.headers['set-cookie']?.[0]).toContain('campuscrew_token=');
  });

  it('authenticates /api/auth/me via HttpOnly cookie or Bearer token and rejects unauthenticated requests', async () => {
    const guestRes = await request(app).get('/api/auth/me');
    expect(guestRes.status).toBe(401);

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Rohan Chatterjee',
      email: 'rohan@campus.edu',
      password: 'Password@123',
      role: 'client',
    });

    const cookie = regRes.headers['set-cookie'][0];
    const cookieMe = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(cookieMe.status).toBe(200);
    expect(cookieMe.body.user.email).toBe('rohan@campus.edu');

    const bearerMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${regRes.body.token}`);
    expect(bearerMe.status).toBe(200);
    expect(bearerMe.body.user.email).toBe('rohan@campus.edu');
  });

  it('enforces requireRole middleware and prevents role mass-assignment on profile update', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Rohan Chatterjee',
      email: 'rohan@campus.edu',
      password: 'Password@123',
      role: 'client',
    });

    // Attempt to escalate role via PATCH /api/auth/profile
    const updateRes = await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${regRes.body.token}`)
      .send({
        name: 'Rohan Updated',
        role: 'freelancer',
        completedJobs: 99,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.user.name).toBe('Rohan Updated');
    expect(updateRes.body.user.role).toBe('client');
    expect(updateRes.body.user.completedJobs).toBe(0);

    // Direct unit check on requireRole
    const req = { user: { id: '1', role: 'client' } };
    const next = vi.fn();
    requireRole('freelancer')(req, {}, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403, code: 'FORBIDDEN' }));
    expect(typeof requireAuth).toBe('function');
  });

  it('clears auth cookie on POST /api/auth/logout', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.headers['set-cookie']?.[0]).toContain('campuscrew_token=;');
  });

  it('persists chat safety acknowledgement per authenticated user and hides it from public profiles', async () => {
    const unauthRes = await request(app).post('/api/auth/chat-safety-ack');
    expect(unauthRes.status).toBe(401);

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Safety Tester',
      email: 'safety@campus.edu',
      password: 'Password@123',
      role: 'client',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.user.hasAcknowledgedChatSafety).toBe(false);

    const ackRes = await request(app)
      .post('/api/auth/chat-safety-ack')
      .set('Authorization', `Bearer ${regRes.body.token}`);
    expect(ackRes.status).toBe(200);
    expect(ackRes.body.user.hasAcknowledgedChatSafety).toBe(true);
    expect(ackRes.body.user.chatSafetyAcknowledgedAt).toBeTruthy();

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${regRes.body.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.hasAcknowledgedChatSafety).toBe(true);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'safety@campus.edu',
      password: 'Password@123',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.hasAcknowledgedChatSafety).toBe(true);

    const publicRes = await request(app).get(`/api/freelancers/users/${regRes.body.user.id}`);
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.user.hasAcknowledgedChatSafety).toBeUndefined();
    expect(publicRes.body.user.chatSafetyAcknowledgedAt).toBeUndefined();
  });
});
