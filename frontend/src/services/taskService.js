import api from './api';
import { uploadService } from './uploadService';
import { parseSkillsInput } from '../utils/validators';

export const taskService = {
  async getAllTasks() {
    const { data } = await api.get('/tasks', { params: { status: 'All', limit: 50 } });
    return data.tasks || [];
  },

  async getTasksByClient() {
    const { data } = await api.get('/tasks/my');
    return data.tasks || [];
  },

  async getMarketplaceTasks(filters = {}) {
    const params = {
      status: 'Open',
      search: filters.search || undefined,
      category: filters.category && filters.category !== 'All' ? filters.category : undefined,
      budgetRange: filters.budgetRange || undefined,
      deadlineRange: filters.deadlineRange || undefined,
      sort: filters.sortBy || filters.sort || 'newest',
      page: filters.page || 1,
      limit: filters.limit || 24,
    };
    const { data } = await api.get('/tasks', { params });
    return data.tasks || [];
  },

  async getTaskById(taskId) {
    const { data } = await api.get(`/tasks/${taskId}`);
    return data.task;
  },

  async createTask(formValues) {
    const uploadedAttachments = await uploadService.uploadFiles(
      formValues.attachments || [],
      'tasks'
    );

    const payload = {
      title: formValues.title.trim(),
      description: formValues.description.trim(),
      category: formValues.category,
      requiredSkills: parseSkillsInput(formValues.skillsInput),
      budget: Number(formValues.budget),
      deadline: formValues.deadline,
      attachments: uploadedAttachments,
      isPhysicalRequired: Boolean(formValues.isPhysicalRequired),
      ...(formValues.isPhysicalRequired
        ? {
            pickupPoint: {
              locationName: formValues.pickupPoint?.locationName?.trim() || '',
              address: formValues.pickupPoint?.address?.trim() || '',
              city: formValues.pickupPoint?.city?.trim() || '',
              state: formValues.pickupPoint?.state?.trim() || '',
              pinCode: formValues.pickupPoint?.pinCode?.trim() || '',
              contactPhone: formValues.pickupPoint?.contactPhone?.trim() || '',
              instructions: formValues.pickupPoint?.instructions?.trim() || '',
            },
          }
        : {}),
    };

    const { data } = await api.post('/tasks', payload);
    return data.task;
  },

  async cancelTask(taskId) {
    const { data } = await api.patch(`/tasks/${taskId}`, { status: 'Cancelled' });
    return data.task;
  },
};
