import { env } from './env.js';

/**
 * Centralized platform commission configuration.
 * All monetary amounts in orders are stored in integer paise (INR).
 */
export const COMMISSION_CONFIG = {
  rate: env.commissionRate, // Default: 0.05 (5%)
  currency: 'INR',
};
