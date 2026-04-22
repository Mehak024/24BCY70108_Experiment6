const mongoose = require('mongoose');

const accountSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Account holder name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
    },
    balance: {
      type: Number,
      required: [true, 'Balance is required'],
      default: 0,
      min: [0, 'Balance cannot go below 0'], // DB-level guard
      validate: {
        validator: (v) => Number.isFinite(v) && v >= 0,
        message: 'Balance must be a non-negative finite number',
      },
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt
  }
);

/**
 * Instance method: safely credit an amount to the account.
 * @param {number} amount - Amount to credit
 */
accountSchema.methods.credit = function (amount) {
  this.balance += amount;
};

/**
 * Instance method: safely debit an amount from the account.
 * Throws an error if insufficient balance — this triggers rollback.
 * @param {number} amount - Amount to debit
 */
accountSchema.methods.debit = function (amount) {
  if (this.balance < amount) {
    const err = new Error(
      `Insufficient balance. Available: ₹${this.balance}, Requested: ₹${amount}`
    );
    err.statusCode = 400;
    throw err;
  }
  this.balance -= amount;
};

const Account = mongoose.model('Account', accountSchema);

module.exports = Account;
