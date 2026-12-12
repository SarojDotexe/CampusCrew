import http from 'node:http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { io as createSocketClient } from 'socket.io-client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { Conversation } from '../src/models/Conversation.js';
import { Message } from '../src/models/Message.js';
import { Order } from '../src/models/Order.js';
import { Proposal } from '../src/models/Proposal.js';
import { Task } from '../src/models/Task.js';
import { User } from '../src/models/User.js';
import { initSocketServer } from '../src/socket/index.js';

function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: '1d' });
}

function makeDoc(record) {
  return {
    ...record,
    async populate() {
      return this;
    },
    toObject() {
      return { ...this };
    },
  };
}

describe('CampusCrew Enhancements (Profile Images, Physical Tasks, Unread, Attachments, Socket.IO)', () => {
  let clientUser;
  let freelancerUser;
  let otherFreelancer;
  let clientToken;
  let freelancerToken;
  let otherToken;

  beforeEach(() => {
    vi.restoreAllMocks();

    clientUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Rohan Sharma',
      email: 'rohan@campus.edu',
      role: 'client',
      collegeName: 'IIT Delhi',
      profilePicture: { url: '', publicId: '' },
      skills: [],
    };
    freelancerUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Ananya Verma',
      email: 'ananya@campus.edu',
      role: 'freelancer',
      collegeName: 'NIT Trichy',
      programEnrolled: 'B.Tech CSE',
      academicYear: '3rd Year',
      skills: ['CAD', 'Handwriting'],
      profilePicture: { url: '', publicId: '' },
      rating: { average: 4.9, count: 2 },
      completedJobs: 3,
    };
    otherFreelancer = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Vikram Singh',
      email: 'vikram@campus.edu',
      role: 'freelancer',
      collegeName: 'BITS Pilani',
      profilePicture: { url: '', publicId: '' },
    };

    clientToken = signToken(clientUser);
    freelancerToken = signToken(freelancerUser);
    otherToken = signToken(otherFreelancer);

    const users = [clientUser, freelancerUser, otherFreelancer];
    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      const found = users.find((u) => String(u._id) === String(id));
      return found ? makeDoc(found) : null;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('allows both client and freelancer to update profilePicture while preserving profile info and rejecting XSS URLs', async () => {
    vi.spyOn(User, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const target =
        String(id) === String(clientUser._id)
          ? clientUser
          : String(id) === String(freelancerUser._id)
            ? freelancerUser
            : null;
      if (!target) return null;
      Object.assign(target, update.$set || {});
      return makeDoc(target);
    });

    const clientRes = await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        profilePicture: {
          url: 'https://res.cloudinary.com/demo/image/upload/v1/client_avatar.png',
          publicId: 'campuscrew/avatars/client_1',
        },
      });

    expect(clientRes.status).toBe(200);
    expect(clientRes.body.user.avatar).toBe(
      'https://res.cloudinary.com/demo/image/upload/v1/client_avatar.png'
    );
    expect(clientRes.body.user.college).toBe('IIT Delhi');

    const badRes = await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        profilePicture: {
          url: 'javascript:alert(1)',
          publicId: 'bad',
        },
      });

    expect(badRes.status).toBe(400);
    expect(badRes.body.code).toBe('VALIDATION_ERROR');
  });

  it('validates physical task pickup fields and restricts pickupPoint visibility to client and accepted freelancer only', async () => {
    const tasks = [];
    const orders = [];
    const futureDate = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();

    vi.spyOn(Task, 'create').mockImplementation(async (data) => {
      const created = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        proposalCount: 0,
        acceptedProposalId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      tasks.push(created);
      return makeDoc(created);
    });

    vi.spyOn(Task, 'findById').mockImplementation((id) => {
      const found = tasks.find((t) => String(t._id) === String(id));
      const doc = found ? makeDoc({ ...found, clientId: clientUser }) : null;
      return {
        populate: async () => doc,
        then: (resolve, reject) => Promise.resolve(doc).then(resolve, reject),
      };
    });

    vi.spyOn(Task, 'find').mockImplementation(() => {
      const chain = {
        populate: () => chain,
        sort: () => chain,
        skip: () => chain,
        limit: () => chain,
        then: (resolve, reject) =>
          Promise.resolve(tasks.map((t) => makeDoc({ ...t, clientId: clientUser }))).then(
            resolve,
            reject
          ),
      };
      return chain;
    });

    vi.spyOn(Task, 'countDocuments').mockImplementation(async () => tasks.length);

    vi.spyOn(Order, 'findOne').mockImplementation(async (query) => {
      return (
        orders.find(
          (o) =>
            String(o.taskId) === String(query.taskId) &&
            String(o.freelancerId) === String(query.freelancerId)
        ) || null
      );
    });

    // Missing required pickup fields should fail validation
    const invalidRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        title: 'Handwritten Physics Practical Copy',
        description: 'Need 40 pages neatly handwritten in blue/black ink.',
        category: 'Assignments & Documentation',
        requiredSkills: ['Handwriting'],
        budget: 600,
        deadline: futureDate,
        isPhysicalRequired: true,
        pickupPoint: {
          locationName: 'Library Gate',
        },
      });

    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.code).toBe('VALIDATION_ERROR');

    // Non-Google-Maps link should be rejected
    const badMapsRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        title: 'Handwritten Physics Practical Copy',
        description: 'Need 40 pages neatly handwritten in blue/black ink.',
        category: 'Assignments & Documentation',
        requiredSkills: ['Handwriting'],
        budget: 600,
        deadline: futureDate,
        isPhysicalRequired: true,
        pickupPoint: {
          locationName: 'Central Library Gate',
          address: 'Hostel Block C, Room 204',
          city: 'Kolkata',
          state: 'West Bengal',
          pinCode: '700091',
          googleMapsUrl: 'https://evil.example.com/not-google-maps',
        },
      });
    expect(badMapsRes.status).toBe(400);
    expect(badMapsRes.body.code).toBe('VALIDATION_ERROR');

    // Valid physical task with Google Maps pin succeeds
    const validRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        title: 'Handwritten Physics Practical Copy',
        description: 'Need 40 pages neatly handwritten in blue/black ink.',
        category: 'Assignments & Documentation',
        requiredSkills: ['Handwriting'],
        budget: 600,
        deadline: futureDate,
        isPhysicalRequired: true,
        pickupPoint: {
          locationName: 'Central Library Gate',
          address: 'Hostel Block C, Room 204, Main Campus Road',
          city: 'Kolkata',
          state: 'West Bengal',
          pinCode: '700091',
          contactPhone: '+91 9876543210',
          instructions: 'Call on arrival around 5 PM.',
          googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=22.4989,88.3714',
          coordinates: { lat: 22.4989, lng: 88.3714 },
        },
      });

    expect(validRes.status).toBe(201);
    expect(validRes.body.task.isPhysicalRequired).toBe(true);
    expect(validRes.body.task.pickupPoint.locationName).toBe('Central Library Gate');
    expect(validRes.body.task.pickupPoint.googleMapsUrl).toContain('google.com/maps');
    expect(validRes.body.task.pickupPoint.coordinates).toEqual({ lat: 22.4989, lng: 88.3714 });

    const createdTaskId = validRes.body.task.id;

    // Public list must NOT expose pickupPoint, googleMapsUrl, or coordinates
    const listRes = await request(app).get('/api/tasks');
    expect(listRes.status).toBe(200);
    expect(listRes.body.tasks[0].isPhysicalRequired).toBe(true);
    expect(listRes.body.tasks[0].pickupPoint).toBeNull();
    expect(listRes.body.tasks[0].pickupPreview.googleMapsUrl).toBeUndefined();
    expect(listRes.body.tasks[0].pickupPreview.coordinates).toBeUndefined();

    // Unrelated freelancer & guest cannot see pickupPoint on GET /api/tasks/:id
    const guestRes = await request(app).get(`/api/tasks/${createdTaskId}`);
    expect(guestRes.status).toBe(200);
    expect(guestRes.body.task.pickupPoint).toBeNull();

    const otherBeforeRes = await request(app)
      .get(`/api/tasks/${createdTaskId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherBeforeRes.status).toBe(200);
    expect(otherBeforeRes.body.task.pickupPoint).toBeNull();

    // Simulate proposal acceptance creating an Order for freelancerUser
    tasks[0].acceptedProposalId = new mongoose.Types.ObjectId();
    tasks[0].status = 'In Progress';
    orders.push({
      _id: new mongoose.Types.ObjectId(),
      taskId: tasks[0]._id,
      freelancerId: freelancerUser._id,
      clientId: clientUser._id,
    });

    // Accepted freelancer CAN see pickupPoint (including contactPhone & Google Maps pin), while unrelated freelancer STILL cannot
    const acceptedRes = await request(app)
      .get(`/api/tasks/${createdTaskId}`)
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(acceptedRes.status).toBe(200);
    expect(acceptedRes.body.task.pickupPoint.address).toContain('Hostel Block C');
    expect(acceptedRes.body.task.pickupPoint.contactPhone).toBe('+91 9876543210');
    expect(acceptedRes.body.task.pickupPoint.googleMapsUrl).toContain('google.com/maps');
    expect(acceptedRes.body.task.pickupPoint.coordinates).toEqual({ lat: 22.4989, lng: 88.3714 });

    const intruderAfterRes = await request(app)
      .get(`/api/tasks/${createdTaskId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(intruderAfterRes.status).toBe(200);
    expect(intruderAfterRes.body.task.pickupPoint).toBeNull();
  });

  it('tracks unread messages, marks conversations read, blocks unauthorized attachment downloads, and authenticates Socket.IO rooms', async () => {
    const convId = new mongoose.Types.ObjectId();
    const convRec = {
      _id: convId,
      orderId: new mongoose.Types.ObjectId(),
      taskId: new mongoose.Types.ObjectId(),
      participants: [clientUser._id, freelancerUser._id],
      lastMessage: 'Sent notes PDF',
      lastMessageAt: new Date(),
    };

    const msgId = new mongoose.Types.ObjectId();
    const messageDocs = [
      {
        _id: msgId,
        conversationId: convId,
        senderId: clientUser._id,
        receiverId: freelancerUser._id,
        message: 'Check attached PDF',
        attachments: [
          {
            url: 'https://res.cloudinary.com/demo/raw/upload/v1/notes.pdf',
            publicId: 'campuscrew/messages/notes',
            fileName: 'lab-notes.pdf',
            fileSize: '42 KB',
            mimeType: 'application/pdf',
          },
        ],
        readAt: null,
        createdAt: new Date(),
      },
    ];

    vi.spyOn(Conversation, 'findById').mockImplementation(async (id) =>
      String(id) === String(convId) ? makeDoc(convRec) : null
    );
    vi.spyOn(Conversation, 'find').mockImplementation((query) => {
      const matched = convRec.participants.some((p) => String(p) === String(query.participants))
        ? [makeDoc(convRec)]
        : [];
      const chain = {
        populate: () => chain,
        sort: () => chain,
        then: (resolve, reject) => Promise.resolve(matched).then(resolve, reject),
      };
      return chain;
    });

    vi.spyOn(Message, 'countDocuments').mockImplementation(async (query) => {
      return messageDocs.filter(
        (m) =>
          String(m.conversationId) === String(query.conversationId) &&
          String(m.receiverId) === String(query.receiverId) &&
          m.readAt === null
      ).length;
    });

    vi.spyOn(Message, 'updateMany').mockImplementation(async (filter, update) => {
      let modifiedCount = 0;
      messageDocs.forEach((m) => {
        if (
          String(m.conversationId) === String(filter.conversationId) &&
          String(m.receiverId) === String(filter.receiverId) &&
          m.readAt === null
        ) {
          m.readAt = update.$set.readAt;
          modifiedCount += 1;
        }
      });
      return { modifiedCount };
    });

    vi.spyOn(Message, 'findById').mockImplementation(async (id) => {
      const found = messageDocs.find((m) => String(m._id) === String(id));
      return found ? makeDoc(found) : null;
    });

    vi.spyOn(Proposal, 'find').mockImplementation(() => {
      const chain = {
        populate: () => chain,
        sort: () => chain,
        then: (resolve, reject) => Promise.resolve([]).then(resolve, reject),
      };
      return chain;
    });

    vi.spyOn(Proposal, 'updateMany').mockImplementation(async () => ({ modifiedCount: 0 }));

    // Unread summary shows 1 unread for freelancer, 0 for client
    const freelancerUnread = await request(app)
      .get('/api/messages/unread-summary')
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(freelancerUnread.status).toBe(200);
    expect(freelancerUnread.body.unreadMessagesCount).toBe(1);

    const clientUnread = await request(app)
      .get('/api/messages/unread-summary')
      .set('Authorization', `Bearer ${clientToken}`);
    expect(clientUnread.status).toBe(200);
    expect(clientUnread.body.unreadMessagesCount).toBe(0);

    // Non-participant is blocked from attachment download
    const intruderDownload = await request(app)
      .get(`/api/messages/${convId}/attachments/${msgId}/0/download`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(intruderDownload.status).toBe(403);

    // Participant download streams bytes with Content-Disposition attachment
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/pdf' },
      arrayBuffer: async () => new TextEncoder().encode('%PDF-1.4 sample').buffer,
    });
    try {
      const participantDownload = await request(app)
        .get(`/api/messages/${convId}/attachments/${msgId}/0/download`)
        .set('Authorization', `Bearer ${freelancerToken}`);
      expect(participantDownload.status).toBe(200);
      expect(participantDownload.headers['content-disposition']).toContain('lab-notes.pdf');
    } finally {
      global.fetch = originalFetch;
    }

    // Marking read clears unread count
    const markReadRes = await request(app)
      .patch(`/api/messages/${convId}/read`)
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(markReadRes.status).toBe(200);
    expect(markReadRes.body.modifiedCount).toBe(1);

    const clearedUnread = await request(app)
      .get('/api/messages/unread-summary')
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(clearedUnread.body.unreadMessagesCount).toBe(0);

    // Proposals mark-seen works for freelancer and blocks client
    const seenClient = await request(app)
      .patch('/api/proposals/seen')
      .set('Authorization', `Bearer ${clientToken}`);
    expect(seenClient.status).toBe(403);

    const seenFreelancer = await request(app)
      .patch('/api/proposals/seen')
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(seenFreelancer.status).toBe(200);

    // Socket.IO room authorization test
    const httpServer = http.createServer(app);
    const io = initSocketServer(httpServer);
    await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    const port = httpServer.address().port;

    const freelancerSocket = createSocketClient(`http://127.0.0.1:${port}`, {
      auth: { token: freelancerToken },
      transports: ['websocket'],
    });
    const intruderSocket = createSocketClient(`http://127.0.0.1:${port}`, {
      auth: { token: otherToken },
      transports: ['websocket'],
    });

    try {
      await Promise.all([
        new Promise((resolve) => freelancerSocket.on('connect', resolve)),
        new Promise((resolve) => intruderSocket.on('connect', resolve)),
      ]);

      const joinAllowed = await new Promise((resolve) =>
        freelancerSocket.emit('conversation:join', String(convId), resolve)
      );
      expect(joinAllowed.ok).toBe(true);

      const joinBlocked = await new Promise((resolve) =>
        intruderSocket.emit('conversation:join', String(convId), resolve)
      );
      expect(joinBlocked.ok).toBe(false);
    } finally {
      freelancerSocket.disconnect();
      intruderSocket.disconnect();
      io.close();
      httpServer.close();
    }
  });
});
