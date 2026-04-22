const jwt = require('jsonwebtoken');

/**
 * Generate a short-lived JWT access token
 * @param {Object} payload - Data to encode (userId, email)
 * @returns {string} Signed JWT access token
 */
const generateAccessToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m',
    issuer: 'banking-api',
    audience: 'banking-api-client',
  });
};

/**
 * Generate a long-lived JWT refresh token
 * @param {Object} payload - Data to encode (userId)
 * @returns {string} Signed JWT refresh token
 */
const generateRefreshToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d',
    issuer: 'banking-api',
    audience: 'banking-api-client',
  });
};

/**
 * Verify a JWT access token
 * @param {string} token - JWT token to verify
 * @returns {Object} Decoded payload
 * @throws {JsonWebTokenError | TokenExpiredError}
 */
const verifyAccessToken = (token) => {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
    issuer: 'banking-api',
    audience: 'banking-api-client',
  });
};

/**
 * Verify a JWT refresh token
 * @param {string} token - JWT refresh token to verify
 * @returns {Object} Decoded payload
 * @throws {JsonWebTokenError | TokenExpiredError}
 */
const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET, {
    issuer: 'banking-api',
    audience: 'banking-api-client',
  });
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
