import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { Conversation } from '../src/models/Conversation.js';
import { Message } from '../src/models/Message.js';
import { User } from '../src/models/User.js';
import {
  buildContentDispositionHeader,
  ensureFilenameWithExtension,
  resolveAttachmentMimeType,
  sanitizeDownloadFilename,
  sanitizeUploadFilenameOverride,
} from '../src/utils/attachmentFilename.js';

function makeDoc(record) {
  return {
    ...record,
    toObject() {
      return { ...record };
    },
  };
}

function binaryParser(res, callback) {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}

describe('Attachment filename & MIME helpers', () => {
  it('sanitizes unsafe path and header characters while preserving readable names', () => {
    expect(sanitizeDownloadFilename('../../notes/Lab Report (Final).pdf')).toBe(
      'Lab Report (Final).pdf'
    );
    expect(sanitizeDownloadFilename('a"b\r\nc:d?.docx')).toBe('a_b c_d_.docx');
  });

  it('builds Cloudinary filename_override keeping extension for raw files and omitting it for images', () => {
    expect(sanitizeUploadFilenameOverride('Assignment #1 (Final).pdf', false)).toBe(
      'Assignment_1_Final.pdf'
    );
    expect(sanitizeUploadFilenameOverride('Budget 2026.xlsx', false)).toBe('Budget_2026.xlsx');
    expect(sanitizeUploadFilenameOverride('preview shot.png', true)).toBe('preview_shot');
  });

  it('resolves accurate MIME types for PDF, images, DOCX, XLSX and falls back from octet-stream', () => {
    expect(resolveAttachmentMimeType('file.pdf', 'application/octet-stream', 'application/octet-stream')).toBe(
      'application/pdf'
    );
    expect(resolveAttachmentMimeType('sheet.xlsx', '', 'application/octet-stream')).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    expect(resolveAttachmentMimeType('doc.docx', '', '')).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    expect(resolveAttachmentMimeType('photo.jpg', '', '')).toBe('image/jpeg');
    expect(resolveAttachmentMimeType('photo.png', '', '')).toBe('image/png');
  });

  it('ensures missing extensions are restored from MIME type or URL without double-appending', () => {
    expect(
      ensureFilenameWithExtension(
        'file_c7g14w',
        'application/pdf',
        'https://res.cloudinary.com/demo/raw/upload/v1/file_c7g14w'
      )
    ).toBe('file_c7g14w.pdf');
    expect(ensureFilenameWithExtension('report.pdf', 'application/pdf', '')).toBe('report.pdf');
    expect(
      ensureFilenameWithExtension(
        'report',
        'application/octet-stream',
        'https://res.cloudinary.com/demo/raw/upload/v1/report.xlsx'
      )
    ).toBe('report.xlsx');
  });

  it('formats RFC 5987 Content-Disposition header for spaces and Unicode filenames', () => {
    const header = buildContentDispositionHeader('Résumé Notes #1.pdf');
    expect(header).toContain('attachment; filename="Resume Notes #1.pdf";');
    expect(header).toContain("filename*=UTF-8''R%C3%A9sum%C3%A9%20Notes%20%231.pdf");
  });
});

describe('Chat attachment download endpoint & CORS', () => {
  let sender;
  let receiver;
  let outsider;
  let receiverToken;
  let outsiderToken;
  let convId;
  let msgId;
  let originalFetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    sender = { _id: new mongoose.Types.ObjectId(), name: 'Sender', role: 'client', accountStatus: 'active' };
    receiver = { _id: new mongoose.Types.ObjectId(), name: 'Receiver', role: 'freelancer', accountStatus: 'active' };
    outsider = { _id: new mongoose.Types.ObjectId(), name: 'Outsider', role: 'freelancer', accountStatus: 'active' };

    receiverToken = jwt.sign({ sub: String(receiver._id), role: receiver.role }, env.jwtSecret, { expiresIn: '1d' });
    outsiderToken = jwt.sign({ sub: String(outsider._id), role: outsider.role }, env.jwtSecret, { expiresIn: '1d' });

    const users = [sender, receiver, outsider];
    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      const found = users.find((u) => String(u._id) === String(id));
      return found ? { ...found } : null;
    });

    convId = new mongoose.Types.ObjectId();
    msgId = new mongoose.Types.ObjectId();

    const convRec = {
      _id: convId,
      participants: [sender._id, receiver._id],
    };
    vi.spyOn(Conversation, 'findById').mockImplementation(async (id) =>
      String(id) === String(convId) ? makeDoc(convRec) : null
    );
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('exposes Content-Disposition and Content-Type headers via CORS for allowed origins', async () => {
    const allowedOrigin = env.allowedOrigins[0];
    const res = await request(app)
      .get('/api/health')
      .set('Origin', allowedOrigin);

    expect(res.headers['access-control-expose-headers']).toContain('Content-Disposition');
    expect(res.headers['access-control-expose-headers']).toContain('Content-Type');
  });

  it('rejects unauthenticated (401) and non-participant (403) download requests', async () => {
    const msgRec = {
      _id: msgId,
      conversationId: convId,
      senderId: sender._id,
      receiverId: receiver._id,
      attachments: [
        {
          url: 'https://res.cloudinary.com/demo/raw/upload/v1/file_c7g14w',
          fileName: 'Syllabus Final.pdf',
          mimeType: 'application/pdf',
        },
      ],
    };
    vi.spyOn(Message, 'findById').mockImplementation(async () => makeDoc(msgRec));

    const unauth = await request(app).get(
      `/api/messages/${convId}/attachments/${msgId}/0/download`
    );
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .get(`/api/messages/${convId}/attachments/${msgId}/0/download`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(forbidden.status).toBe(403);
  });

  it('streams exact binary PDF bytes with original filename, RFC 5987 header, and accurate Content-Type', async () => {
    const pdfBytes = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x00, 0xff, 0x25, 0x25, 0x45, 0x4f, 0x46]);
    const msgRec = {
      _id: msgId,
      conversationId: convId,
      senderId: sender._id,
      receiverId: receiver._id,
      attachments: [
        {
          url: 'https://res.cloudinary.com/demo/raw/upload/v1/campuscrew/messages/u1/file_c7g14w',
          fileName: 'Semester Notes (Final).pdf',
          mimeType: 'application/octet-stream',
        },
      ],
    };
    vi.spyOn(Message, 'findById').mockImplementation(async () => makeDoc(msgRec));

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/octet-stream' },
      arrayBuffer: async () => pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength),
    });

    const res = await request(app)
      .get(`/api/messages/${convId}/attachments/${msgId}/0/download`)
      .set('Authorization', `Bearer ${receiverToken}`)
      .buffer(true)
      .parse(binaryParser);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain('filename="Semester Notes (Final).pdf"');
    expect(res.headers['content-disposition']).toContain("filename*=UTF-8''Semester%20Notes%20%28Final%29.pdf");
    expect(res.headers['content-length']).toBe(String(pdfBytes.length));
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(Buffer.compare(res.body, pdfBytes)).toBe(0);
  });

  it('restores missing .pdf extension when legacy DB record has extensionless filename', async () => {
    const pdfBytes = Buffer.from('%PDF-1.4 legacy');
    const msgRec = {
      _id: msgId,
      conversationId: convId,
      senderId: sender._id,
      receiverId: receiver._id,
      attachments: [
        {
          url: 'https://res.cloudinary.com/demo/raw/upload/v1/file_c7g14w',
          fileName: 'file_c7g14w',
          mimeType: 'application/pdf',
        },
      ],
    };
    vi.spyOn(Message, 'findById').mockImplementation(async () => makeDoc(msgRec));

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/octet-stream' },
      arrayBuffer: async () => pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength),
    });

    const res = await request(app)
      .get(`/api/messages/${convId}/attachments/${msgId}/0/download`)
      .set('Authorization', `Bearer ${receiverToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain('filename="file_c7g14w.pdf"');
  });

  it('rejects HTML error pages or empty bodies returned from upstream storage', async () => {
    const msgRec = {
      _id: msgId,
      conversationId: convId,
      senderId: sender._id,
      receiverId: receiver._id,
      attachments: [
        {
          url: 'https://res.cloudinary.com/demo/raw/upload/v1/file_c7g14w',
          fileName: 'report.pdf',
          mimeType: 'application/pdf',
        },
      ],
    };
    vi.spyOn(Message, 'findById').mockImplementation(async () => makeDoc(msgRec));

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'text/html; charset=utf-8' },
      arrayBuffer: async () => new TextEncoder().encode('<html>Error</html>').buffer,
    });

    const htmlErr = await request(app)
      .get(`/api/messages/${convId}/attachments/${msgId}/0/download`)
      .set('Authorization', `Bearer ${receiverToken}`);
    expect(htmlErr.status).toBe(502);
    expect(htmlErr.body.code).toBe('UPSTREAM_FETCH_ERROR');

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/pdf' },
      arrayBuffer: async () => new ArrayBuffer(0),
    });

    const emptyErr = await request(app)
      .get(`/api/messages/${convId}/attachments/${msgId}/0/download`)
      .set('Authorization', `Bearer ${receiverToken}`);
    expect(emptyErr.status).toBe(502);
    expect(emptyErr.body.code).toBe('UPSTREAM_FETCH_ERROR');
  });
});
