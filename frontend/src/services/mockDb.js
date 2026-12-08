import {
  INITIAL_CONVERSATIONS,
  INITIAL_MESSAGES,
  INITIAL_ORDERS,
  INITIAL_PROPOSALS,
  INITIAL_REVIEWS,
  INITIAL_TASKS,
  INITIAL_USERS,
} from '../data/mockData';
import { STORAGE_KEYS } from '../utils/constants';

/**
 * LocalStorage-backed mock database for the CampusCrew V1 prototype.
 * Automatically seeds realistic initial data on first load and persists mutations.
 */
function createSeedData() {
  return {
    users: INITIAL_USERS,
    tasks: INITIAL_TASKS,
    proposals: INITIAL_PROPOSALS,
    orders: INITIAL_ORDERS,
    conversations: INITIAL_CONVERSATIONS,
    messages: INITIAL_MESSAGES,
    reviews: INITIAL_REVIEWS,
  };
}

export function getDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DB);
    if (!raw) {
      const seed = createSeedData();
      localStorage.setItem(STORAGE_KEYS.DB, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    const seed = createSeedData();
    return {
      ...seed,
      ...parsed,
      proposals:
        Array.isArray(parsed.proposals) && parsed.proposals.length > 0
          ? parsed.proposals
          : seed.proposals,
      orders:
        Array.isArray(parsed.orders) && parsed.orders.length > 0 ? parsed.orders : seed.orders,
      conversations:
        Array.isArray(parsed.conversations) && parsed.conversations.length > 0
          ? parsed.conversations
          : seed.conversations,
      messages:
        Array.isArray(parsed.messages) && parsed.messages.length > 0
          ? parsed.messages
          : seed.messages,
      reviews:
        Array.isArray(parsed.reviews) && parsed.reviews.length > 0 ? parsed.reviews : seed.reviews,
    };
  } catch {
    const seed = createSeedData();
    localStorage.setItem(STORAGE_KEYS.DB, JSON.stringify(seed));
    return seed;
  }
}

export function saveDb(nextDb) {
  localStorage.setItem(STORAGE_KEYS.DB, JSON.stringify(nextDb));
  return nextDb;
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { password: _removed, ...safeUser } = user;
  return safeUser;
}
