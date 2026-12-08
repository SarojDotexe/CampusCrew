import { AppError } from '../utils/AppError.js';

/**
 * Reusable Zod validation middleware for request body, query, and route params.
 * Usage: validate({ body: myZodSchema })
 */
export function validate(schemas = {}) {
  return (req, _res, next) => {
    try {
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      next();
    } catch (err) {
      if (err?.name === 'ZodError') {
        const formatted = err.errors.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        }));
        return next(
          new AppError(
            formatted[0]?.message || 'Validation failed.',
            400,
            'VALIDATION_ERROR',
            formatted
          )
        );
      }
      next(err);
    }
  };
}
