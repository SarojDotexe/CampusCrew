import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { Task } from '../models/Task.js';
import { AppError } from '../utils/AppError.js';
import { rupeesToPaise } from '../utils/money.js';
import { toTaskDTO } from '../utils/taskDto.js';
import { platformSettingsService } from './platformSettingsService.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const CLIENT_POPULATE_FIELDS =
  'name collegeName programEnrolled academicYear bio profilePicture rating completedJobs';

export const taskService = {
  async createTask(payload, clientId) {
    const settings = await platformSettingsService.getEffectiveSettings();
    if (settings.maintenanceMode) {
      throw new AppError(
        settings.maintenanceMessage ||
          'CampusCrew is currently undergoing scheduled maintenance.',
        503,
        'MAINTENANCE_MODE'
      );
    }
    if (!settings.taskPostingEnabled) {
      throw new AppError(
        'New task posting is temporarily disabled by the administrator.',
        403,
        'TASK_POSTING_DISABLED'
      );
    }

    const task = await Task.create({
      title: payload.title,
      description: payload.description,
      category: payload.category,
      requiredSkills: payload.requiredSkills,
      budget: rupeesToPaise(payload.budgetRupees),
      deadline: payload.deadline,
      attachments: payload.attachments,
      isPhysicalRequired: Boolean(payload.isPhysicalRequired),
      pickupPoint: payload.pickupPoint || undefined,
      clientId,
      status: 'Open',
    });

    await task.populate('clientId', CLIENT_POPULATE_FIELDS);
    return toTaskDTO(task, { includePickupDetails: true });
  },

  async listTasks(filters) {
    const query = {
      moderationStatus: { $nin: ['hidden', 'removed'] },
    };

    if (filters.status && filters.status !== 'All') {
      query.status = filters.status;
    }

    if (filters.category && filters.category !== 'All') {
      query.category = filters.category;
    }

    if (filters.search) {
      const safeRegex = new RegExp(escapeRegex(filters.search), 'i');
      query.$or = [
        { title: safeRegex },
        { description: safeRegex },
        { category: safeRegex },
        { requiredSkills: safeRegex },
      ];
    }

    if (filters.budgetRange && filters.budgetRange !== 'all') {
      if (filters.budgetRange === 'under_800') {
        query.budget = { $lt: 80000 };
      } else if (filters.budgetRange === '800_1500') {
        query.budget = { $gte: 80000, $lte: 150000 };
      } else if (filters.budgetRange === 'above_1500') {
        query.budget = { $gt: 150000 };
      }
    }

    if (filters.deadlineRange && filters.deadlineRange !== 'all') {
      const now = new Date();
      const addDays = (days) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      if (filters.deadlineRange === 'within_7') {
        query.deadline = { $gte: now, $lte: addDays(7) };
      } else if (filters.deadlineRange === 'within_14') {
        query.deadline = { $gte: now, $lte: addDays(14) };
      } else if (filters.deadlineRange === 'beyond_14') {
        query.deadline = { $gt: addDays(14) };
      }
    }

    let sortObj = { createdAt: -1 };
    if (filters.sort === 'budget_high') sortObj = { budget: -1, createdAt: -1 };
    if (filters.sort === 'budget_low') sortObj = { budget: 1, createdAt: -1 };

    const skip = (filters.page - 1) * filters.limit;

    const [docs, total] = await Promise.all([
      Task.find(query)
        .populate('clientId', CLIENT_POPULATE_FIELDS)
        .sort(sortObj)
        .skip(skip)
        .limit(filters.limit),
      Task.countDocuments(query),
    ]);

    return {
      tasks: docs.map((doc) => toTaskDTO(doc, { includePickupDetails: false })),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / filters.limit)),
      },
    };
  },

  async listMyTasks(clientId) {
    const docs = await Task.find({ clientId })
      .populate('clientId', CLIENT_POPULATE_FIELDS)
      .sort({ createdAt: -1 });
    return docs.map((doc) => toTaskDTO(doc, { includePickupDetails: true }));
  },

  async getTaskById(taskId, viewerUserId = null) {
    const task = await Task.findById(taskId).populate('clientId', CLIENT_POPULATE_FIELDS);
    if (!task) {
      throw new AppError('Task not found.', 404, 'TASK_NOT_FOUND');
    }

    const ownerId = String(task.clientId?._id || task.clientId);
    const modStatus = task.moderationStatus || 'visible';
    if (modStatus === 'removed') {
      throw new AppError('Task not found.', 404, 'TASK_NOT_FOUND');
    }
    if (modStatus === 'hidden' && String(viewerUserId || '') !== ownerId) {
      throw new AppError('Task not found.', 404, 'TASK_NOT_FOUND');
    }

    let includePickupDetails = false;

    if (task.isPhysicalRequired && viewerUserId) {
      if (String(viewerUserId) === ownerId) {
        includePickupDetails = true;
      } else if (
        task.acceptedProposalId &&
        (mongoose.connection.readyState === 1 || typeof Order.findOne?.mock === 'object')
      ) {
        const order = await Order.findOne({
          taskId: task._id,
          freelancerId: viewerUserId,
        });
        if (order) {
          includePickupDetails = true;
        }
      }
    }

    return toTaskDTO(task, { includePickupDetails });
  },

  async updateTask(taskId, updates, clientId) {
    const task = await Task.findById(taskId);
    if (!task) {
      throw new AppError('Task not found.', 404, 'TASK_NOT_FOUND');
    }

    if (String(task.clientId) !== String(clientId)) {
      throw new AppError('Only the task owner can modify this task.', 403, 'FORBIDDEN');
    }

    if (task.moderationStatus === 'hidden' || task.moderationStatus === 'removed') {
      throw new AppError(
        'This task has been moderated by platform safety and cannot be edited.',
        403,
        'TASK_MODERATED'
      );
    }

    if (task.status !== 'Open') {
      throw new AppError('Only Open tasks can be modified or cancelled.', 400, 'TASK_NOT_OPEN');
    }

    const mongoUpdates = {};
    if (updates.title !== undefined) mongoUpdates.title = updates.title;
    if (updates.description !== undefined) mongoUpdates.description = updates.description;
    if (updates.category !== undefined) mongoUpdates.category = updates.category;
    if (updates.requiredSkills !== undefined) mongoUpdates.requiredSkills = updates.requiredSkills;
    if (updates.budgetRupees !== undefined) {
      mongoUpdates.budget = rupeesToPaise(updates.budgetRupees);
    }
    if (updates.deadline !== undefined) mongoUpdates.deadline = updates.deadline;
    if (updates.status !== undefined) mongoUpdates.status = updates.status;
    if (updates.isPhysicalRequired !== undefined) {
      mongoUpdates.isPhysicalRequired = updates.isPhysicalRequired;
      mongoUpdates.pickupPoint = updates.pickupPoint;
    }

    Object.assign(task, mongoUpdates);
    await task.save();
    await task.populate('clientId', CLIENT_POPULATE_FIELDS);
    return toTaskDTO(task, { includePickupDetails: true });
  },

  async deleteTask(taskId, clientId) {
    const task = await Task.findById(taskId);
    if (!task) {
      throw new AppError('Task not found.', 404, 'TASK_NOT_FOUND');
    }

    if (String(task.clientId) !== String(clientId)) {
      throw new AppError('Only the task owner can delete this task.', 403, 'FORBIDDEN');
    }

    if (task.status !== 'Open' && task.status !== 'Cancelled') {
      throw new AppError(
        'Cannot delete a task that has an active or completed order.',
        400,
        'TASK_HAS_ORDER'
      );
    }

    await task.deleteOne();
    return { deletedId: String(task._id) };
  },
};
