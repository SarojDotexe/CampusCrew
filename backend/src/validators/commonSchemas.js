import { z } from 'zod';

/**
 * Validates that a URL string parses cleanly and uses http: or https: only,
 * preventing javascript: or data: URI XSS payloads in attachment links.
 */
export const httpUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'Attachment must use a valid http or https URL.' }
  );

/**
 * Shared file-attachment metadata schema for tasks, order submissions, and messages.
 */
export const attachmentMetadataSchema = z.object({
  url: httpUrlSchema,
  publicId: z.string().optional().default(''),
  fileName: z.string().trim().min(1, 'File name is required.').max(255),
  fileSize: z.string().optional().default(''),
  mimeType: z.string().optional().default(''),
});
