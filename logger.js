// middleware/logger.js
// ─────────────────────────────────────────────────────────────
// LOGGING MIDDLEWARE
// Runs globally on every incoming request.
// Logs: HTTP method, URL path, and the current timestamp.
// ─────────────────────────────────────────────────────────────

const logger = (req, res, next) => {
  const method    = req.method;               // e.g. GET, POST
  const url       = req.originalUrl;          // e.g. /protected
  const timestamp = new Date().toISOString(); // ISO 8601 timestamp

  console.log(`[${timestamp}] ${method} ${url}`);

  // IMPORTANT: Always call next() to pass control to the next middleware.
  // Without this, the request would hang indefinitely.
  next();
};

module.exports = logger;
