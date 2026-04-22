// server.js
// ─────────────────────────────────────────────────────────────
// ENTRY POINT
//
// Middleware execution order (top → bottom):
//   1. dotenv          — loads .env variables first
//   2. express.json()  — parses JSON request bodies
//   3. logger          — logs every request globally
//   4. routes          — public + protected route handlers
//   5. 404 handler     — catches requests to unknown paths
//   6. errorHandler    — MUST be last; catches all next(err) calls
// ─────────────────────────────────────────────────────────────

// ── 1. Load environment variables from .env ───────────────────
require('dotenv').config();

const express      = require('express');
const logger       = require('./middleware/logger');
const errorHandler = require('./middleware/errorHandler');
const routes       = require('./routes/protected');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── 2. Built-in middleware: parse JSON bodies ──────────────────
// Required so req.body works for POST /token
app.use(express.json());

// ── 3. Global logging middleware ──────────────────────────────
// Runs before every request; logs method, URL, and timestamp
app.use(logger);

// ── 4. Mount all routes ───────────────────────────────────────
// Routes are defined in routes/protected.js:
//   GET  /            → public welcome message
//   POST /token       → generate a JWT
//   GET  /protected   → requires valid JWT (auth middleware inside)
//   GET  /error       → triggers the error handler
app.use('/', routes);

// ── 5. 404 handler ────────────────────────────────────────────
// Catches any request that didn't match a route above.
// Passes a custom error to the error handler.
app.use((req, res, next) => {
  const err        = new Error(`Route not found: ${req.originalUrl}`);
  err.statusCode   = 404;
  next(err);
});

// ── 6. Global error handling middleware ───────────────────────
// MUST be registered last and MUST have exactly 4 parameters.
// Catches every error passed via next(err) from anywhere.
app.use(errorHandler);

// ── Start the server ──────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 Server running on http://localhost:${PORT}`);
  console.log(`   NODE_ENV : ${process.env.NODE_ENV || 'development'}`);
  console.log(`   JWT_SECRET is ${process.env.JWT_SECRET ? 'loaded ✅' : 'MISSING ❌'}\n`);
});
