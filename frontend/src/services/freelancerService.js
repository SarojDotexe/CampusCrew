import { USER_ROLES } from '../utils/constants';
import { getDb, sanitizeUser } from './mockDb';

const delay = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));

export const freelancerService = {
  async getFreelancerProfile(freelancerId) {
    await delay(150);
    const db = getDb();
    const user = db.users.find(
      (u) => u.id === freelancerId && u.role === USER_ROLES.FREELANCER
    );
    if (!user) throw new Error('Freelancer profile not found.');

    const reviews = db.reviews
      .filter((r) => r.freelancerId === freelancerId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return {
      freelancer: sanitizeUser(user),
      reviews,
    };
  },
};
