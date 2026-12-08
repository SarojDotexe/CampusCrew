import { TASK_STATUSES } from '../utils/constants';
import { parseSkillsInput } from '../utils/validators';
import { getDb, saveDb } from './mockDb';

// Future Express integration:
// import api from './api';

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Task service wrapping localStorage mockDb with async contracts
 * matching future /api/tasks endpoints.
 */
export const taskService = {
  async getAllTasks() {
    await delay(150);
    const db = getDb();
    return [...db.tasks].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  async getTasksByClient(clientId) {
    await delay(150);
    const db = getDb();
    return db.tasks
      .filter((task) => task.clientId === clientId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  async getMarketplaceTasks(filters = {}) {
    await delay(150);
    const db = getDb();
    let list = db.tasks.filter((task) => task.status === TASK_STATUSES.OPEN);

    const query = (filters.search || '').trim().toLowerCase();
    if (query) {
      list = list.filter(
        (task) =>
          task.title.toLowerCase().includes(query) ||
          task.description.toLowerCase().includes(query) ||
          task.category.toLowerCase().includes(query) ||
          (task.clientName || '').toLowerCase().includes(query) ||
          (task.clientCollege || '').toLowerCase().includes(query) ||
          (task.requiredSkills || []).some((skill) => skill.toLowerCase().includes(query))
      );
    }

    if (filters.category && filters.category !== 'All') {
      list = list.filter((task) => task.category === filters.category);
    }

    if (filters.budgetRange && filters.budgetRange !== 'all') {
      if (filters.budgetRange === 'under_800') {
        list = list.filter((task) => Number(task.budget) < 800);
      } else if (filters.budgetRange === '800_1500') {
        list = list.filter((task) => Number(task.budget) >= 800 && Number(task.budget) <= 1500);
      } else if (filters.budgetRange === 'above_1500') {
        list = list.filter((task) => Number(task.budget) > 1500);
      }
    }

    if (filters.deadlineRange && filters.deadlineRange !== 'all') {
      const now = Date.now();
      list = list.filter((task) => {
        const target = new Date(task.deadline).setHours(23, 59, 59, 999);
        const daysLeft = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
        if (filters.deadlineRange === 'within_7') return daysLeft >= 0 && daysLeft <= 7;
        if (filters.deadlineRange === 'within_14') return daysLeft >= 0 && daysLeft <= 14;
        if (filters.deadlineRange === 'beyond_14') return daysLeft > 14;
        return true;
      });
    }

    const sortBy = filters.sortBy || 'newest';
    if (sortBy === 'budget_high') {
      list.sort((a, b) => Number(b.budget) - Number(a.budget));
    } else if (sortBy === 'budget_low') {
      list.sort((a, b) => Number(a.budget) - Number(b.budget));
    } else {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return list;
  },

  async getTaskById(taskId) {
    await delay(150);
    const db = getDb();
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found.');

    const clientUser = db.users.find((u) => u.id === task.clientId);
    return {
      ...task,
      clientProfile: clientUser
        ? {
            id: clientUser.id,
            fullName: clientUser.fullName,
            college: clientUser.college || task.clientCollege,
            program: clientUser.program || '',
            academicYear: clientUser.academicYear || '',
            bio: clientUser.bio || '',
          }
        : {
            id: task.clientId,
            fullName: task.clientName,
            college: task.clientCollege || 'Student Client',
          },
    };
  },

  async createTask(formValues, currentUser) {
    await delay(300);
    if (!currentUser) throw new Error('You must be logged in to post a task.');

    const db = getDb();
    const newTask = {
      id: `task_${Date.now()}`,
      clientId: currentUser.id,
      clientName: currentUser.fullName,
      clientCollege: currentUser.college || 'Student Client',
      title: formValues.title.trim(),
      description: formValues.description.trim(),
      category: formValues.category,
      requiredSkills: parseSkillsInput(formValues.skillsInput),
      budget: Number(formValues.budget),
      deadline: formValues.deadline,
      attachments: (formValues.attachments || []).map((file) => ({
        fileName: file.fileName,
        fileSize: file.fileSize,
        mimeType: file.mimeType || '',
      })),
      status: TASK_STATUSES.OPEN,
      proposalCount: 0,
      createdAt: new Date().toISOString(),
    };

    saveDb({
      ...db,
      tasks: [newTask, ...db.tasks],
    });

    return newTask;
  },

  async cancelTask(taskId, currentUser) {
    await delay(200);
    const db = getDb();
    const taskIndex = db.tasks.findIndex((t) => t.id === taskId);
    if (taskIndex === -1) throw new Error('Task not found.');

    const target = db.tasks[taskIndex];
    if (target.clientId !== currentUser?.id) {
      throw new Error('Only the task owner can cancel this task.');
    }
    if (target.status !== TASK_STATUSES.OPEN) {
      throw new Error('Only Open tasks can be cancelled.');
    }

    const updatedTask = { ...target, status: TASK_STATUSES.CANCELLED };
    const nextTasks = [...db.tasks];
    nextTasks[taskIndex] = updatedTask;

    saveDb({ ...db, tasks: nextTasks });
    return updatedTask;
  },
};
