/**
 * Lightweight className concatenation helper.
 * Filters out falsy values without requiring external dependencies.
 */
export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}
