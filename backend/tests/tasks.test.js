import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { Task } from '../src/models/Task.js';
import { User } from '../src/models/User.js';

const inMemoryUsers = [];
const inMemoryTasks = [];

function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, {
    expiresIn: '1d',
  });
}

function wrapTaskDoc(record) {
  const doc = {
    ...record,
    async populate() {
      const client = inMemoryUsers.find((u) => String(u._id) === String(record.clientId));
      if (client) {
        this.clientId = { ...client };
      }
      return this;
    },
    async save() {
      const idx = inMemoryTasks.findIndex((t) => String(t._id) === String(this._id));
      const rawClientId =
        this.clientId && typeof this.clientId === 'object' && this.clientId._id
          ? this.clientId._id
          : this.clientId;
      const saved = {
        ...this,
        clientId: rawClientId,
        updatedAt: new Date(),
      };
      delete saved.populate;
      delete saved.save;
      delete saved.deleteOne;
      delete saved.toObject;
      if (idx !== -1) inMemoryTasks[idx] = saved;
      return this;
    },
    async deleteOne() {
      const idx = inMemoryTasks.findIndex((t) => String(t._id) === String(this._id));
      if (idx !== -1) inMemoryTasks.splice(idx, 1);
    },
    toObject() {
      return { ...this };
    },
  };
  return doc;
}

describe('Task Management APIs (Phase 5)', () => {
  let clientA;
  let clientB;
  let freelancer;
  let clientAToken;
  let clientBToken;
  let freelancerToken;

  beforeEach(() => {
    inMemoryUsers.length = 0;
    inMemoryTasks.length = 0;

    clientA = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Rohan Chatterjee',
      email: 'rohan@campus.edu',
      role: 'client',
      collegeName: 'Techno India University',
      programEnrolled: 'B.Tech IT',
      academicYear: '3rd Year',
      bio: 'Client A bio',
      rating: { average: 4.7, count: 3 },
      completedJobs: 3,
    };
    clientB = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Sneha Mukherjee',
      email: 'sneha@campus.edu',
      role: 'client',
      collegeName: 'Jadavpur University',
    };
    freelancer = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Ananya Roy',
      email: 'ananya@campus.edu',
      role: 'freelancer',
      collegeName: 'Techno India University',
    };

    inMemoryUsers.push(clientA, clientB, freelancer);
    clientAToken = signToken(clientA);
    clientBToken = signToken(clientB);
    freelancerToken = signToken(freelancer);

    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      return inMemoryUsers.find((u) => String(u._id) === String(id)) || null;
    });

    vi.spyOn(Task, 'create').mockImplementation(async (data) => {
      const record = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        proposalCount: 0,
        acceptedProposalId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      inMemoryTasks.push(record);
      return wrapTaskDoc(record);
    });

    vi.spyOn(Task, 'findById').mockImplementation((id) => {
      const found = inMemoryTasks.find((t) => String(t._id) === String(id));
      const doc = found ? wrapTaskDoc(found) : null;
      return {
        populate: async () => (doc ? doc.populate() : null),
        then: (resolve, reject) => Promise.resolve(doc).then(resolve, reject),
      };
    });

    vi.spyOn(Task, 'countDocuments').mockImplementation(async (query) => {
      return filterMockTasks(query).length;
    });

    vi.spyOn(Task, 'find').mockImplementation((query) => {
      let rows = filterMockTasks(query).map(wrapTaskDoc);
      const chain = {
        _skip: 0,
        _limit: 50,
        _sort: { createdAt: -1 },
        populate() {
          return chain;
        },
        sort(sortObj) {
          chain._sort = sortObj;
          return chain;
        },
        skip(n) {
          chain._skip = n;
          return chain;
        },
        limit(n) {
          chain._limit = n;
          return chain;
        },
        async exec() {
          if (chain._sort.budget === -1) rows.sort((a, b) => b.budget - a.budget);
          else if (chain._sort.budget === 1) rows.sort((a, b) => a.budget - b.budget);
          else rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

          const sliced = rows.slice(chain._skip, chain._skip + chain._limit);
          await Promise.all(sliced.map((d) => d.populate()));
          return sliced;
        },
        then: (resolve, reject) => chain.exec().then(resolve, reject),
      };
      return chain;
    });
  });

  function filterMockTasks(query = {}) {
    return inMemoryTasks.filter((task) => {
      if (query.status && task.status !== query.status) return false;
      if (query.category && task.category !== query.category) return false;
      if (query.clientId && String(task.clientId) !== String(query.clientId)) return false;
      if (query.budget?.$lt !== undefined && !(task.budget < query.budget.$lt)) return false;
      if (query.budget?.$gte !== undefined && !(task.budget >= query.budget.$gte)) return false;
      if (query.budget?.$lte !== undefined && !(task.budget <= query.budget.$lte)) return false;
      if (query.budget?.$gt !== undefined && !(task.budget > query.budget.$gt)) return false;
      if (query.$or) {
        const matchesOr = query.$or.some((cond) => {
          if (cond.title) return cond.title.test(task.title);
          if (cond.description) return cond.description.test(task.description);
          if (cond.category) return cond.category.test(task.category);
          if (cond.requiredSkills) return task.requiredSkills.some((s) => cond.requiredSkills.test(s));
          return false;
        });
        if (!matchesOr) return false;
      }
      return true;
    });
  }

  it('allows client to create a task and stores budget in integer paise', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${clientAToken}`)
      .send({
        title: 'Hand-Drawn Engineering Graphics Isometric Sheet',
        description: 'Need 2 A2 isometric engineering drawing sheets with clean title blocks.',
        category: 'Graphic Design',
        requiredSkills: ['Engineering Graphics', 'Hand Drawing'],
        budget: 250,
        deadline: '2026-12-28',
      });

    expect(res.status).toBe(201);
    expect(res.body.task.budget).toBe(250);
    expect(res.body.task.budgetPaise).toBe(25000);
    expect(inMemoryTasks[0].budget).toBe(25000);
    expect(res.body.task.clientName).toBe('Rohan Chatterjee');
    expect(res.body.task.clientRatingAvg).toBe(4.7);
    expect(res.body.task.clientRatingCount).toBe(3);
    expect(res.body.task.clientCompletedProjects).toBe(3);
    expect(res.body.task.clientProfile.ratingAvg).toBe(4.7);
  });

  it('blocks freelancers from creating tasks and rejects invalid budgets/past deadlines', async () => {
    const freelancerRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        title: 'Unauthorized Freelancer Task',
        description: 'Freelancers should receive 403 Forbidden when posting tasks.',
        category: 'Programming & Development',
        requiredSkills: ['React'],
        budget: 500,
        deadline: '2026-12-28',
      });
    expect(freelancerRes.status).toBe(403);

    const badDeadlineRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${clientAToken}`)
      .send({
        title: 'Past Deadline Task Validation',
        description: 'This task has a past deadline and too-low budget.',
        category: 'Programming & Development',
        requiredSkills: ['React'],
        budget: 50,
        deadline: '2020-01-01',
      });
    expect(badDeadlineRes.status).toBe(400);
    expect(badDeadlineRes.body.code).toBe('VALIDATION_ERROR');
  });

  it('lists, searches, filters, sorts, and paginates open tasks', async () => {
    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${clientAToken}`)
      .send({
        title: 'Handwritten DBMS Practical Lab Copy',
        description: 'Write 6 DBMS experiments neatly on ruled practical lab sheets.',
        category: 'Assignments & Documentation',
        requiredSkills: ['Lab Copies'],
        budget: 650,
        deadline: '2026-12-24',
      });

    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${clientBToken}`)
      .send({
        title: 'Full React Placement Portfolio Website',
        description: 'Responsive developer portfolio with 4 project case studies.',
        category: 'Programming & Development',
        requiredSkills: ['React', 'Tailwind CSS'],
        budget: 1800,
        deadline: '2026-12-26',
      });

    const searchRes = await request(app).get('/api/tasks?search=Handwritten');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.tasks).toHaveLength(1);
    expect(searchRes.body.tasks[0].title).toContain('Handwritten');
    expect(searchRes.body.tasks[0].clientRatingAvg).toBe(4.7);
    expect(searchRes.body.tasks[0].clientRatingCount).toBe(3);

    const sortedRes = await request(app).get('/api/tasks?sort=budget_high&limit=1&page=1');
    expect(sortedRes.status).toBe(200);
    expect(sortedRes.body.tasks).toHaveLength(1);
    expect(sortedRes.body.tasks[0].budget).toBe(1800);
    expect(sortedRes.body.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
  });

  it('returns only logged-in client tasks on GET /api/tasks/my and validates /:id', async () => {
    const createdA = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${clientAToken}`)
      .send({
        title: 'Client A Owned Task Item',
        description: 'Task belonging specifically to Client A for /my check.',
        category: 'Presentations & PPT',
        requiredSkills: ['PowerPoint'],
        budget: 700,
        deadline: '2026-12-25',
      });

    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${clientBToken}`)
      .send({
        title: 'Client B Owned Task Item',
        description: 'Task belonging specifically to Client B for /my check.',
        category: 'Video Editing',
        requiredSkills: ['Premiere Pro'],
        budget: 1200,
        deadline: '2026-12-25',
      });

    const myRes = await request(app)
      .get('/api/tasks/my')
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(myRes.status).toBe(200);
    expect(myRes.body.tasks).toHaveLength(1);
    expect(myRes.body.tasks[0].id).toBe(createdA.body.task.id);

    const invalidIdRes = await request(app).get('/api/tasks/not-an-object-id');
    expect(invalidIdRes.status).toBe(400);

    const detailRes = await request(app).get(`/api/tasks/${createdA.body.task.id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.task.clientProfile.fullName).toBe('Rohan Chatterjee');
  });

  it('prevents non-owners from updating or deleting tasks and allows owner mutations on Open tasks', async () => {
    const created = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${clientAToken}`)
      .send({
        title: 'Editable Student Task Item',
        description: 'Only Client A should be permitted to update or delete this task.',
        category: 'Research & Writing',
        requiredSkills: ['Academic Writing'],
        budget: 900,
        deadline: '2026-12-25',
      });
    const taskId = created.body.task.id;

    // Client B cannot modify Client A's task
    const unauthorizedPatch = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${clientBToken}`)
      .send({ title: 'Hijacked Task Title' });
    expect(unauthorizedPatch.status).toBe(403);

    // Client B cannot delete Client A's task
    const unauthorizedDelete = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${clientBToken}`);
    expect(unauthorizedDelete.status).toBe(403);

    // Client A can update budget
    const ownerPatch = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${clientAToken}`)
      .send({ budget: 1100 });
    expect(ownerPatch.status).toBe(200);
    expect(ownerPatch.body.task.budget).toBe(1100);
    expect(ownerPatch.body.task.budgetPaise).toBe(110000);

    // Client A can delete Open task
    const ownerDelete = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(ownerDelete.status).toBe(200);
    expect(inMemoryTasks).toHaveLength(0);
  });
});
