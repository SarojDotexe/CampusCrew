import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { cloudinary } from '../src/config/cloudinary.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.js';

describe('Cloud File Uploads (Phase 8)', () => {
  let student;
  let token;
  let capturedUploadOptions;

  beforeEach(() => {
    capturedUploadOptions = [];
    student = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Ananya Roy',
      role: 'freelancer',
    };
    token = jwt.sign({ sub: String(student._id), role: student.role }, env.jwtSecret, {
      expiresIn: '1d',
    });

    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      return String(id) === String(student._id) ? student : null;
    });

    vi.spyOn(cloudinary.uploader, 'upload_stream').mockImplementation((options, callback) => {
      capturedUploadOptions.push(options);
      const stream = new PassThrough();
      stream.on('finish', () => {
        callback(null, {
          secure_url: `https://res.cloudinary.com/campuscrew-demo/${options.resource_type}/upload/v1/${options.folder}/${options.filename_override || 'sample'}`,
          public_id: `${options.folder}/${options.filename_override || 'sample'}`,
        });
      });
      return stream;
    });
  });

  it('rejects unauthenticated upload requests with 401', async () => {
    const res = await request(app)
      .post('/api/uploads')
      .attach('files', Buffer.from('hello pdf'), {
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      });
    expect(res.status).toBe(401);
  });

  it('rejects unsupported or dangerous file types such as HTML/SVG', async () => {
    const res = await request(app)
      .post('/api/uploads')
      .set('Authorization', `Bearer ${token}`)
      .attach('files', Buffer.from('<script>alert(1)</script>'), {
        filename: 'evil.html',
        contentType: 'text/html',
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_FILE_TYPE');
  });

  it('rejects files larger than 5 MB with FILE_TOO_LARGE', async () => {
    const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024, 'a');
    const res = await request(app)
      .post('/api/uploads')
      .set('Authorization', `Bearer ${token}`)
      .attach('files', oversizedBuffer, {
        filename: 'huge.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('FILE_TOO_LARGE');
  });

  it('uploads valid PDF and PNG files via memory buffer to Cloudinary', async () => {
    const res = await request(app)
      .post('/api/uploads?purpose=deliverables')
      .set('Authorization', `Bearer ${token}`)
      .attach('files', Buffer.from('%PDF-1.4 demo'), {
        filename: 'eg-sheet-2.pdf',
        contentType: 'application/pdf',
      })
      .attach('files', Buffer.from('fake-png-bytes'), {
        filename: 'sketch.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.files).toHaveLength(2);
    expect(res.body.files[0]).toMatchObject({
      fileName: 'eg-sheet-2.pdf',
      mimeType: 'application/pdf',
    });
    expect(res.body.files[0].url).toContain(`campuscrew/deliverables/${student._id}`);
    expect(res.body.files[1].url).toContain('/image/upload/');
    expect(capturedUploadOptions[0]).toMatchObject({
      resource_type: 'raw',
      use_filename: true,
      unique_filename: true,
      filename_override: 'eg-sheet-2.pdf',
    });
    expect(capturedUploadOptions[1]).toMatchObject({
      resource_type: 'image',
      use_filename: true,
      unique_filename: true,
      filename_override: 'sketch',
    });
  });

  it('accepts XLSX uploads and preserves extension and MIME metadata', async () => {
    const xlsxMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const res = await request(app)
      .post('/api/uploads?purpose=messages')
      .set('Authorization', `Bearer ${token}`)
      .attach('files', Buffer.from('PK\x03\x04fake-xlsx'), {
        filename: 'Expense Sheet.xlsx',
        contentType: xlsxMime,
      });

    expect(res.status).toBe(201);
    expect(res.body.files[0]).toMatchObject({
      fileName: 'Expense Sheet.xlsx',
      mimeType: xlsxMime,
    });
    expect(capturedUploadOptions[0]).toMatchObject({
      resource_type: 'raw',
      filename_override: 'Expense_Sheet.xlsx',
    });
  });
});
