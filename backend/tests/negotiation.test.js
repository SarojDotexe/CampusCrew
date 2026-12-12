import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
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

function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: '1d' });
}

function makeDoc(record, resolvers = {}) {
  return {
    ...record,
    async populate(field) {
      if (typeof resolvers[field] === 'function') {
        this[field] = resolvers[field](this);
      }
      return this;
    },
    toObject() {
      return { ...this };
    },
  };
}

describe('Direct Messaging, Negotiation, Physical Privacy & Mutual Confirmation', () => {
  let clientUser;
  let freelancerA;
  let freelancerB;
  let clientToken;
  let fAToken;
  let fBToken;

  let users;
  let tasks;
  let proposals;
  let orders;
  let conversations;
  let messages;

  beforeEach(() => {
    vi.restoreAllMocks();
    users = [];
    tasks = [];
    proposals = [];
    orders = [];
    conversations = [];
    messages = [];

    clientUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Rohan Sharma',
      email: 'rohan@campus.edu',
      role: 'client',
      collegeName: 'IIT Delhi',
      profilePicture: { url: '', publicId: '' },
    };
    freelancerA = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Ananya Verma',
      email: 'ananya@campus.edu',
      role: 'freelancer',
      collegeName: 'NIT Trichy',
      programEnrolled: 'B.Tech CSE',
      academicYear: '3rd Year',
      skills: ['Handwriting', 'Lab Copy'],
      rating: { average: 4.9, count: 3 },
      completedJobs: 4,
      profilePicture: { url: '', publicId: '' },
    };
    freelancerB = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Kabir Mehta',
      email: 'kabir@campus.edu',
      role: 'freelancer',
      collegeName: 'BITS Pilani',
      skills: ['CAD'],
      rating: { average: 4.7, count: 1 },
      completedJobs: 1,
      profilePicture: { url: '', publicId: '' },
    };

    users.push(clientUser, freelancerA, freelancerB);
    clientToken = signToken(clientUser);
    fAToken = signToken(freelancerA);
    fBToken = signToken(freelancerB);

    const resolveConv = (doc) => ({
      taskId: (c) => tasks.find((t) => String(t._id) === String(c.taskId)) || c.taskId,
      orderId: (c) => orders.find((o) => String(o._id) === String(c.orderId)) || c.orderId,
      participants: (c) =>
        (c.participants || []).map((pid) => users.find((u) => String(u._id) === String(pid)) || pid),
    });

    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      const found = users.find((u) => String(u._id) === String(id));
      return found ? makeDoc(found) : null;
    });

    vi.spyOn(Task, 'findById').mockImplementation((id) => {
      const found = tasks.find((t) => String(t._id) === String(id));
      const doc = found
        ? makeDoc(found, {
            clientId: (t) => users.find((u) => String(u._id) === String(t.clientId)) || t.clientId,
          })
        : null;
      return {
        populate: async (field) => (doc ? doc.populate(field) : null),
        then: (resolve, reject) => Promise.resolve(doc).then(resolve, reject),
      };
    });

    vi.spyOn(Task, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      const idx = tasks.findIndex((t) => {
        if (String(t._id) !== String(filter._id)) return false;
        if (filter.status && t.status !== filter.status) return false;
        if (filter.acceptedProposalId === null && t.acceptedProposalId !== null) return false;
        if (
          filter.acceptedProposalId &&
          String(t.acceptedProposalId) !== String(filter.acceptedProposalId)
        ) {
          return false;
        }
        return true;
      });
      if (idx === -1) return null;
      Object.assign(tasks[idx], update.$set || {}, { updatedAt: new Date() });
      return makeDoc(tasks[idx]);
    });

    vi.spyOn(Task, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = tasks.findIndex((t) => String(t._id) === String(id));
      if (idx === -1) return null;
      if (update.$inc?.proposalCount) {
        tasks[idx].proposalCount = (tasks[idx].proposalCount || 0) + update.$inc.proposalCount;
      }
      return makeDoc(tasks[idx]);
    });

    vi.spyOn(Proposal, 'findById').mockImplementation(async (id) => {
      const found = proposals.find((p) => String(p._id) === String(id));
      return found ? makeDoc(found) : null;
    });

    vi.spyOn(Proposal, 'findOne').mockImplementation(async (query) => {
      const found = proposals.find(
        (p) =>
          String(p.taskId) === String(query.taskId) &&
          String(p.freelancerId) === String(query.freelancerId)
      );
      return found ? makeDoc(found) : null;
    });

    vi.spyOn(Proposal, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      const idx = proposals.findIndex((p) => {
        if (String(p._id) !== String(filter._id)) return false;
        if (filter.status && p.status !== filter.status) return false;
        if (filter.agreementStatus && p.agreementStatus !== filter.agreementStatus) return false;
        return true;
      });
      if (idx === -1) return null;
      Object.assign(proposals[idx], update.$set || {}, { updatedAt: new Date() });
      return makeDoc(proposals[idx]);
    });

    vi.spyOn(Proposal, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = proposals.findIndex((p) => String(p._id) === String(id));
      if (idx === -1) return null;
      Object.assign(proposals[idx], update.$set || {}, { updatedAt: new Date() });
      return makeDoc(proposals[idx]);
    });

    vi.spyOn(Proposal, 'updateMany').mockImplementation(async (filter, update) => {
      proposals.forEach((p) => {
        const matchTask = !filter.taskId || String(p.taskId) === String(filter.taskId);
        const matchNe = !filter._id?.$ne || String(p._id) !== String(filter._id.$ne);
        const matchStatus = !filter.status || p.status === filter.status;
        if (matchTask && matchNe && matchStatus) {
          Object.assign(p, update.$set || {});
        }
      });
      return { modifiedCount: 1 };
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

    vi.spyOn(Order, 'findOne').mockImplementation(async (query) => {
      const found = orders.find(
        (o) =>
          String(o.taskId) === String(query.taskId) &&
          String(o.freelancerId) === String(query.freelancerId)
      );
      return found ? makeDoc(found) : null;
    });

    vi.spyOn(Conversation, 'findOne').mockImplementation(async (query) => {
      const found = conversations.find((c) => {
        if (query.proposalId) return String(c.proposalId) === String(query.proposalId);
        if (query.orderId) return String(c.orderId) === String(query.orderId);
        if (query.participantKey && query.conversationType) {
          return (
            c.participantKey === query.participantKey &&
            c.conversationType === query.conversationType
          );
        }
        return false;
      });
      return found ? makeDoc(found, resolveConv()) : null;
    });

    vi.spyOn(Conversation, 'create').mockImplementation(async (docs) => {
      const arr = Array.isArray(docs) ? docs : [docs];
      const created = arr.map((d) => {
        const rec = {
          _id: new mongoose.Types.ObjectId(),
          ...d,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        conversations.push(rec);
        return makeDoc(rec, resolveConv());
      });
      return Array.isArray(docs) ? created : created[0];
    });

    vi.spyOn(Conversation, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const idx = conversations.findIndex((c) => String(c._id) === String(id));
      if (idx === -1) return null;
      Object.assign(conversations[idx], update.$set || {}, { updatedAt: new Date() });
      return makeDoc(conversations[idx], resolveConv());
    });

    vi.spyOn(Message, 'create').mockImplementation(async (docs) => {
      const arr = Array.isArray(docs) ? docs : [docs];
      const created = arr.map((d) => {
        const rec = {
          _id: new mongoose.Types.ObjectId(),
          ...d,
          createdAt: new Date(),
        };
        messages.push(rec);
        return makeDoc(rec);
      });
      return Array.isArray(docs) ? created : created[0];
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('Scenario A: opens direct conversation from public user profiles, prevents self-messaging, and reuses existing 1-to-1 chats', async () => {
    // Public user profile omits email
    const profileRes = await request(app).get(`/api/freelancers/users/${clientUser._id}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.user.name).toBe('Rohan Sharma');
    expect(profileRes.body.user.email).toBeUndefined();

    // Cannot message self
    const selfRes = await request(app)
      .post('/api/messages/conversations/direct')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ recipientId: String(clientUser._id) });
    expect(selfRes.status).toBe(400);

    // Client opens direct chat with Freelancer A
    const firstChat = await request(app)
      .post('/api/messages/conversations/direct')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ recipientId: String(freelancerA._id) });
    expect(firstChat.status).toBe(200);
    expect(firstChat.body.conversation.conversationType).toBe('direct');

    // Reopening from either participant reuses the same conversation without duplicating
    const secondChat = await request(app)
      .post('/api/messages/conversations/direct')
      .set('Authorization', `Bearer ${fAToken}`)
      .send({ recipientId: String(clientUser._id) });
    expect(secondChat.status).toBe(200);
    expect(secondChat.body.conversation.id).toBe(firstChat.body.conversation.id);
    expect(conversations).toHaveLength(1);
  });

  it('Scenarios B, C, D, F: enables proposal negotiation, preserves original quote, keeps address/phone hidden until mutual confirmation, and prevents double selection', async () => {
    const taskId = new mongoose.Types.ObjectId();
    const proposalAId = new mongoose.Types.ObjectId();
    const proposalBId = new mongoose.Types.ObjectId();

    tasks.push({
      _id: taskId,
      title: 'Handwritten Physics Lab File',
      description: 'Need 40 neat pages handwritten with diagrams.',
      category: 'Assignments & Documentation',
      requiredSkills: ['Handwriting'],
      budget: 70000,
      deadline: new Date(Date.now() + 5 * 86400000),
      clientId: clientUser._id,
      status: 'Open',
      proposalCount: 2,
      acceptedProposalId: null,
      isPhysicalRequired: true,
      pickupPoint: {
        locationName: 'North Campus Library Gate',
        address: 'Flat 3B, Sunrise Residency, Near Gate 2',
        city: 'Kolkata',
        state: 'West Bengal',
        pinCode: '700091',
        contactPhone: '+91 9876543210',
        instructions: 'Call 10 minutes before arrival',
      },
    });

    proposals.push(
      {
        _id: proposalAId,
        taskId,
        freelancerId: freelancerA._id,
        proposedPrice: 60000, // ₹600 original quote
        estimatedDelivery: 4,
        coverMessage: 'Happy to complete the lab file neatly and pick up copies from campus.',
        status: 'Pending',
        agreementStatus: 'None',
        negotiatedPrice: null,
      },
      {
        _id: proposalBId,
        taskId,
        freelancerId: freelancerB._id,
        proposedPrice: 65000,
        estimatedDelivery: 5,
        coverMessage: 'Available this week for campus handover and neat writing.',
        status: 'Pending',
        agreementStatus: 'None',
        negotiatedPrice: null,
      }
    );

    // Scenario C: Browsing freelancer sees approximate pickupPreview, NOT full address or phone
    const browseRes = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${fAToken}`);
    expect(browseRes.status).toBe(200);
    expect(browseRes.body.task.isPhysicalRequired).toBe(true);
    expect(browseRes.body.task.pickupPreview).toEqual({
      locationName: 'North Campus Library Gate',
      city: 'Kolkata',
      state: 'West Bengal',
      pinCode: '700091',
    });
    expect(browseRes.body.task.pickupPoint).toBeNull();

    // Scenario B: Client negotiates via proposal chat without accepting/rejecting; intruder blocked
    const intruderChat = await request(app)
      .post(`/api/messages/conversations/proposal/${proposalAId}`)
      .set('Authorization', `Bearer ${fBToken}`);
    expect(intruderChat.status).toBe(403);

    const proposalChat = await request(app)
      .post(`/api/messages/conversations/proposal/${proposalAId}`)
      .set('Authorization', `Bearer ${clientToken}`);
    expect(proposalChat.status).toBe(200);
    expect(proposalChat.body.conversation.conversationType).toBe('proposal');
    expect(proposals[0].status).toBe('Pending');

    // Scenario D Step 3: Client selects Proposal A with negotiated agreedPrice = ₹750
    const selectRes = await request(app)
      .patch(`/api/proposals/${proposalAId}/accept`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ agreedPrice: 750 });
    expect(selectRes.status).toBe(200);
    expect(selectRes.body.requiresFreelancerConfirmation).toBe(true);
    expect(selectRes.body.order).toBeNull();
    expect(selectRes.body.proposal.proposedPrice).toBe(600); // Original quote preserved!
    expect(selectRes.body.proposal.negotiatedPrice).toBe(750);
    expect(selectRes.body.proposal.agreedPrice).toBe(750);
    expect(selectRes.body.proposal.agreementStatus).toBe('Pending Freelancer Confirmation');

    // Simultaneous/second selection blocked while locked
    const doubleSelectRes = await request(app)
      .patch(`/api/proposals/${proposalBId}/accept`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({});
    expect(doubleSelectRes.status).toBe(409);

    // Before freelancer confirms, full address and phone are STILL null!
    const beforeConfirmRes = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${fAToken}`);
    expect(beforeConfirmRes.body.task.pickupPoint).toBeNull();

    // Wrong freelancer cannot confirm Proposal A
    const wrongConfirm = await request(app)
      .patch(`/api/proposals/${proposalAId}/confirm-agreement`)
      .set('Authorization', `Bearer ${fBToken}`);
    expect(wrongConfirm.status).toBe(403);

    // Scenario D Step 4-5: Freelancer A confirms mutual agreement -> Order activates & existing chat upgrades
    const confirmRes = await request(app)
      .patch(`/api/proposals/${proposalAId}/confirm-agreement`)
      .set('Authorization', `Bearer ${fAToken}`);
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.proposal.status).toBe('Accepted');
    expect(confirmRes.body.proposal.agreementStatus).toBe('Confirmed');
    expect(confirmRes.body.order.agreedPrice).toBe(750);
    expect(confirmRes.body.order.platformCommission).toBe(37.5);
    expect(confirmRes.body.conversationId).toBe(proposalChat.body.conversation.id);
    expect(conversations[0].conversationType).toBe('order');

    // Confirmed freelancer CAN now see full pickup address and phone; Freelancer B STILL cannot
    const afterConfirmRes = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${fAToken}`);
    expect(afterConfirmRes.body.task.pickupPoint.address).toContain('Flat 3B, Sunrise Residency');
    expect(afterConfirmRes.body.task.pickupPoint.contactPhone).toBe('+91 9876543210');

    const intruderAfterRes = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${fBToken}`);
    expect(intruderAfterRes.body.task.pickupPoint).toBeNull();
  });

  it('Scenario E: declining mutual agreement keeps pickup private and unlocks task so client can choose another freelancer', async () => {
    const taskId = new mongoose.Types.ObjectId();
    const proposalAId = new mongoose.Types.ObjectId();
    const proposalBId = new mongoose.Types.ObjectId();

    tasks.push({
      _id: taskId,
      title: 'Physical Engineering Drawing Sheets',
      description: '5 A2 orthographic drawing sheets.',
      category: 'Graphic Design',
      requiredSkills: ['CAD'],
      budget: 90000,
      deadline: new Date(Date.now() + 4 * 86400000),
      clientId: clientUser._id,
      status: 'Open',
      proposalCount: 2,
      acceptedProposalId: null,
      isPhysicalRequired: true,
      pickupPoint: {
        locationName: 'South Gate Bookshop',
        address: 'House 19, Lake Gardens',
        city: 'Kolkata',
        state: 'West Bengal',
        pinCode: '700045',
        contactPhone: '+91 9000011111',
      },
    });

    proposals.push(
      {
        _id: proposalAId,
        taskId,
        freelancerId: freelancerA._id,
        proposedPrice: 80000,
        estimatedDelivery: 3,
        coverMessage: 'Can draw neatly.',
        status: 'Pending',
        agreementStatus: 'None',
      },
      {
        _id: proposalBId,
        taskId,
        freelancerId: freelancerB._id,
        proposedPrice: 85000,
        estimatedDelivery: 4,
        coverMessage: 'Ready to complete sheets cleanly.',
        status: 'Pending',
        agreementStatus: 'None',
      }
    );

    await request(app)
      .patch(`/api/proposals/${proposalAId}/accept`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({});

    const declineRes = await request(app)
      .patch(`/api/proposals/${proposalAId}/decline-agreement`)
      .set('Authorization', `Bearer ${fAToken}`);
    expect(declineRes.status).toBe(200);
    expect(declineRes.body.proposal.status).toBe('Rejected');
    expect(declineRes.body.proposal.agreementStatus).toBe('Declined');
    expect(orders).toHaveLength(0);
    expect(tasks[0].acceptedProposalId).toBeNull();

    // Address stays hidden for Freelancer A after decline
    const taskCheck = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${fAToken}`);
    expect(taskCheck.body.task.pickupPoint).toBeNull();

    // Client can now select Freelancer B
    const selectB = await request(app)
      .patch(`/api/proposals/${proposalBId}/accept`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({});
    expect(selectB.status).toBe(200);
    expect(selectB.body.proposal.agreementStatus).toBe('Pending Freelancer Confirmation');
  });
});
