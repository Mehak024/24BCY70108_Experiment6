const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Account = require('../models/Account');
const { protect } = require('../middleware/authMiddleware');

// ─── Apply auth middleware to ALL banking routes ───────────────────────────────
router.use(protect);

// ─── Validation Rules ──────────────────────────────────────────────────────────
const amountValidation = [
  body('amount')
    .notEmpty().withMessage('Amount is required')
    .isFloat({ gt: 0 }).withMessage('Amount must be a positive number')
    .custom((value) => {
      // Restrict to 2 decimal places (cents)
      if (parseFloat(value.toFixed(2)) !== parseFloat(value)) {
        throw new Error('Amount cannot have more than 2 decimal places');
      }
      return true;
    }),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 200 }).withMessage('Description cannot exceed 200 characters'),
];

// ─── Helper: Get account or throw 404 ─────────────────────────────────────────
const getAccountOrFail = async (userId, res) => {
  const account = await Account.findOne({ user: userId, isActive: true });
  if (!account) {
    res.status(404).json({
      success: false,
      message: 'No active bank account found for this user.',
    });
    return null;
  }
  return account;
};

// ─── Helper: Check validation results ─────────────────────────────────────────
const handleValidationErrors = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
    return true;
  }
  return false;
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/banking/balance
// Returns the authenticated user's account balance
// ─────────────────────────────────────────────────────────────────────────────
router.get('/balance', async (req, res, next) => {
  try {
    const account = await getAccountOrFail(req.user.userId, res);
    if (!account) return;

    res.status(200).json({
      success: true,
      data: {
        accountNumber: account.accountNumber,
        balance: account.balance,
        currency: account.currency,
        owner: req.user.name,
        lastUpdated: account.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/banking/deposit
// Adds money to the authenticated user's account
// ─────────────────────────────────────────────────────────────────────────────
router.post('/deposit', amountValidation, async (req, res, next) => {
  try {
    // 1. Validate input
    if (handleValidationErrors(req, res)) return;

    const { amount, description } = req.body;
    const depositAmount = parseFloat(parseFloat(amount).toFixed(2));

    // 2. Get account
    const account = await getAccountOrFail(req.user.userId, res);
    if (!account) return;

    // 3. Update balance
    account.balance = parseFloat((account.balance + depositAmount).toFixed(2));

    // 4. Record transaction
    account.transactions.push({
      type: 'deposit',
      amount: depositAmount,
      balanceAfter: account.balance,
      description: description || 'Deposit',
    });

    await account.save();

    res.status(200).json({
      success: true,
      message: `Successfully deposited ${account.currency} ${depositAmount.toFixed(2)}`,
      data: {
        transactionType: 'deposit',
        amount: depositAmount,
        currency: account.currency,
        newBalance: account.balance,
        description: description || 'Deposit',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/banking/withdraw
// Deducts money from the authenticated user's account (with balance check)
// ─────────────────────────────────────────────────────────────────────────────
router.post('/withdraw', amountValidation, async (req, res, next) => {
  try {
    // 1. Validate input
    if (handleValidationErrors(req, res)) return;

    const { amount, description } = req.body;
    const withdrawAmount = parseFloat(parseFloat(amount).toFixed(2));

    // 2. Get account
    const account = await getAccountOrFail(req.user.userId, res);
    if (!account) return;

    // 3. Check sufficient funds
    if (account.balance < withdrawAmount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient funds.',
        data: {
          requestedAmount: withdrawAmount,
          availableBalance: account.balance,
          currency: account.currency,
          shortfall: parseFloat((withdrawAmount - account.balance).toFixed(2)),
        },
      });
    }

    // 4. Deduct balance
    account.balance = parseFloat((account.balance - withdrawAmount).toFixed(2));

    // 5. Record transaction
    account.transactions.push({
      type: 'withdrawal',
      amount: withdrawAmount,
      balanceAfter: account.balance,
      description: description || 'Withdrawal',
    });

    await account.save();

    res.status(200).json({
      success: true,
      message: `Successfully withdrew ${account.currency} ${withdrawAmount.toFixed(2)}`,
      data: {
        transactionType: 'withdrawal',
        amount: withdrawAmount,
        currency: account.currency,
        newBalance: account.balance,
        description: description || 'Withdrawal',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/banking/transactions
// Returns transaction history (bonus protected route)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/transactions', async (req, res, next) => {
  try {
    const account = await getAccountOrFail(req.user.userId, res);
    if (!account) return;

    // Sort transactions newest first, limit to last 50
    const transactions = account.transactions
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 50);

    res.status(200).json({
      success: true,
      data: {
        accountNumber: account.accountNumber,
        currency: account.currency,
        currentBalance: account.balance,
        totalTransactions: account.transactions.length,
        transactions,
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
