// middleware/auth.js
// ─────────────────────────────────────────────────────────────
// JWT AUTHENTICATION MIDDLEWARE
// Applied only to protected routes (not globally).
//
// Flow:
//   1. Read the Authorization header  →  "Bearer <token>"
//   2. Extract the token string
//   3. Verify signature & expiry using JWT_SECRET from .env
//   4. Attach decoded payload to req.user  →  next()
//   5. Any failure returns HTTP 401 Unauthorized
// ─────────────────────────────────────────────────────────────

const jwt = require('jsonwebtoken');

const authenticate = (req, res, next) => {
  // ── Step 1: Read the Authorization header ──────────────────
  const authHeader = req.headers['authorization'];

  // Header must exist and follow the "Bearer <token>" format
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No token provided.',
    });
  }

  // ── Step 2: Extract the token (everything after "Bearer ") ─
  const token = authHeader.split(' ')[1];

  try {
    // ── Step 3: Verify the token ──────────────────────────────
    // jwt.verify() throws if the token is expired or tampered with.
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // ── Step 4: Attach the decoded payload to the request ─────
    // Downstream route handlers can now read req.user
    req.user = decoded;

    // Pass control to the next middleware / route handler
    next();
  } catch (err) {
    // ── Step 5: Handle invalid / expired tokens ───────────────
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token.',
    });
  }
};

module.exports = authenticate;
