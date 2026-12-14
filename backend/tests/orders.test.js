import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { Order } from '../src/models/Order.js';
import { Task } from '../src/models/Task.js';
import { User } from '../src/models/User.js';

const users = [];
const tasks = [];
const orders = [];

function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: '1d' });
}

function wrapOrderDoc(rec) {
  return {
    ...rec,
    async populate(field) {
      if (field === 'taskId') {
        const t = tasks.find((x) => String(x._id) === String(rec.taskId));
        if (t) this.taskId = { ...t };
      }
      if (field === 'clientId') {
        const u = users.find((x) => String(x._id) === String(rec.clientId));
        if (u) this.clientId = { ...u };
      }
      if (field === 'freelancerId') {
        const u = users.find((x) => String(x._id) === String(rec.freelancerId));
        if (u) this.freelancerId = { ...u };
      }
      return this;
    },
    toObject() {
      return { ...this };
    },
  };
}

describe('Order Management & Commission Integrity (Phase 7)', () => {
  let clientOwner;
  let otherClient;
  let assignedFreelancer;
  let otherFreelancer;
  let taskRec;
  let orderRec;

  let clientToken;
  let otherClientToken;
  let freelancerToken;
  let otherFreelancerToken;

  beforeEach(() => {
    users.length = 0;
    tasks.length = 0;
    orders.length = 0;

    clientOwner = { _id: new mongoose.Types.ObjectId(), name: 'Rohan', role: 'client', completedJobs: 3 };
    otherClient = { _id: new mongoose.Types.ObjectId(), name: 'Sneha', role: 'client' };
    assignedFreelancer = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Ananya',
      role: 'freelancer',
      completedJobs: 16,
      rating: { average: 4.9, count: 14 },
    };
    otherFreelancer = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Kabir',
      role: 'freelancer',
      completedJobs: 4,
    };

    taskRec = {
      _id: new mongoose.Types.ObjectId(),
      title: 'Handwritten DBMS Lab Copy',
      category: 'Assignments & Documentation',
      status: 'In Progress',
      clientId: clientOwner._id,
    };

    orderRec = {
      _id: new mongoose.Types.ObjectId(),
      taskId: taskRec._id,
      proposalId: new mongoose.Types.ObjectId(),
      clientId: clientOwner._id,
      freelancerId: assignedFreelancer._id,
      agreedPrice: 25000,
      currency: 'INR',
      commissionRate: 0.05,
      platformCommission: 1250,
      freelancerEarnings: 23750,
      paymentStatus: 'NOT_REQUIRED',
      payoutStatus: 'NOT_STARTED',
      paymentProvider: null,
      paymentReference: null,
      orderStatus: 'In Progress',
      submittedFiles: [],
      deliveryMessage: '',
      isReviewed: false,
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    users.push(clientOwner, otherClient, assignedFreelancer, otherFreelancer);
    tasks.push(taskRec);
    orders.push(orderRec);

    clientToken = signToken(clientOwner);
    otherClientToken = signToken(otherClient);
    freelancerToken = signToken(assignedFreelancer);
    otherFreelancerToken = signToken(otherFreelancer);

    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      return users.find((u) => String(u._id) === String(id)) || null;
    });

    vi.spyOn(User, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const u = users.find((x) => String(x._id) === String(id));
      if (!u) return null;
      if (update.$inc?.completedJobs) u.completedJobs += update.$inc.completedJobs;
      return u;
    });

    vi.spyOn(Task, 'findByIdAndUpdate').mockImplementation(async (id, update) => {
      const t = tasks.find((x) => String(x._id) === String(id));
      if (!t) return null;
      Object.assign(t, update.$set || {});
      return t;
    });

    vi.spyOn(Order, 'findById').mockImplementation((id) => {
      const found = orders.find((o) => String(o._id) === String(id));
      const wrapped = found ? wrapOrderDoc(found) : null;
      const populateFields = [];
      const chain = {
        populate(field) {
          populateFields.push(field);
          return chain;
        },
        async exec() {
          if (!wrapped) return null;
          for (const field of populateFields) {
            await wrapped.populate(field);
          }
          return wrapped;
        },
        then: (resolve, reject) => chain.exec().then(resolve, reject),
      };
      return chain;
    });

    vi.spyOn(Order, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      const idx = orders.findIndex(
        (o) => String(o._id) === String(filter._id) && o.orderStatus === filter.orderStatus
      );
      if (idx === -1) return null;
      orders[idx] = {
        ...orders[idx],
        ...(update.$set || {}),
        updatedAt: new Date(),
      };
      return wrapOrderDoc(orders[idx]);
    });

    vi.spyOn(Order, 'find').mockImplementation((filter) => {
      const matched = orders.filter((o) => {
        if (filter.clientId && String(o.clientId) !== String(filter.clientId)) return false;
        if (filter.freelancerId && String(o.freelancerId) !== String(filter.freelancerId))
          return false;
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
          const wrapped = matched.map(wrapOrderDoc);
          await Promise.all(
            wrapped.map(async (w) => {
              await w.populate('taskId');
              await w.populate('clientId');
              await w.populate('freelancerId');
            })
          );
          return wrapped;
        },
        then: (resolve, reject) => chain.exec().then(resolve, reject),
      };
      return chain;
    });
  });

  it('enforces order visibility and blocks unauthorized users from GET /api/orders/:id', async () => {
    const ownerRes = await request(app)
      .get(`/api/orders/${orderRec._id}`)
      .set('Authorization', `Bearer ${clientToken}`);
    expect(ownerRes.status).toBe(200);
    expect(ownerRes.body.order.agreedPricePaise).toBe(25000);
    expect(ownerRes.body.order.platformCommissionPaise).toBe(1250);
    expect(ownerRes.body.order.freelancerEarningsPaise).toBe(23750);
    expect(ownerRes.body.order.isEstimate).toBe(true);

    const thirdPartyRes = await request(app)
      .get(`/api/orders/${orderRec._id}`)
      .set('Authorization', `Bearer ${otherFreelancerToken}`);
    expect(thirdPartyRes.status).toBe(403);
  });

  it('blocks premature completion and enforces assigned-freelancer work submission without monetary tampering', async () => {
    // Client cannot mark In Progress order Completed before submission
    const prematureComplete = await request(app)
      .patch(`/api/orders/${orderRec._id}/complete`)
      .set('Authorization', `Bearer ${clientToken}`);
    expect(prematureComplete.status).toBe(400);
    expect(prematureComplete.body.code).toBe('INVALID_ORDER_TRANSITION');

    // Wrong freelancer cannot submit work
    const wrongFreelancerSubmit = await request(app)
      .patch(`/api/orders/${orderRec._id}/submit`)
      .set('Authorization', `Bearer ${otherFreelancerToken}`)
      .send({
        deliveryMessage: 'Attempt from an unassigned freelancer account.',
      });
    expect(wrongFreelancerSubmit.status).toBe(403);

    // Assigned freelancer submits work + attempts monetary tampering (must be ignored!)
    const submitRes = await request(app)
      .patch(`/api/orders/${orderRec._id}/submit`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        deliveryMessage: 'Completed all 6 DBMS experiments neatly with clean pencil ER diagrams.',
        submittedFiles: [
          {
            url: 'https://res.cloudinary.com/demo/raw/upload/dbms-lab.pdf',
            fileName: 'dbms-lab.pdf',
            fileSize: '1.2 MB',
            mimeType: 'application/pdf',
          },
        ],
        agreedPrice: 999999,
        paymentStatus: 'PAID',
        freelancerEarnings: 999999,
      });

    expect(submitRes.status).toBe(200);
    expect(submitRes.body.order.orderStatus).toBe('Submitted');
    expect(submitRes.body.order.agreedPricePaise).toBe(25000);
    expect(submitRes.body.order.platformCommissionPaise).toBe(1250);
    expect(submitRes.body.order.freelancerEarningsPaise).toBe(23750);
    expect(submitRes.body.order.paymentStatus).toBe('NOT_REQUIRED');
    expect(taskRec.status).toBe('Submitted');
  });

  it('allows only order client to complete Submitted order once and calculates summary estimates', async () => {
    await request(app)
      .patch(`/api/orders/${orderRec._id}/submit`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        deliveryMessage: 'Completed all 6 DBMS experiments neatly with clean pencil ER diagrams.',
      });

    const wrongClientComplete = await request(app)
      .patch(`/api/orders/${orderRec._id}/complete`)
      .set('Authorization', `Bearer ${otherClientToken}`);
    expect(wrongClientComplete.status).toBe(403);

    const completeRes = await request(app)
      .patch(`/api/orders/${orderRec._id}/complete`)
      .set('Authorization', `Bearer ${clientToken}`);

    expect(completeRes.status).toBe(200);
    expect(completeRes.body.order.orderStatus).toBe('Completed');
    expect(completeRes.body.order.paymentStatus).toBe('NOT_REQUIRED');
    expect(completeRes.body.order.payoutStatus).toBe('NOT_STARTED');
    expect(taskRec.status).toBe('Completed');
    expect(assignedFreelancer.completedJobs).toBe(17);
    expect(clientOwner.completedJobs).toBe(4);
    expect(completeRes.body.order.reviewWindowExpiresAt).toBeTruthy();

    // Double completion blocked
    const secondComplete = await request(app)
      .patch(`/api/orders/${orderRec._id}/complete`)
      .set('Authorization', `Bearer ${clientToken}`);
    expect(secondComplete.status).toBe(400);

    // Summary on GET /api/orders/my reflects estimated totals
    const myRes = await request(app)
      .get('/api/orders/my')
      .set('Authorization', `Bearer ${freelancerToken}`);
    expect(myRes.status).toBe(200);
    expect(myRes.body.summary).toEqual({
      paymentSupported: false,
      isEstimate: true,
      currency: 'INR',
      completedOrderCount: 1,
      totalAgreedPaise: 25000,
      totalAgreed: 250,
      totalEstimatedCommissionPaise: 1250,
      totalEstimatedCommission: 12.5,
      totalEstimatedEarningsPaise: 23750,
      totalEstimatedEarnings: 237.5,
    });
  });
});
