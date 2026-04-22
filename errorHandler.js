/**
 * Centralized Error Handling Middleware
 *
 * This must be registered LAST in the Express middleware chain (after all routes).
 * It catches all errors passed via next(error).
 *
 * Error types handled:
 * - Custom application errors (with statusCode)
 * - Mongoose validation errors (400)
 * - Mongoose cast errors (invalid ObjectId) (400)
 * - Mongoose duplicate key errors (409)
 * - MongoDB transaction write conflict errors (409)
 * - Generic unhandled errors (500)
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let details = null;

  // ── Mongoose Validation Error ──────────────────────────────────────────────
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // ── Mongoose CastError (e.g., invalid ObjectId) ───────────────────────────
  else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for field '${err.path}': ${err.value}`;
  }

  // ── MongoDB Duplicate Key Error ────────────────────────────────────────────
  else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `Duplicate value for '${field}'`;
  }

  // ── MongoDB Write Conflict (Concurrency / Race Condition) ─────────────────
  // Error code 112 = WriteConflict — happens when two transactions try to
  // modify the same document simultaneously. One wins, the other is rolled back.
  else if (err.code === 112 || (err.errorLabels && err.errorLabels.includes('TransientTransactionError'))) {
    statusCode = 409;
    message = 'Transaction conflict detected. Please retry the operation.';
  }

  // ── Log Internal Errors ────────────────────────────────────────────────────
  if (statusCode === 500) {
    console.error('🔥 Unhandled Error:', {
      message: err.message,
      stack: err.stack,
      path: req.path,
      method: req.method,
    });
  }

  // ── Send Error Response ────────────────────────────────────────────────────
  res.status(statusCode).json({
    success: false,
    message,
    ...(details && { details }),
    ...(process.env.NODE_ENV === 'development' && {
      stack: err.stack, // Only expose stack traces in development
    }),
  });
};

/**
 * 404 Not Found handler — for unrecognized routes.
 * Register this BEFORE the error handler but AFTER all routes.
 */
const notFoundHandler = (req, res, next) => {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.statusCode = 404;
  next(err);
};

module.exports = { errorHandler, notFoundHandler };
