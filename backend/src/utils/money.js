/**
 * Converts INR rupees (e.g. 250 or 250.5) to integer paise (25000 or 25050).
 */
export function rupeesToPaise(rupees) {
  const num = Number(rupees);
  if (!Number.isFinite(num)) {
    throw new Error('Monetary amount must be a valid number.');
  }
  return Math.round(num * 100);
}

/**
 * Converts integer paise (e.g. 25000) back to INR rupees (250).
 */
export function paiseToRupees(paise) {
  const num = Number(paise);
  if (!Number.isFinite(num)) return 0;
  return Number((num / 100).toFixed(2));
}
