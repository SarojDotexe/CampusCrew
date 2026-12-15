import crypto from 'node:crypto';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { User } from '../src/models/User.js';

function makeUserFindOneChain(docOrError, isError = false) {
  const chain = {
    select() {
      return chain;
    },
    lean() {
      if (isError) {
        return Promise.reject(docOrError);
      }
      return Promise.resolve(docOrError);
    },
  };
  return chain;
}

describe('Temporary Read-Only Admin Verification Endpoint (/api/health/admin-verify)', () => {
  const originalSecret = process.env.ADMIN_VERIFY_SECRET;
  const generatedSecret = crypto.randomBytes(24).toString('hex'); // 48 chars

  beforeEach(() => {
    process.env.ADMIN_VERIFY_SECRET = generatedSecret;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalSecret === undefined) {
      delete process.env.ADMIN_VERIFY_SECRET;
    } else {
      process.env.ADMIN_VERIFY_SECRET = originalSecret;
    }
  });

  it('fails closed with 404 and Cache-Control: no-store when ADMIN_VERIFY_SECRET is missing or too short', async () => {
    delete process.env.ADMIN_VERIFY_SECRET;
    const missingEnvRes = await request(app)
      .get('/api/health/admin-verify')
      .set('x-admin-verify-secret', generatedSecret);
    expect(missingEnvRes.status).toBe(404);
    expect(missingEnvRes.headers['cache-control']).toBe('no-store');

    process.env.ADMIN_VERIFY_SECRET = 'too-short-secret';
    const shortEnvRes = await request(app)
      .get('/api/health/admin-verify')
      .set('x-admin-verify-secret', 'too-short-secret');
    expect(shortEnvRes.status).toBe(404);
    expect(shortEnvRes.headers['cache-control']).toBe('no-store');
  });

  it('rejects missing header secret with 401 and Cache-Control: no-store', async () => {
    const findSpy = vi.spyOn(User, 'findOne');
    const res = await request(app).get('/api/health/admin-verify');

    expect(res.status).toBe(401);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(findSpy).not.toHaveBeenCalled();
  });

  it('rejects incorrect header secret with 401 and Cache-Control: no-store', async () => {
    const findSpy = vi.spyOn(User, 'findOne');
    const res = await request(app)
      .get('/api/health/admin-verify')
      .set('x-admin-verify-secret', 'wrong-secret-00000000000000000000000000000000');

    expect(res.status).toBe(401);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(findSpy).not.toHaveBeenCalled();
  });

  it('returns minimal exists/role/accountStatus payload when admin@saroj38.com exists', async () => {
    const findSpy = vi.spyOn(User, 'findOne').mockImplementation(() =>
      makeUserFindOneChain({
        role: 'admin',
        accountStatus: 'active',
      })
    );

    const res = await request(app)
      .get('/api/health/admin-verify')
      .set('x-admin-verify-secret', generatedSecret);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(findSpy).toHaveBeenCalledWith({ email: 'admin@saroj38.com' });
    expect(res.body).toEqual({
      success: true,
      exists: true,
      role: 'admin',
      accountStatus: 'active',
    });
  });

  it('returns exists: false when admin@saroj38.com does not exist', async () => {
    vi.spyOn(User, 'findOne').mockImplementation(() => makeUserFindOneChain(null));

    const res = await request(app)
      .get('/api/health/admin-verify')
      .set('x-admin-verify-secret', generatedSecret);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({
      success: true,
      exists: false,
      role: null,
      accountStatus: null,
    });
  });

  it('handles database errors safely without leaking URI or sensitive internals', async () => {
    vi.spyOn(User, 'findOne').mockImplementation(() =>
      makeUserFindOneChain(
        new Error('mongodb+srv://leakeduser:leakedpass@cluster0.mongodb.net failed'),
        true
      )
    );

    const res = await request(app)
      .get('/api/health/admin-verify')
      .set('x-admin-verify-secret', generatedSecret);

    expect(res.status).toBe(500);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({
      success: false,
      message: 'Database verification query failed.',
    });
    expect(JSON.stringify(res.body)).not.toContain('mongodb+srv://');
    expect(JSON.stringify(res.body)).not.toContain('leakedpass');
  });
});
