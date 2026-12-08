import { STORAGE_KEYS, USER_ROLES } from '../utils/constants';
import { parseSkillsInput } from '../utils/validators';
import { getDb, sanitizeUser, saveDb } from './mockDb';

// Future Express integration:
// import api from './api';

const delay = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Mock authentication service preserving async Promise contracts
 * ready to swap with POST /api/auth/login and POST /api/auth/register.
 */
export const authService = {
  async login({ email, password }) {
    await delay(350);
    // Future backend:
    // const { data } = await api.post('/auth/login', { email, password });
    // return data;

    const db = getDb();
    const normalizedEmail = email.trim().toLowerCase();
    const matchedUser = db.users.find(
      (u) => u.email.toLowerCase() === normalizedEmail && u.password === password
    );

    if (!matchedUser) {
      throw new Error('Invalid email or password. Try a demo account below.');
    }

    const safeUser = sanitizeUser(matchedUser);
    const mockToken = `cc_mock_jwt_${matchedUser.id}_${Date.now()}`;

    localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(safeUser));
    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, mockToken);

    return { user: safeUser, token: mockToken };
  },

  async register(formData) {
    await delay(400);
    // Future backend:
    // const { data } = await api.post('/auth/register', formData);
    // return data;

    const db = getDb();
    const normalizedEmail = formData.email.trim().toLowerCase();
    const existing = db.users.some((u) => u.email.toLowerCase() === normalizedEmail);

    if (existing) {
      throw new Error('An account with this email already exists.');
    }

    const isFreelancer = formData.role === USER_ROLES.FREELANCER;
    const newUser = {
      id: `user_${Date.now()}`,
      fullName: formData.fullName.trim(),
      email: normalizedEmail,
      password: formData.password,
      role: formData.role,
      college: isFreelancer ? formData.college.trim() : formData.college?.trim() || '',
      program: isFreelancer ? formData.program.trim() : '',
      academicYear: isFreelancer ? formData.academicYear : '',
      skills: isFreelancer ? parseSkillsInput(formData.skillsInput) : [],
      bio: isFreelancer ? formData.bio.trim() : '',
      avatar: '',
      ratingAvg: isFreelancer ? 0 : undefined,
      ratingCount: isFreelancer ? 0 : undefined,
      completedProjects: isFreelancer ? 0 : undefined,
      portfolio: isFreelancer ? [] : undefined,
      createdAt: new Date().toISOString(),
    };

    saveDb({
      ...db,
      users: [newUser, ...db.users],
    });

    const safeUser = sanitizeUser(newUser);
    const mockToken = `cc_mock_jwt_${newUser.id}_${Date.now()}`;

    localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(safeUser));
    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, mockToken);

    return { user: safeUser, token: mockToken };
  },

  logout() {
    localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
  },

  getStoredSession() {
    try {
      const rawUser = localStorage.getItem(STORAGE_KEYS.AUTH_USER);
      const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
      if (!rawUser || !token) return null;
      return { user: JSON.parse(rawUser), token };
    } catch {
      return null;
    }
  },
};
