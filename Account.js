const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['deposit', 'withdrawal'],
    required: true,
  },
  amount: {
    type: Number,
    required: true,
    min: [0.01, 'Transaction amount must be positive'],
  },
  balanceAfter: {
    type: Number,
    required: true,
  },
  description: {
    type: String,
    trim: true,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const accountSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // One account per user
    },
    accountNumber: {
      type: String,
      unique: true,
    },
    balance: {
      type: Number,
      default: 0,
      min: [0, 'Balance cannot be negative'],
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    transactions: [transactionSchema],
  },
  {
    timestamps: true,
  }
);

// ─── Pre-save Hook: Generate Account Number ────────────────────────────────────
accountSchema.pre('save', function (next) {
  if (!this.accountNumber) {
    // Generate a 10-digit account number
    this.accountNumber = Date.now().toString().slice(-10).padStart(10, '0');
  }
  next();
});

module.exports = mongoose.model('Account', accountSchema);
