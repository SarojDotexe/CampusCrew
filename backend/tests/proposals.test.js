import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { Conversation } from '../src/models/Conversation.js';
import { Message } from '../src/models/Message.js';
import { Order } from '../src/models/Order.js';
import { Proposal } from '../src/models/Proposal.js';
import { Task } from '../src/models/Task.js';
import { User } from '../src/models/User.js';
import { commissionService } from '../src/services/commissionService.js';

const users = [];
const tasks = [];
const proposals = [];
const orders = [];
const conversations = [];
const messages = [];

function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: '1d' });
}

function wrapProposalDoc(rec) {
  return {
    ...rec,
    async populate(field) {
      if (field === 'taskId') {
        const t = tasks.find((x) => String(x._id) === String(rec.taskId));
        if (t) this.taskId = { ...t };
      }
      if (field === 'freelancerId') {
        const u = users.find((x) => String(x._id) === String(rec.freelancerId));
        if (u) this.freelancerId = { ...u };
      }
      return this;
    },
    async save() {
      const idx = proposals.findIndex((p) => String(p._id) === String(this._id));
      if (idx !== -1) {
        proposals[idx] = {
          ...proposals[idx],
          status: this.status,
          updatedAt: new Date(),
        };
      }
      return this;
    },
    toObject() {
      return { ...this };
    },
  };
}

describe('Proposal Management & 5% Commission Snapshot (Phase 6)', () => {
  let clientOwner;
  let otherClient;
  let freelancerOne;
  let freelancerTwo;
  let openTask;
  let ownerToken;
  let otherClientToken;
  let f1Token;
  let f2Token;

  beforeEach(() => {
    users.length = 0;
    tasks.length = 0;
    proposals.length = 0;
    orders.length = 0;
    conversations.length = 0;
    messages.length = 0;

    clientOwner = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Rohan Chatterjee',
      role: 'client',
      collegeName: 'Techno India University',
    };
    otherClient = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Sneha Mukherjee',
      role: 'client',
    };
    freelancerOne = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Ananya Roy',
      role: 'freelancer',
      collegeName: 'Techno India University',
      programEnrolled: 'B.Tech CSE',
      academicYear: '3rd Year',
      rating: { average: 4.9, count: 10 },
      completedJobs: 12,
    };
    freelancerTwo = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Kabir Sharma',
      role: 'freelancer',
      collegeName: 'VIT Vellore',
      programEnrolled: 'M.Tech Data Science',
      academicYear: 'Masters / PG',
      rating: { average: 4.7, count: 8 },
      completedJobs: 9,
    };
    openTask = {
      _id: new mongoose.Types.ObjectId(),
      title: 'Handwritten DBMS Lab Copy',
      category: 'Assignments & Documentation',
      budget: 25000,
      clientId: clientOwner._id,
      status: 'Open',
      proposalCount: 0,
      acceptedProposalId: null,
    };

    users.push(clientOwner, otherClient, freelancerOne, freelancerTwo);
    tasks.push(openTask);

    ownerToken = signToken(clientOwner);
    otherClientToken = signToken(otherClient);
    f1Token = signToken(freelancerOne);
    f2Token = signToken(freelancerTwo);

    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      return users.find((u) => String(u._id) === String(id)) || null;
    });

    vi.spyOn(Task, 'findById').mockImplementation(async (id) => {
      return tasks.find((t) => String(t._id) === String(id)) || null;
    });

    vi.spyOn(Task, 'find').mockImplementation(async (query) => {
      return tasks.filter((t) => !query.clientId || String(t.clientId) === String(query.clientId));
    });

    vi.spyOn(Task, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const t = tasks.find((x) => String(x._id) === String(id));
      if (!t) return null;
      if (update.$inc?.proposalCount) t.proposalCount += update.$inc.proposalCount;
      return t;
    });

    vi.spyOn(Task, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      const t = tasks.find(
        (x) =>
          String(x._id) === String(filter._id) &&
          x.status === filter.status &&
          x.acceptedProposalId === filter.acceptedProposalId
      );
      if (!t) return null;
      Object.assign(t, update.$set);
      return t;
    });

    vi.spyOn(Proposal, 'findOne').mockImplementation(async (query) => {
      return (
        proposals.find(
          (p) =>
            String(p.taskId) === String(query.taskId) &&
            String(p.freelancerId) === String(query.freelancerId)
        ) || null
      );
    });

    vi.spyOn(Proposal, 'create').mockImplementation(async (data) => {
      const rec = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      proposals.push(rec);
      return wrapProposalDoc(rec);
    });

    vi.spyOn(Proposal, 'findById').mockImplementation(async (id) => {
      const found = proposals.find((p) => String(p._id) === String(id));
      return found ? wrapProposalDoc(found) : null;
    });

    vi.spyOn(Proposal, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = proposals.findIndex((p) => String(p._id) === String(id));
      if (idx === -1) return null;
      proposals[idx] = { ...proposals[idx], ...(update.$set || {}), updatedAt: new Date() };
      return wrapProposalDoc(proposals[idx]);
    });

    vi.spyOn(Proposal, 'updateMany').mockImplementation(async (filter, update) => {
      proposals.forEach((p, idx) => {
        const matchesTask = String(p.taskId) === String(filter.taskId);
        const matchesNe = !filter._id?.$ne || String(p._id) !== String(filter._id.$ne);
        const matchesStatus = !filter.status || p.status === filter.status;
        if (matchesTask && matchesNe && matchesStatus) {
          proposals[idx] = { ...p, ...(update.$set || {}), updatedAt: new Date() };
        }
      });
    });

    vi.spyOn(Proposal, 'find').mockImplementation((query) => {
      let rows = proposals.filter((p) => {
        if (query.freelancerId && String(p.freelancerId) !== String(query.freelancerId)) return false;
        if (query.taskId?.$in) {
          return query.taskId.$in.some((id) => String(id) === String(p.taskId));
        }
        if (query.taskId && String(p.taskId) !== String(query.taskId)) return false;
        return true;
      });
      const chain = {
        populate() {
          return chain;
        },
        sort() {
          return chain;
        },
        async exec() {
          const wrapped = rows.map(wrapProposalDoc);
          await Promise.all(
            wrapped.map(async (d) => {
              await d.populate('taskId');
              await d.populate('freelancerId');
            })
          );
          return wrapped;
        },
        then: (resolve, reject) => chain.exec().then(resolve, reject),
      };
      return chain;
    });

    vi.spyOn(Order, 'create').mockImplementation(async (docs) => {
      const arr = Array.isArray(docs) ? docs : [docs];
      const created = arr.map((d) => ({
        _id: new mongoose.Types.ObjectId(),
        ...d,
        createdAt: new Date(),
        updatedAt: new Date(),
        toObject() {
          return { ...this };
        },
      }));
      orders.push(...created);
      return Array.isArray(docs) ? created : created[0];
    });

    vi.spyOn(Conversation, 'create').mockImplementation(async (docs) => {
      const arr = Array.isArray(docs) ? docs : [docs];
      const created = arr.map((d) => ({
        _id: new mongoose.Types.ObjectId(),
        ...d,
        createdAt: new Date(),
      }));
      conversations.push(...created);
      return Array.isArray(docs) ? created : created[0];
    });

    vi.spyOn(Message, 'create').mockImplementation(async (docs) => {
      const arr = Array.isArray(docs) ? docs : [docs];
      const created = arr.map((d) => ({
        _id: new mongoose.Types.ObjectId(),
        ...d,
        createdAt: new Date(),
      }));
      messages.push(...created);
      return Array.isArray(docs) ? created : created[0];
    });
  });

  it('commissionService calculates exact 5% integer paise for ₹250 (25000 paise)', () => {
    const result = commissionService.calculateOrderFinancials(25000);
    expect(result).toEqual({
      agreedPrice: 25000,
      currency: 'INR',
      commissionRate: 0.05,
      platformCommission: 1250,
      freelancerEarnings: 23750,
    });
    expect(() => commissionService.calculateOrderFinancials(250.5)).toThrow();
  });

  it('allows freelancers to submit proposals and blocks duplicates & clients', async () => {
    const clientAttempt = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        taskId: String(openTask._id),
        proposedPrice: 250,
        deliveryDays: 3,
        coverMessage: 'Clients should not be allowed to submit proposals.',
      });
    expect(clientAttempt.status).toBe(403);

    const f1Res = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${f1Token}`)
      .send({
        taskId: String(openTask._id),
        proposedPrice: 250,
        deliveryDays: 3,
        coverMessage: 'I can write all 6 DBMS experiments neatly with clean ER diagrams.',
      });
    expect(f1Res.status).toBe(201);
    expect(f1Res.body.proposal.proposedPrice).toBe(250);
    expect(f1Res.body.proposal.proposedPricePaise).toBe(25000);
    expect(openTask.proposalCount).toBe(1);

    const dupRes = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${f1Token}`)
      .send({
        taskId: String(openTask._id),
        proposedPrice: 240,
        deliveryDays: 2,
        coverMessage: 'Duplicate proposal attempt for the exact same task.',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_PROPOSAL');
  });

  it('accepts one proposal atomically, creates ₹250 Order with 5% commission, rejects others, and blocks double acceptance', async () => {
    const p1 = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${f1Token}`)
      .send({
        taskId: String(openTask._id),
        proposedPrice: 250,
        deliveryDays: 3,
        coverMessage: 'First freelancer proposal for ₹250 with 3-day delivery.',
      });

    const p2 = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${f2Token}`)
      .send({
        taskId: String(openTask._id),
        proposedPrice: 280,
        deliveryDays: 2,
        coverMessage: 'Second freelancer proposal for ₹280 with 2-day delivery.',
      });

    // Non-owner client cannot view or accept
    const nonOwnerView = await request(app)
      .get(`/api/proposals/task/${openTask._id}`)
      .set('Authorization', `Bearer ${otherClientToken}`);
    expect(nonOwnerView.status).toBe(403);

    const nonOwnerAccept = await request(app)
      .patch(`/api/proposals/${p1.body.proposal.id}/accept`)
      .set('Authorization', `Bearer ${otherClientToken}`);
    expect(nonOwnerAccept.status).toBe(403);

    // Owner accepts Proposal 1
    const acceptRes = await request(app)
      .patch(`/api/proposals/${p1.body.proposal.id}/accept`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.proposal.status).toBe('Accepted');
    expect(acceptRes.body.order.agreedPricePaise).toBe(25000);
    expect(acceptRes.body.order.platformCommissionPaise).toBe(1250);
    expect(acceptRes.body.order.freelancerEarningsPaise).toBe(23750);
    expect(acceptRes.body.order.commissionRate).toBe(0.05);
    expect(acceptRes.body.order.paymentStatus).toBe('NOT_REQUIRED');
    expect(acceptRes.body.order.payoutStatus).toBe('NOT_STARTED');
    expect(openTask.status).toBe('In Progress');
    expect(conversations).toHaveLength(1);
    expect(messages).toHaveLength(1);

    // Proposal 2 was automatically rejected and cannot be accepted afterward
    const rejectedP2 = proposals.find((p) => String(p._id) === p2.body.proposal.id);
    expect(rejectedP2.status).toBe('Rejected');

    const secondAccept = await request(app)
      .patch(`/api/proposals/${p2.body.proposal.id}/accept`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(secondAccept.status).toBe(400);
  });

  it('allows task owner to reject a pending proposal and freelancer to list /my proposals', async () => {
    const p1 = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${f1Token}`)
      .send({
        taskId: String(openTask._id),
        proposedPrice: 300,
        deliveryDays: 4,
        coverMessage: 'Proposal that will be rejected by the task owner.',
      });

    const rejectRes = await request(app)
      .patch(`/api/proposals/${p1.body.proposal.id}/reject`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.proposal.status).toBe('Rejected');

    const myRes = await request(app)
      .get('/api/proposals/my')
      .set('Authorization', `Bearer ${f1Token}`);
    expect(myRes.status).toBe(200);
    expect(myRes.body.proposals).toHaveLength(1);
    expect(myRes.body.proposals[0].status).toBe('Rejected');
  });
});
