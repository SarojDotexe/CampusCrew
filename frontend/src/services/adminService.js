import api from './api';

export const adminService = {
  async getDashboard() {
    const { data } = await api.get('/admin/dashboard');
    return data.dashboard;
  },

  async listUsers(params = {}) {
    const { data } = await api.get('/admin/users', { params });
    return { users: data.users || [], pagination: data.pagination };
  },

  async getUserDetails(userId) {
    const { data } = await api.get(`/admin/users/${userId}`);
    return { user: data.user, activitySummary: data.activitySummary };
  },

  async suspendUser(userId, payload) {
    const { data } = await api.patch(`/admin/users/${userId}/suspend`, payload);
    return data.user;
  },

  async banUser(userId, payload) {
    const { data } = await api.patch(`/admin/users/${userId}/ban`, payload);
    return data.user;
  },

  async reactivateUser(userId, payload) {
    const { data } = await api.patch(`/admin/users/${userId}/reactivate`, payload);
    return data.user;
  },

  async revokeUserSessions(userId, payload) {
    const { data } = await api.post(`/admin/users/${userId}/revoke-sessions`, payload);
    return data.user;
  },

  async listTasks(params = {}) {
    const { data } = await api.get('/admin/tasks', { params });
    return { tasks: data.tasks || [], pagination: data.pagination };
  },

  async moderateTask(taskId, payload) {
    const { data } = await api.patch(`/admin/tasks/${taskId}/moderate`, payload);
    return data.task;
  },

  async listOrders(params = {}) {
    const { data } = await api.get('/admin/orders', { params });
    return { orders: data.orders || [], pagination: data.pagination };
  },

  async getOrderDetails(orderId) {
    const { data } = await api.get(`/admin/orders/${orderId}`);
    return { order: data.order, relatedReports: data.relatedReports };
  },

  async listReviews(params = {}) {
    const { data } = await api.get('/admin/reviews', { params });
    return { reviews: data.reviews || [], pagination: data.pagination };
  },

  async moderateReview(reviewId, payload) {
    const { data } = await api.patch(`/admin/reviews/${reviewId}/moderate`, payload);
    return data.review;
  },

  async listReports(params = {}) {
    const { data } = await api.get('/admin/reports', { params });
    return {
      reports: data.reports || [],
      summary: data.summary || {},
      pagination: data.pagination,
    };
  },

  async resolveReport(reportId, payload) {
    const { data } = await api.patch(`/admin/reports/${reportId}`, payload);
    return data.report;
  },

  async listAnnouncements(params = {}) {
    const { data } = await api.get('/admin/announcements', { params });
    return { announcements: data.announcements || [], pagination: data.pagination };
  },

  async createAnnouncement(payload) {
    const { data } = await api.post('/admin/announcements', payload);
    return data.announcement;
  },

  async deactivateAnnouncement(announcementId, payload) {
    const { data } = await api.patch(`/admin/announcements/${announcementId}/deactivate`, payload);
    return data.announcement;
  },

  async listAuditLogs(params = {}) {
    const { data } = await api.get('/admin/audit-logs', { params });
    return { logs: data.logs || [], pagination: data.pagination };
  },

  async getSettings() {
    const { data } = await api.get('/admin/settings');
    return data.settings;
  },

  async updateSettings(payload) {
    const { data } = await api.patch('/admin/settings', payload);
    return data.settings;
  },
};
