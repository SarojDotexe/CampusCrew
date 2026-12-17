/**
 * Format numeric amounts in INR (e.g., ₹250 or ₹12.50).
 */
export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  const hasDecimals = Math.round(num * 100) % 100 !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Format an ISO date string into a concise readable format (e.g., Dec 14, 2026).
 */
export function formatDate(dateStr) {
  if (!dateStr) return 'Flexible';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Format an ISO timestamp with both date and time (e.g., 16 Dec 2026, 4:32 pm).
 */
export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/**
 * Compute human-friendly days remaining until a deadline.
 */
export function formatDeadlineCountdown(dateStr) {
  if (!dateStr) return 'Flexible';
  const target = new Date(dateStr);
  const now = new Date();
  const diffMs = target.setHours(23, 59, 59, 999) - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Past due';
  if (diffDays === 0) return 'Due today';
  if (diffDays === 1) return '1 day left';
  return `${diffDays} days left`;
}

/**
 * Shared Badge variant mapping for Task, Proposal, and Order statuses.
 */
export function getStatusBadgeVariant(status) {
  switch (status) {
    case 'Open':
      return 'primary';
    case 'In Progress':
      return 'info';
    case 'Submitted':
    case 'Pending':
      return 'warning';
    case 'Completed':
    case 'Accepted':
      return 'success';
    case 'Cancelled':
    case 'Rejected':
      return 'danger';
    default:
      return 'default';
  }
}
