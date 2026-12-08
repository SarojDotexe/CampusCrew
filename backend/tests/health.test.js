import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('CampusCrew Backend Foundation (Phase 2)', () => {
  it('GET /api/health returns 200 OK with service metadata', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('campuscrew-api');
    expect(res.body.currency).toBe('INR');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('GET / returns API discovery payload', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('CampusCrew API');
    expect(res.body.health).toBe('/api/health');
  });

  it('allows configured Vercel frontend origin via CORS', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://frontend-sepia-five-22.vercel.app');

    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe(
      'https://frontend-sepia-five-22.vercel.app'
    );
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('blocks unauthorized origins via CORS', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-example.com');

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('CORS_ERROR');
  });

  it('returns structured 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});
