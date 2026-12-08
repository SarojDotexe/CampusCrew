import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { sanitizeRequestInput } from '../src/middleware/sanitize.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.js';

describe('Security Controls & Input Sanitization (Phase 12)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('strips MongoDB operator keys ($...) and prototype-pollution keys from body, query, and params', () => {
    const req = {
      body: JSON.parse(
        '{"email":{"$ne":null},"nested":{"a.b":1,"$where":"sleep(1000)"},"__proto__":{"polluted":true},"constructor":{"bad":1},"safe":"ok"}'
      ),
      query: { search: 'cad', $gt: '100', 'user.role': 'admin' },
      params: { id: '123', $regex: '.*' },
    };

    sanitizeRequestInput(req, {}, () => {});

    expect(req.body.safe).toBe('ok');
    expect(req.body.email).toEqual({});
    expect(req.body.nested).toEqual({});
    expect(Object.prototype.hasOwnProperty.call(req.body, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(req.body, 'constructor')).toBe(false);
    expect(req.query).toEqual({ search: 'cad' });
    expect(req.params).toEqual({ id: '123' });
  });

  it('sanitizes NoSQL operator payloads on /api/auth/login before validation/DB lookup', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: { $ne: '' },
        password: { $gt: '' },
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('blocks javascript: and data: URI XSS payloads in task attachments', async () => {
    const clientId = new mongoose.Types.ObjectId();
    vi.spyOn(User, 'findById').mockResolvedValue({
      _id: clientId,
      role: 'client',
      fullName: 'Client Student',
      email: 'client@campus.edu',
      toObject() {
        return this;
      },
    });

    const token = jwt.sign({ sub: String(clientId), role: 'client' }, env.jwtSecret, {
      expiresIn: '1h',
    });

    const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Engineering Drawing Sheet Assistance',
        description: 'Need accurate CAD projection sheets for module 2 submission.',
        category: 'Engineering Drawing / CAD',
        requiredSkills: ['AutoCAD'],
        budget: 500,
        deadline: futureDate,
        attachments: [
          {
            url: 'javascript:alert(document.cookie)',
            fileName: 'xss.pdf',
          },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects forged or invalid JWT tokens with 401 INVALID_TOKEN', async () => {
    const forgedToken = jwt.sign(
      { sub: String(new mongoose.Types.ObjectId()), role: 'freelancer' },
      'wrong_signing_secret_key'
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${forgedToken}`);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('INVALID_TOKEN');
  });

  it('sets Helmet security headers and RateLimit headers on API responses', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['ratelimit-limit']).toBeDefined();
    expect(res.headers['ratelimit-remaining']).toBeDefined();
  });

  it('rejects oversized JSON payloads above 100kb limit', async () => {
    const oversizedPayload = {
      email: 'student@campus.edu',
      password: 'a'.repeat(150 * 1024),
    };

    const res = await request(app).post('/api/auth/login').send(oversizedPayload);

    expect(res.status).toBe(413);
    expect(res.body.success).toBe(false);
  });

  it('hides internal error messages and stack traces in production error responses', () => {
    const originalProd = env.isProduction;
    env.isProduction = true;

    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    const res = { status, json };

    try {
      errorHandler(new Error('Database connection string leaked here'), {}, res, () => {});
      expect(status).toHaveBeenCalledWith(500);
      expect(json).toHaveBeenCalledWith({
        success: false,
        message: 'An internal server error occurred.',
        code: 'INTERNAL_ERROR',
      });
    } finally {
      env.isProduction = originalProd;
    }
  });
});
