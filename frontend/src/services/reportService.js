import api from './api';

export const reportService = {
  async getPlatformStatus() {
    const { data } = await api.get('/platform/status');
    return {
      settings: data.settings || null,
      announcements: Array.isArray(data.announcements) ? data.announcements : [],
    };
  },

  async createReport(payload) {
    const { data } = await api.post('/reports', payload);
    return data.report;
  },

  async getMyReports() {
    const { data } = await api.get('/reports/my');
    return data.reports || [];
  },
};
