const { verifyAccessToken } = require('../utils/token');

/**
 * Authentication Middleware
 * Verifies the JWT access token from the Authorization header.
 * On success, attaches decoded user info to req.user.
 * On failure, responds with 401 Unauthorized.
 */
const protect = (req, res, next) => {
  try {
    // 1. Extract the Authorization header
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided. Use: Authorization: Bearer <token>',
      });
    }

    // 2. Extract token (strip "Bearer " prefix)
    const token = authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. Token is malformed.',
      });
    }

    // 3. Verify the token
    const decoded = verifyAccessToken(token);

    // 4. Attach decoded user info to request object
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      name: decoded.name,
    };

    next();
  } catch (error) {
    // Handle specific JWT errors with clear messages
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token has expired. Please refresh your token or log in again.',
        code: 'TOKEN_EXPIRED',
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token. Authentication failed.',
        code: 'TOKEN_INVALID',
      });
    }

    // Unexpected errors
    return res.status(401).json({
      success: false,
      message: 'Authentication failed.',
    });
  }
};

module.exports = { protect };
