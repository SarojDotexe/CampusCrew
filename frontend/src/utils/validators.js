import { USER_ROLES } from '../utils/constants';
import { isValidGoogleMapsUrl } from './maps';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email = '') {
  if (!email.trim()) return 'Email address is required.';
  if (!EMAIL_REGEX.test(email.trim())) return 'Please enter a valid email address.';
  return '';
}

export function validateLoginForm({ email, password }) {
  const errors = {};
  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;

  if (!password) {
    errors.password = 'Password is required.';
  } else if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  return errors;
}

export function validateRegistrationForm(values) {
  const errors = {};

  if (!values.fullName?.trim() || values.fullName.trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  if (!values.password) {
    errors.password = 'Password is required.';
  } else if (values.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (values.password !== values.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (values.role === USER_ROLES.FREELANCER) {
    if (!values.college?.trim()) {
      errors.college = 'College name is required for freelancers.';
    }
    if (!values.program?.trim()) {
      errors.program = 'Program enrolled is required for freelancers.';
    }
    if (!values.academicYear?.trim()) {
      errors.academicYear = 'Current academic year is required.';
    }
    const parsedSkills = parseSkillsInput(values.skillsInput);
    if (parsedSkills.length === 0) {
      errors.skillsInput = 'Add at least one skill (comma-separated).';
    }
    if (!values.bio?.trim() || values.bio.trim().length < 20) {
      errors.bio = 'Write a short bio of at least 20 characters.';
    }
  }

  return errors;
}

export function parseSkillsInput(skillsInput = '') {
  return skillsInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((skill, idx, arr) => arr.findIndex((x) => x.toLowerCase() === skill.toLowerCase()) === idx);
}

export function validateTaskForm(values) {
  const errors = {};

  if (!values.title?.trim() || values.title.trim().length < 6) {
    errors.title = 'Task title must be at least 6 characters.';
  }

  if (!values.description?.trim() || values.description.trim().length < 20) {
    errors.description = 'Provide a clear description of at least 20 characters.';
  }

  if (!values.category?.trim()) {
    errors.category = 'Please select a category.';
  }

  if (parseSkillsInput(values.skillsInput).length === 0) {
    errors.skillsInput = 'Add at least one required skill (comma-separated).';
  }

  const budgetNum = Number(values.budget);
  if (!values.budget || Number.isNaN(budgetNum) || budgetNum < 100) {
    errors.budget = 'Enter a valid student budget of at least ₹100.';
  }

  if (!values.deadline) {
    errors.deadline = 'Please select a target deadline.';
  } else {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const picked = new Date(values.deadline);
    if (picked < today) {
      errors.deadline = 'Deadline cannot be in the past.';
    }
  }

  if (values.isPhysicalRequired) {
    const pickup = values.pickupPoint || {};
    if (!pickup.locationName?.trim() || pickup.locationName.trim().length < 2) {
      errors['pickupPoint.locationName'] = 'Pickup point / location name is required.';
    }
    if (!pickup.address?.trim() || pickup.address.trim().length < 5) {
      errors['pickupPoint.address'] = 'Full pickup address is required.';
    }
    if (!pickup.city?.trim() || pickup.city.trim().length < 2) {
      errors['pickupPoint.city'] = 'City is required.';
    }
    if (!pickup.state?.trim() || pickup.state.trim().length < 2) {
      errors['pickupPoint.state'] = 'State is required.';
    }
    if (!/^\d{6}$/.test((pickup.pinCode || '').trim())) {
      errors['pickupPoint.pinCode'] = 'Enter a valid 6-digit PIN code.';
    }
    if (pickup.contactPhone?.trim()) {
      const cleanedPhone = pickup.contactPhone.trim().replace(/[\s\-()]/g, '');
      if (!/^\+?\d{10,15}$/.test(cleanedPhone)) {
        errors['pickupPoint.contactPhone'] = 'Enter a valid 10-15 digit phone number.';
      }
    }
    if (pickup.googleMapsUrl?.trim() && !isValidGoogleMapsUrl(pickup.googleMapsUrl)) {
      errors['pickupPoint.googleMapsUrl'] =
        'Enter a valid Google Maps link (e.g., https://maps.google.com/... or https://maps.app.goo.gl/...).';
    }
  }

  return errors;
}

export function validateProposalForm(values) {
  const errors = {};

  const priceNum = Number(values.proposedPrice);
  if (!values.proposedPrice || Number.isNaN(priceNum) || priceNum < 100) {
    errors.proposedPrice = 'Enter a proposed price of at least ₹100.';
  }

  const daysNum = Number(values.deliveryDays);
  if (!values.deliveryDays || Number.isNaN(daysNum) || daysNum < 1 || daysNum > 90) {
    errors.deliveryDays = 'Enter delivery time between 1 and 90 days.';
  }

  if (!values.coverMessage?.trim() || values.coverMessage.trim().length < 20) {
    errors.coverMessage = 'Write a short cover message of at least 20 characters.';
  }

  return errors;
}
