const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Account = require('../models/Account');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../utils/token');

// ─── Validation Rules ──────────────────────────────────────────────────────────
const registerValidation = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
    .matches(/\d/).withMessage('Password must contain at least one number'),
];

const loginValidation = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('password')
    .notEmpty().withMessage('Password is required'),
];

// ─── Helper: Check Validation Results ─────────────────────────────────────────
const handleValidationErrors = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  return null;
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/register
// ─────────────────────────────────────────────────────────────────────────────
router.post('/register', registerValidation, async (req, res, next) => {
  try {
    // 1. Validate input
    const validationError = handleValidationErrors(req, res);
    if (validationError) return;

    const { name, email, password } = req.body;

    // 2. Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    // 3. Create user (password hashed by pre-save hook in User model)
    const user = await User.create({ name, email, password });

    // 4. Create a bank account for the new user
    const account = await Account.create({ user: user._id });

    // 5. Respond (never return password)
    res.status(201).json({
      success: true,
      message: 'Registration successful. You can now log in.',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
        account: {
          accountNumber: account.accountNumber,
          balance: account.balance,
          currency: account.currency,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/login
// ─────────────────────────────────────────────────────────────────────────────
router.post('/login', loginValidation, async (req, res, next) => {
  try {
    // 1. Validate input
    const validationError = handleValidationErrors(req, res);
    if (validationError) return;

    const { email, password } = req.body;

    // 2. Find user by email (explicitly select password since it's excluded by default)
    const user = await User.findOne({ email }).select('+password');

    // 3. Use a generic error message to prevent user enumeration
    const authFailedResponse = {
      success: false,
      message: 'Invalid email or password.',
    };

    if (!user) {
      return res.status(401).json(authFailedResponse);
    }

    // 4. Compare passwords using bcrypt
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json(authFailedResponse);
    }

    // 5. Build token payload (keep minimal)
    const tokenPayload = {
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
    };

    // 6. Generate tokens
    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken({ userId: user._id.toString() });

    // 7. Save hashed refresh token in DB for validation
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    // 8. Respond
    res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
        },
        accessToken,
        refreshToken,
        expiresIn: '15m',
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/refresh-token
// ─────────────────────────────────────────────────────────────────────────────
router.post('/refresh-token', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: 'Refresh token is required.',
      });
    }

    // 1. Verify the refresh token signature and expiry
    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Refresh token has expired. Please log in again.',
          code: 'REFRESH_TOKEN_EXPIRED',
        });
      }
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token.',
        code: 'REFRESH_TOKEN_INVALID',
      });
    }

    // 2. Find user and validate the stored refresh token (token rotation check)
    const user = await User.findById(decoded.userId).select('+refreshToken');

    if (!user || user.refreshToken !== refreshToken) {
      // Possible token reuse attack — invalidate all tokens
      if (user) {
        user.refreshToken = null;
        await user.save({ validateBeforeSave: false });
      }
      return res.status(401).json({
        success: false,
        message: 'Invalid or reused refresh token. Please log in again.',
        code: 'TOKEN_REUSE_DETECTED',
      });
    }

    // 3. Generate new tokens (token rotation)
    const newTokenPayload = {
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
    };

    const newAccessToken = generateAccessToken(newTokenPayload);
    const newRefreshToken = generateRefreshToken({ userId: user._id.toString() });

    // 4. Store the new refresh token (invalidate the old one)
    user.refreshToken = newRefreshToken;
    await user.save({ validateBeforeSave: false });

    // 5. Respond with new tokens
    res.status(200).json({
      success: true,
      message: 'Token refreshed successfully.',
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        expiresIn: '15m',
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/logout
// ─────────────────────────────────────────────────────────────────────────────
router.post('/logout', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      // Invalidate the refresh token in DB
      const user = await User.findOne({ refreshToken }).select('+refreshToken');
      if (user) {
        user.refreshToken = null;
        await user.save({ validateBeforeSave: false });
      }
    }

    res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
