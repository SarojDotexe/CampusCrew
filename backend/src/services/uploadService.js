import path from 'node:path';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import {
  resolveAttachmentMimeType,
  sanitizeDownloadFilename,
  sanitizeUploadFilenameOverride,
} from '../utils/attachmentFilename.js';

const ALLOWED_PURPOSES = new Set(['tasks', 'deliverables', 'messages', 'avatars']);

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function uploadStreamPromise(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      return resolve(result);
    });
    stream.end(buffer);
  });
}

export const uploadService = {
  async uploadFiles(files, userId, rawPurpose = 'tasks') {
    if (!Array.isArray(files) || files.length === 0) {
      throw new AppError('Please attach at least one file to upload.', 400, 'NO_FILES_PROVIDED');
    }

    if (!env.isTest && !isCloudinaryConfigured()) {
      throw new AppError(
        'Cloud file storage (Cloudinary) is not configured on the server.',
        503,
        'CLOUD_STORAGE_NOT_CONFIGURED'
      );
    }

    const purpose = ALLOWED_PURPOSES.has(rawPurpose) ? rawPurpose : 'tasks';
    const folder = `campuscrew/${purpose}/${userId}`;

    const uploaded = await Promise.all(
      files.map(async (file) => {
        const originalName = sanitizeDownloadFilename(
          path.posix.basename(String(file.originalname || 'attachment').replace(/\\/g, '/')),
          'attachment'
        );
        const resolvedMimeType = resolveAttachmentMimeType(originalName, file.mimetype, '');
        const isImage = resolvedMimeType.startsWith('image/');
        const filenameOverride = sanitizeUploadFilenameOverride(originalName, isImage);

        const result = await uploadStreamPromise(file.buffer, {
          folder,
          resource_type: isImage ? 'image' : 'raw',
          use_filename: true,
          unique_filename: true,
          filename_override: filenameOverride,
        });

        return {
          url: result.secure_url,
          publicId: result.public_id,
          fileName: originalName,
          fileSize: formatBytes(file.size),
          mimeType: resolvedMimeType,
        };
      })
    );

    return uploaded;
  },
};
