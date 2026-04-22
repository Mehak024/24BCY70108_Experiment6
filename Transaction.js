const mongoose = require('mongoose');

const TRANSACTION_STATUS = {
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
};

const transactionSchema = new mongoose.Schema(
  {
    fromAccount: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: [true, 'Sender account is required'],
    },
    toAccount: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: [true, 'Receiver account is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Transaction amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
    },
    status: {
      type: String,
      enum: Object.values(TRANSACTION_STATUS),
      required: [true, 'Transaction status is required'],
    },
    // Snapshot of balances AFTER this transaction (for audit trail)
    senderBalanceAfter: {
      type: Number,
      default: null,
    },
    receiverBalanceAfter: {
      type: Number,
      default: null,
    },
    // Reason for failure, if applicable
    failureReason: {
      type: String,
      default: null,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Index for fast lookups by account
transactionSchema.index({ fromAccount: 1, timestamp: -1 });
transactionSchema.index({ toAccount: 1, timestamp: -1 });

const Transaction = mongoose.model('Transaction', transactionSchema);

module.exports = { Transaction, TRANSACTION_STATUS };
