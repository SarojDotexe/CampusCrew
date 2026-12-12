import api, { setAuthToken } from './api';
import { STORAGE_KEYS } from '../utils/constants';

function clearLegacyMockStorage() {
  localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
  localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
}

export const authService = {
  async login({ email, password }) {
    clearLegacyMockStorage();
    const { data } = await api.post('/auth/login', { email, password });
    setAuthToken(data.token);
    return { user: data.user, token: data.token };
  },

  async register(formData) {
    clearLegacyMockStorage();
    const { data } = await api.post('/auth/register', formData);
    setAuthToken(data.token);
    return { user: data.user, token: data.token };
  },

  async logout() {
    clearLegacyMockStorage();
    setAuthToken(null);
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network failures during client logout cleanup
    }
  },

  async getMe() {
    clearLegacyMockStorage();
    const { data } = await api.get('/auth/me');
    return data.user;
  },

  async updateProfile(updates) {
    const { data } = await api.patch('/auth/profile', updates);
    return data.user;
  },

  async acknowledgeChatSafety() {
    const { data } = await api.post('/auth/chat-safety-ack');
    return data.user;
  },
};
