export const APP_NAME = 'CampusCrew';
export const APP_TAGLINE = 'Students. Skills. Opportunities.';

export const USER_ROLES = {
  CLIENT: 'client',
  FREELANCER: 'freelancer',
  ADMIN: 'admin',
};

export function getRoleDashboardPath(role) {
  if (role === USER_ROLES.ADMIN) return '/admin/dashboard';
  if (role === USER_ROLES.FREELANCER) return '/freelancer/dashboard';
  return '/client/dashboard';
}

export const TASK_CATEGORIES = [
  'Programming & Development',
  'Presentations & PPT',
  'Assignments & Documentation',
  'Graphic Design',
  'Video Editing',
  'Research & Writing',
];

export const TASK_STATUSES = {
  OPEN: 'Open',
  IN_PROGRESS: 'In Progress',
  SUBMITTED: 'Submitted',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const PROPOSAL_STATUSES = {
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
};

export const ACADEMIC_YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Masters / PG',
];

export const THEME_MODES = {
  LIGHT: 'light',
  DARK: 'dark',
};

export const STORAGE_KEYS = {
  DB: 'campuscrew_db_v1',
  AUTH_USER: 'campuscrew_auth_user_v1',
  AUTH_TOKEN: 'campuscrew_auth_token_v1',
  THEME: 'campuscrew_theme_v1',
};

export const REVIEW_WINDOW_DAYS = 7;
export const MAX_REVIEW_TAGS = 4;
export const MAX_REVIEW_COMMENT_LENGTH = 1000;
export const MAX_PRIVATE_FEEDBACK_LENGTH = 1000;

export const CLIENT_TO_FREELANCER_CATEGORIES = [
  { key: 'workQuality', label: 'Work Quality', hint: 'Accuracy, neatness, and quality of deliverables' },
  { key: 'communication', label: 'Communication', hint: 'Clarity and responsiveness in chat' },
  { key: 'onTimeDelivery', label: 'On-Time Delivery', hint: 'Met the agreed deadline or handover time' },
  { key: 'requirementUnderstanding', label: 'Understanding Requirements', hint: 'Followed scope, formatting, and guidelines' },
  { key: 'professionalism', label: 'Professionalism', hint: 'Respectful conduct and reliability' },
];

export const FREELANCER_TO_CLIENT_CATEGORIES = [
  { key: 'communication', label: 'Communication', hint: 'Clear and respectful messages' },
  { key: 'requirementClarity', label: 'Requirement Clarity', hint: 'Clear task scope and helpful materials' },
  { key: 'professionalism', label: 'Professionalism', hint: 'Fair conduct and honored agreed price' },
  { key: 'responsiveness', label: 'Responsiveness', hint: 'Timely replies and work approval' },
  { key: 'cooperation', label: 'Cooperation', hint: 'Reasonable feedback without scope creep' },
];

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
  { value: '', label: 'Select a category (optional)' },
  { value: 'Scope Creep / Unclear Instructions', label: 'Scope Creep / Unclear Instructions' },
  { value: 'Delayed Delivery or Response', label: 'Delayed Delivery or Response' },
  { value: 'Unprofessional Behaviour', label: 'Unprofessional Behaviour' },
  { value: 'Off-Platform Payment Solicitation', label: 'Off-Platform Payment Solicitation' },
  { value: 'Safety / Physical Meeting Concern', label: 'Safety / Physical Meeting Concern' },
  { value: 'Other', label: 'Other' },
];

export const REVIEW_REPORT_REASONS = [
  { value: 'abusive_harassment', label: 'Abusive language or personal harassment' },
  { value: 'false_or_spam', label: 'False claim, spam, or irrelevant review' },
  { value: 'private_info_leak', label: 'Shares phone number, address, or private info' },
  { value: 'off_platform_solicitation', label: 'Promotes off-platform scam or suspicious link' },
  { value: 'other', label: 'Other policy violation' },
];

export const REPORT_CATEGORIES = [
  { value: 'fraud_scam', label: 'Fraud or Scam Attempt' },
  { value: 'off_platform_payment', label: 'Off-Platform Payment Solicitation' },
  { value: 'harassment', label: 'Harassment or Abusive Conduct' },
  { value: 'fake_listing', label: 'Fake or Misleading Task Listing' },
  { value: 'spam', label: 'Spam or Duplicate Promotions' },
  { value: 'inappropriate_content', label: 'Inappropriate or Prohibited Content' },
  { value: 'non_delivery', label: 'Non-Delivery or Agreement Breach' },
  { value: 'other', label: 'Other Policy Violation' },
];
