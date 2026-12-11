import { z } from 'zod';
import { httpUrlSchema } from './commonSchemas.js';

const ACADEMIC_YEAR_VALUES = ['', '1st Year', '2nd Year', '3rd Year', '4th Year', 'Masters / PG'];

function normalizeSkills(val) {
  if (Array.isArray(val)) {
    return val.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    fullName: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().email('Please provide a valid email address.').toLowerCase(),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters.')
      .max(128, 'Password is too long.'),
    role: z.enum(['client', 'freelancer'], {
      errorMap: () => ({ message: 'Role must be either client or freelancer.' }),
    }),
    collegeName: z.string().trim().max(150).optional(),
    college: z.string().trim().max(150).optional(),
    programEnrolled: z.string().trim().max(150).optional(),
    program: z.string().trim().max(150).optional(),
    academicYear: z.enum(ACADEMIC_YEAR_VALUES).optional().default(''),
    skills: z.union([z.array(z.string()), z.string()]).optional(),
    skillsInput: z.string().optional(),
    bio: z.string().trim().max(1000).optional().default(''),
  })
  .superRefine((data, ctx) => {
    const resolvedName = data.name || data.fullName;
    if (!resolvedName || resolvedName.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['name'],
        message: 'Full name must be at least 2 characters.',
      });
    }

    if (data.role === 'freelancer') {
      const college = (data.collegeName || data.college || '').trim();
      const program = (data.programEnrolled || data.program || '').trim();
      const skills = normalizeSkills(data.skills ?? data.skillsInput);

      if (!college) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['collegeName'],
          message: 'College name is required for freelancers.',
        });
      }
      if (!program) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['programEnrolled'],
          message: 'Program enrolled is required for freelancers.',
        });
      }
      if (!data.academicYear) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['academicYear'],
          message: 'Academic year is required for freelancers.',
        });
      }
      if (skills.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['skills'],
          message: 'At least one skill is required for freelancers.',
        });
      }
      if (!data.bio || data.bio.trim().length < 20) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['bio'],
          message: 'Short bio must be at least 20 characters for freelancers.',
        });
      }
    }
  })
  .transform((data) => ({
    name: (data.name || data.fullName).trim(),
    email: data.email,
    password: data.password,
    role: data.role,
    collegeName: (data.collegeName || data.college || '').trim(),
    programEnrolled: (data.programEnrolled || data.program || '').trim(),
    academicYear: data.academicYear || '',
    skills: normalizeSkills(data.skills ?? data.skillsInput),
    bio: (data.bio || '').trim(),
  }));

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    fullName: z.string().trim().min(2).max(100).optional(),
    collegeName: z.string().trim().max(150).optional(),
    college: z.string().trim().max(150).optional(),
    programEnrolled: z.string().trim().max(150).optional(),
    program: z.string().trim().max(150).optional(),
    academicYear: z.enum(ACADEMIC_YEAR_VALUES).optional(),
    skills: z.union([z.array(z.string()), z.string()]).optional(),
    bio: z.string().trim().max(1000).optional(),
    profilePicture: z
      .object({
        url: z.union([httpUrlSchema, z.literal('')]),
        publicId: z.string().max(255).optional().default(''),
      })
      .optional(),
  })
  .transform((data) => {
    const out = {};
    const resolvedName = data.name || data.fullName;
    if (resolvedName !== undefined) out.name = resolvedName.trim();
    const resolvedCollege = data.collegeName ?? data.college;
    if (resolvedCollege !== undefined) out.collegeName = resolvedCollege.trim();
    const resolvedProgram = data.programEnrolled ?? data.program;
    if (resolvedProgram !== undefined) out.programEnrolled = resolvedProgram.trim();
    if (data.academicYear !== undefined) out.academicYear = data.academicYear;
    if (data.skills !== undefined) out.skills = normalizeSkills(data.skills);
    if (data.bio !== undefined) out.bio = data.bio.trim();
    if (data.profilePicture !== undefined) {
      out.profilePicture = {
        url: data.profilePicture.url,
        publicId: data.profilePicture.publicId || '',
      };
    }
    return out;
  });
