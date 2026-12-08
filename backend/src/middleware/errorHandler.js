import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(err, _req, res, _next) {
  let normalizedErr = err;
  if (err?.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      normalizedErr = new AppError('File exceeds maximum allowed size of 5 MB.', 400, 'FILE_TOO_LARGE');
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      normalizedErr = new AppError('Maximum 5 files can be uploaded per request.', 400, 'TOO_MANY_FILES');
    } else {
      normalizedErr = new AppError(err.message || 'File upload failed.', 400, 'UPLOAD_ERROR');
    }
  }

  const statusCode = normalizedErr.statusCode || 500;
  const isServerError = statusCode >= 500;

  if (isServerError && !env.isTest) {
    console.error('[CampusCrew API Error]', normalizedErr);
  }

  const payload = {
    success: false,
    message:
      isServerError && env.isProduction
        ? 'An internal server error occurred.'
        : normalizedErr.message || 'Request failed.',
    code: normalizedErr.code || (isServerError ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
  };

  if (normalizedErr.details) {
    payload.errors = normalizedErr.details;
  }

  if (!env.isProduction && normalizedErr.stack && isServerError) {
    payload.stack = normalizedErr.stack;
  }

  res.status(statusCode).json(payload);
}
