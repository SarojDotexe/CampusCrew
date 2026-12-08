import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { Conversation } from '../src/models/Conversation.js';
import { Message } from '../src/models/Message.js';
import { Order } from '../src/models/Order.js';
import { User } from '../src/models/User.js';

const users = [];
const tasks = [];
const orders = [];
const conversations = [];
const messages = [];

function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: '1d' });
}

function wrapConversation(rec) {
  return {
    ...rec,
    async populate(field) {
      if (field === 'taskId') {
        const t = tasks.find((x) => String(x._id) === String(rec.taskId));
        if (t) this.taskId = { ...t };
      }
      if (field === 'orderId') {
        const o = orders.find((x) => String(x._id) === String(rec.orderId));
        if (o) this.orderId = { ...o };
      }
      if (field === 'participants') {
        this.participants = rec.participants.map((pid) => {
          const u = users.find((x) => String(x._id) === String(pid));
          return u ? { ...u } : pid;
        });
      }
      return this;
    },
    toObject() {
      return { ...this };
    },
  };
}

function wrapMessage(rec) {
  return {
    ...rec,
    async populate(field) {
      if (field === 'senderId') {
        const u = users.find((x) => String(x._id) === String(rec.senderId));
        if (u) this.senderId = { ...u };
      }
      return this;
    },
    toObject() {
      return { ...this };
    },
  };
}

describe('Persistent Messaging APIs (Phase 9)', () => {
  let clientOwner;
  let freelancer;
  let intruder;
  let orderRec;
  let convRec;

  let clientToken;
  let freelancerToken;
  let intruderToken;

  beforeEach(() => {
    users.length = 0;
    tasks.length = 0;
    orders.length = 0;
    conversations.length = 0;
    messages.length = 0;

    clientOwner = { _id: new mongoose.Types.ObjectId(), name: 'Rohan', role: 'client' };
    freelancer = { _id: new mongoose.Types.ObjectId(), name: 'Ananya', role: 'freelancer' };
    intruder = { _id: new mongoose.Types.ObjectId(), name: 'Intruder', role: 'freelancer' };

    const taskRec = {
      _id: new mongoose.Types.ObjectId(),
      title: 'Handwritten DBMS Lab Copy',
    };

    orderRec = {
      _id: new mongoose.Types.ObjectId(),
      taskId: taskRec._id,
      clientId: clientOwner._id,
      freelancerId: freelancer._id,
      orderStatus: 'In Progress',
    };

    convRec = {
      _id: new mongoose.Types.ObjectId(),
      orderId: orderRec._id,
      taskId: taskRec._id,
      participants: [clientOwner._id, freelancer._id],
      lastMessage: 'Order started.',
      lastMessageAt: new Date(),
      updatedAt: new Date(),
    };

    users.push(clientOwner, freelancer, intruder);
    tasks.push(taskRec);
    orders.push(orderRec);
    conversations.push(convRec);

    clientToken = signToken(clientOwner);
    freelancerToken = signToken(freelancer);
    intruderToken = signToken(intruder);

    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      return users.find((u) => String(u._id) === String(id)) || null;
    });

    vi.spyOn(Order, 'findById').mockImplementation(async (id) => {
      return orders.find((o) => String(o._id) === String(id)) || null;
    });

    vi.spyOn(Conversation, 'findById').mockImplementation(async (id) => {
      const found = conversations.find((c) => String(c._id) === String(id));
      return found ? wrapConversation(found) : null;
    });

    vi.spyOn(Conversation, 'findOne').mockImplementation(async (query) => {
      const found = conversations.find((c) => String(c.orderId) === String(query.orderId));
      return found ? wrapConversation(found) : null;
    });

    vi.spyOn(Conversation, 'create').mockImplementation(async (data) => {
      const created = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      conversations.push(created);
      return wrapConversation(created);
    });

    vi.spyOn(Conversation, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = conversations.findIndex((c) => String(c._id) === String(id));
      if (idx === -1) return null;
      Object.assign(conversations[idx], update.$set || {}, { updatedAt: new Date() });
      return wrapConversation(conversations[idx]);
    });

    vi.spyOn(Conversation, 'find').mockImplementation((query) => {
      const matched = conversations.filter((c) =>
        c.participants.some((pid) => String(pid) === String(query.participants))
      );
      const chain = {
        populate() {
          return chain;
        },
        sort() {
          return chain;
        },
        async exec() {
          const wrapped = matched.map(wrapConversation);
          await Promise.all(
            wrapped.map(async (w) => {
              await w.populate('taskId');
              await w.populate('orderId');
              await w.populate('participants');
            })
          );
          return wrapped;
        },
        then: (resolve, reject) => chain.exec().then(resolve, reject),
      };
      return chain;
    });

    vi.spyOn(Message, 'create').mockImplementation(async (data) => {
      const created = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      messages.push(created);
      return wrapMessage(created);
    });

    vi.spyOn(Message, 'find').mockImplementation((query) => {
      const matched = messages.filter(
        (m) => String(m.conversationId) === String(query.conversationId)
      );
      const chain = {
        populate() {
          return chain;
        },
        sort() {
          return chain;
        },
        async exec() {
          const wrapped = matched.map(wrapMessage);
          await Promise.all(wrapped.map((w) => w.populate('senderId')));
          return wrapped;
        },
        then: (resolve, reject) => chain.exec().then(resolve, reject),
      };
      return chain;
    });
  });

  it('lists conversations and allows participants to send and read persistent messages', async () => {
    const convListRes = await request(app)
      .get('/api/messages/conversations')
      .set('Authorization', `Bearer ${clientToken}`);

    expect(convListRes.status).toBe(200);
    expect(convListRes.body.conversations).toHaveLength(1);
    expect(convListRes.body.conversations[0].clientName).toBe('Rohan');
    expect(convListRes.body.conversations[0].freelancerName).toBe('Ananya');

    // Client sends message -> receiverId must be derived as freelancer
    const sendRes = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        conversationId: String(convRec._id),
        text: 'Hi Ananya, please include clean pencil ER diagrams on sheet 2.',
      });

    expect(sendRes.status).toBe(201);
    expect(sendRes.body.message.senderId).toBe(String(clientOwner._id));
    expect(sendRes.body.message.receiverId).toBe(String(freelancer._id));
    expect(convRec.lastMessage).toContain('ER diagrams');

    // Freelancer reads message history
    const historyRes = await request(app)
      .get(`/api/messages/${convRec._id}`)
      .set('Authorization', `Bearer ${freelancerToken}`);

    expect(historyRes.status).toBe(200);
    expect(historyRes.body.messages).toHaveLength(1);
    expect(historyRes.body.messages[0].text).toContain('ER diagrams');
  });

  it('blocks unauthorized users from reading, sending, or creating order conversations', async () => {
    const readBlocked = await request(app)
      .get(`/api/messages/${convRec._id}`)
      .set('Authorization', `Bearer ${intruderToken}`);
    expect(readBlocked.status).toBe(403);

    const sendBlocked = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${intruderToken}`)
      .send({
        conversationId: String(convRec._id),
        text: 'Unauthorized spam message.',
      });
    expect(sendBlocked.status).toBe(403);

    const orderConvBlocked = await request(app)
      .post(`/api/messages/conversations/order/${orderRec._id}`)
      .set('Authorization', `Bearer ${intruderToken}`);
    expect(orderConvBlocked.status).toBe(403);
  });

  it('rejects empty messages without text or attachment', async () => {
    const emptyRes = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        conversationId: String(convRec._id),
        text: '   ',
      });

    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.code).toBe('VALIDATION_ERROR');
  });
});
