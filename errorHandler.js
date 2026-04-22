/**
 * Centralized Error Handling Middleware
 * Must be registered LAST in Express (after all routes).
 * Catches errors forwarded via next(error).
 */
const errorHandler = (err, req, res, next) => {
  // Log error for server-side debugging
  if (process.env.NODE_ENV === 'development') {
    console.error(`[ERROR] ${err.name}: ${err.message}`);
    console.error(err.stack);
  } else {
    console.error(`[ERROR] ${err.message}`);
  }

  // ── Mongoose Validation Error ──────────────────────────────────────────────
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: 'Validation Error',
      errors: messages,
    });
  }

  // ── Mongoose Duplicate Key Error (e.g., unique email) ─────────────────────
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(409).json({
      success: false,
      message: `An account with this ${field} already exists.`,
    });
  }

  // ── Mongoose CastError (invalid ObjectId) ─────────────────────────────────
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid value for field: ${err.path}`,
    });
  }

  // ── Custom App Errors (with statusCode set manually) ──────────────────────
  if (err.statusCode) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  }

  // ── Generic / Unhandled Errors ─────────────────────────────────────────────
  res.status(500).json({
    success: false,
    message:
      process.env.NODE_ENV === 'development'
        ? err.message
        : 'Internal Server Error. Please try again later.',
  });
};

module.exports = errorHandler;
