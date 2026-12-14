export const REVIEW_WINDOW_DAYS = 7;
export const REVIEW_WINDOW_MS = REVIEW_WINDOW_DAYS * 24 * 60 * 60 * 1000;
export const MAX_REVIEW_TAGS = 4;
export const MAX_REVIEW_COMMENT_LENGTH = 1000;
export const MAX_PRIVATE_FEEDBACK_LENGTH = 1000;
export const MAX_REPORT_DETAILS_LENGTH = 500;
export const MAX_REVIEW_EDITS = 1;

export const REVIEWER_ROLES = ['client', 'freelancer'];

export const REVIEW_VISIBILITY_STATUS_ENUM = [
  'pending_counterpart',
  'published',
  'hidden_by_moderation',
];

export const REVIEW_REVEAL_REASON_ENUM = ['both_submitted', 'window_expired', 'legacy'];

export const CLIENT_TO_FREELANCER_CATEGORIES = [
  'workQuality',
  'communication',
  'onTimeDelivery',
  'requirementUnderstanding',
  'professionalism',
];

export const FREELANCER_TO_CLIENT_CATEGORIES = [
  'communication',
  'requirementClarity',
  'professionalism',
  'responsiveness',
  'cooperation',
];

export const ALL_CATEGORY_KEYS = Array.from(
  new Set([...CLIENT_TO_FREELANCER_CATEGORIES, ...FREELANCER_TO_CLIENT_CATEGORIES])
);

export const CATEGORY_LABELS = {
  workQuality: 'Work Quality',
  communication: 'Communication',
  onTimeDelivery: 'On-Time Delivery',
  requirementUnderstanding: 'Understanding Requirements',
  professionalism: 'Professionalism',
  requirementClarity: 'Requirement Clarity',
  responsiveness: 'Responsiveness',
  cooperation: 'Cooperation',
};

export const CLIENT_TO_FREELANCER_TAGS = [
  'Excellent Work',
  'Delivered on Time',
  'Great Communication',
  'Followed Instructions',
  'Highly Recommended',
  'Smooth Physical Handover',
];

export const FREELANCER_TO_CLIENT_TAGS = [
  'Clear Requirements',
  'Fast Approval',
  'No Scope Creep',
  'Great Communication',
  'Very Cooperative',
  'Punctual Pickup / Handover',
  'Would Work Again',
];

export const PRIVATE_FEEDBACK_REASONS = [
  '',
  'Scope Creep / Unclear Instructions',
  'Delayed Delivery or Response',
  'Unprofessional Behaviour',
  'Off-Platform Payment Solicitation',
  'Safety / Physical Meeting Concern',
  'Other',
];

export const REPORT_REASON_ENUM = [
  'abusive_harassment',
  'false_or_spam',
  'private_info_leak',
  'off_platform_solicitation',
  'other',
];

export function getRequiredCategoriesForRole(reviewerRole) {
  return reviewerRole === 'freelancer'
    ? FREELANCER_TO_CLIENT_CATEGORIES
    : CLIENT_TO_FREELANCER_CATEGORIES;
}

export function getAllowedTagsForRole(reviewerRole) {
  return reviewerRole === 'freelancer' ? FREELANCER_TO_CLIENT_TAGS : CLIENT_TO_FREELANCER_TAGS;
}

/**
 * Deterministically calculates overall 1-5 rating (rounded to 1 decimal place) from the 5 categories.
 */
export function calculateOverallRatingFromCategories(categoryRatings, reviewerRole) {
  const keys = getRequiredCategoriesForRole(reviewerRole);
  const sum = keys.reduce((acc, key) => acc + Number(categoryRatings?.[key] || 0), 0);
  if (keys.length === 0) return 0;
  return Number((sum / keys.length).toFixed(1));
}
