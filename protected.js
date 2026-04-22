// routes/protected.js
// ─────────────────────────────────────────────────────────────
// ROUTE DEFINITIONS
// Contains all routes — public, protected, and test routes.
// The `authenticate` middleware is applied per-route, not globally.
// ─────────────────────────────────────────────────────────────

const express      = require('express');
const jwt          = require('jsonwebtoken');
const authenticate = require('../middleware/auth');

const router = express.Router();

// ── PUBLIC ROUTE ──────────────────────────────────────────────
// GET /
// No authentication required. Anyone can reach this.
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to the Express Middleware Demo! 🚀',
    hint:    'POST /token to get a JWT, then call GET /protected.',
  });
});

// ── TOKEN GENERATION ROUTE ────────────────────────────────────
// POST /token
// Accepts a username in the request body and returns a signed JWT.
// In a real app, you would validate credentials against a database here.
router.post('/token', (req, res) => {
  const { username } = req.body;

  if (!username) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a "username" in the request body.',
    });
  }

  // Sign a token with the user payload; expires in 1 hour
  const token = jwt.sign(
    { username, role: 'user' },   // payload  — will be decoded into req.user
    process.env.JWT_SECRET,        // secret   — stored in .env
    { expiresIn: '1h' }            // options
  );

  res.json({
    success: true,
    message: 'Token generated successfully.',
    token,                         // copy this value into the Authorization header
  });
});

// ── PROTECTED ROUTE ───────────────────────────────────────────
// GET /protected
// The `authenticate` middleware runs before the route handler.
// If the token is missing / invalid, it returns 401 and stops here.
// If valid, req.user is populated and we continue to the handler.
router.get('/protected', authenticate, (req, res) => {
  res.json({
    success: true,
    message: `Hello, ${req.user.username}! You accessed a protected route. 🔒`,
    user:    req.user,   // decoded JWT payload
  });
});

// ── ERROR TEST ROUTE ──────────────────────────────────────────
// GET /error
// Intentionally throws an error to demonstrate the error handler.
// Passing an error object to next() skips all regular middleware
// and jumps straight to the errorHandler middleware.
router.get('/error', (req, res, next) => {
  const err        = new Error('This is a simulated server error!');
  err.statusCode   = 500;
  next(err);         // hand off to errorHandler.js
});

module.exports = router;
