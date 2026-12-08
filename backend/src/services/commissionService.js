import { COMMISSION_CONFIG } from '../config/commission.js';
import { AppError } from '../utils/AppError.js';

/**
 * Centralized platform commission calculation service.
 *
 * Rules:
 * - Reads rate from COMMISSION_CONFIG (default 0.05 = 5%).
 * - Operates strictly on integer paise (INR) to avoid floating-point errors.
 * - Uses half-up integer rounding (Math.round) for platformCommission.
 * - Derives freelancerEarnings = agreedPricePaise - platformCommission so totals always balance.
 */
export const commissionService = {
  calculateOrderFinancials(agreedPricePaise, rateOverride = COMMISSION_CONFIG.rate) {
    if (!Number.isInteger(agreedPricePaise) || agreedPricePaise < 0) {
      throw new AppError(
        'Agreed project price must be a non-negative integer in paise.',
        400,
        'INVALID_MONETARY_AMOUNT'
      );
    }

    const commissionRate = Number(rateOverride);
    if (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 0.5) {
      throw new AppError('Invalid commission rate configured.', 500, 'COMMISSION_CONFIG_ERROR');
    }

    const platformCommission = Math.round(agreedPricePaise * commissionRate);
    const freelancerEarnings = agreedPricePaise - platformCommission;

    return {
      agreedPrice: agreedPricePaise,
      currency: COMMISSION_CONFIG.currency,
      commissionRate,
      platformCommission,
      freelancerEarnings,
    };
  },
};
