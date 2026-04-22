// middleware/errorHandler.js
// ─────────────────────────────────────────────────────────────
// GLOBAL ERROR HANDLING MIDDLEWARE
//
// Express identifies this as an error-handling middleware because
// it accepts FOUR parameters: (err, req, res, next).
//
// It must be registered LAST in server.js — after all routes —
// so it can catch errors passed via next(err) from anywhere.
// ─────────────────────────────────────────────────────────────

const errorHandler = (err, req, res, next) => {
  // Log the full stack trace to the server console for debugging.
  // In production you would pipe this to a logger (e.g. Winston / Sentry).
  console.error(`[ERROR] ${err.stack || err.message}`);

  // Determine the status code:
  // Use the error's own statusCode if set, otherwise default to 500.
  const statusCode = err.statusCode || 500;

  // Send a structured JSON error response to the client.
  // NOTE: Never leak raw stack traces to clients in production.
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    // Only include stack trace in development for easier debugging
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
