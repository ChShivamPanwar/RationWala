import mongoose from 'mongoose';

/**
 * Middleware factory that rejects malformed MongoDB ObjectId route params with 400.
 */
export function validateObjectId(...paramNames) {
  return (req, res, next) => {
    for (const name of paramNames) {
      if (req.params[name] && !mongoose.isValidObjectId(req.params[name])) {
        return res.status(400).json({ message: `Invalid ${name} format` });
      }
    }
    next();
  };
}

/**
 * Handles unknown /api/* endpoints cleanly.
 */
export function apiNotFound(_req, res) {
  res.status(404).json({ message: 'API route not found' });
}

/**
 * Centralized Express error handler.
 * Converts Mongoose CastError (invalid ObjectId) into 400 instead of 500
 * and hides internal stack details in production.
 */
export function errorHandler(err, _req, res, _next) {
  if (err?.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid ID format' });
  }

  const statusCode = err?.statusCode || err?.status || 500;
  const message = err?.message || 'Internal server error';

  if (process.env.NODE_ENV !== 'production') {
    console.error('Unhandled error:', err);
  }

  return res.status(statusCode).json({
    message,
    ...(process.env.NODE_ENV !== 'production' && err?.stack ? { stack: err.stack } : {}),
  });
}
