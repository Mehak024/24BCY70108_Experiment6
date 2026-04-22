const mongoose = require('mongoose');
const Account = require('../models/Account');
const { Transaction, TRANSACTION_STATUS } = require('../models/Transaction');

/**
 * Transfers money between two accounts using a MongoDB ACID transaction.
 *
 * Flow:
 * 1. Start a Mongoose session & begin transaction
 * 2. Lock and fetch both accounts within the session
 * 3. Validate: existence, positive amount, sufficient balance
 * 4. Debit sender → credit receiver (both within same session)
 * 5. Save both accounts within session
 * 6. Log the transaction as SUCCESS (within session)
 * 7. Commit the transaction → all changes are atomically persisted
 *
 * On ANY failure:
 * - Abort the transaction → all changes are rolled back
 * - Log the transaction as FAILED (outside session, since session is aborted)
 * - Always end the session in finally
 *
 * @param {string} fromAccountId
 * @param {string} toAccountId
 * @param {number} amount
 * @returns {Promise<Object>} transaction log document
 */
const transferFunds = async (fromAccountId, toAccountId, amount) => {
  // ─── Input Validation (before touching DB) ───────────────────────────────
  if (!mongoose.Types.ObjectId.isValid(fromAccountId)) {
    const err = new Error('Invalid sender account ID format');
    err.statusCode = 400;
    throw err;
  }
  if (!mongoose.Types.ObjectId.isValid(toAccountId)) {
    const err = new Error('Invalid receiver account ID format');
    err.statusCode = 400;
    throw err;
  }
  if (fromAccountId === toAccountId) {
    const err = new Error('Sender and receiver cannot be the same account');
    err.statusCode = 400;
    throw err;
  }
  if (!amount || typeof amount !== 'number' || amount <= 0 || !Number.isFinite(amount)) {
    const err = new Error('Amount must be a positive finite number');
    err.statusCode = 400;
    throw err;
  }

  // ─── Start MongoDB Session ────────────────────────────────────────────────
  const session = await mongoose.startSession();

  // Variables to store context for failure logging (outside the session)
  let failureReason = null;
  let transactionLog = null;

  try {
    // ─── Begin ACID Transaction ─────────────────────────────────────────────
    session.startTransaction({
      // Read Committed is MongoDB's default, but we use snapshot isolation
      // via the session to prevent dirty reads and phantom reads
      readConcern: { level: 'snapshot' },
      writeConcern: { w: 'majority' }, // Ensures writes are replicated before commit
    });

    // ─── Fetch Accounts (within session for isolation) ──────────────────────
    // Using session here means these reads are part of the transaction.
    // Any concurrent modification to these docs will cause a WriteConflict error.
    const senderAccount = await Account.findById(fromAccountId).session(session);
    const receiverAccount = await Account.findById(toAccountId).session(session);

    // ─── Validate Account Existence ─────────────────────────────────────────
    if (!senderAccount) {
      const err = new Error(`Sender account not found: ${fromAccountId}`);
      err.statusCode = 404;
      throw err;
    }
    if (!receiverAccount) {
      const err = new Error(`Receiver account not found: ${toAccountId}`);
      err.statusCode = 404;
      throw err;
    }

    // ─── Debit Sender (throws if insufficient balance) ──────────────────────
    // The debit() method on the Account model throws if balance < amount.
    // This throw is caught below and triggers a rollback.
    senderAccount.debit(amount);

    // ─── Credit Receiver ────────────────────────────────────────────────────
    receiverAccount.credit(amount);

    // ─── Persist Both Account Changes (within session) ──────────────────────
    await senderAccount.save({ session });
    await receiverAccount.save({ session });

    // ─── Log SUCCESS Transaction (within session) ───────────────────────────
    // The transaction log is also written atomically.
    // If this save fails, the whole transaction rolls back.
    const [newTransactionLog] = await Transaction.create(
      [
        {
          fromAccount: fromAccountId,
          toAccount: toAccountId,
          amount,
          status: TRANSACTION_STATUS.SUCCESS,
          senderBalanceAfter: senderAccount.balance,
          receiverBalanceAfter: receiverAccount.balance,
        },
      ],
      { session }
    );
    transactionLog = newTransactionLog;

    // ─── Commit Transaction ──────────────────────────────────────────────────
    // All writes (debit, credit, transaction log) are atomically committed here.
    await session.commitTransaction();

    console.log(`✅ Transaction committed: ₹${amount} from ${fromAccountId} → ${toAccountId}`);

    return {
      success: true,
      transaction: transactionLog,
      senderBalance: senderAccount.balance,
      receiverBalance: receiverAccount.balance,
    };
  } catch (error) {
    // ─── Abort Transaction (Full Rollback) ───────────────────────────────────
    // This rolls back ALL changes made within this session:
    // - senderAccount.debit is undone
    // - receiverAccount.credit is undone
    // - No partial state is persisted
    await session.abortTransaction();
    console.error(`❌ Transaction aborted and rolled back: ${error.message}`);

    failureReason = error.message;

    // ─── Log FAILED Transaction (OUTSIDE session) ───────────────────────────
    // Since the session is aborted, we cannot write inside it.
    // We create the failure log in a NEW implicit session.
    // This ensures failure logs are always stored even when the main tx fails.
    try {
      transactionLog = await Transaction.create({
        fromAccount: fromAccountId,
        toAccount: toAccountId,
        amount,
        status: TRANSACTION_STATUS.FAILED,
        failureReason,
      });
    } catch (logError) {
      // Logging failure should not mask the original error
      console.error(`⚠️  Failed to write failure log: ${logError.message}`);
    }

    // Re-throw the original error so the route handler can respond
    throw error;
  } finally {
    // ─── Always End Session ──────────────────────────────────────────────────
    // This is critical — leaking sessions causes connection pool exhaustion.
    await session.endSession();
    console.log('🔒 Session ended');
  }
};

/**
 * Retrieves transaction history for a given account ID.
 * @param {string} accountId
 * @returns {Promise<Array>}
 */
const getTransactionHistory = async (accountId) => {
  if (!mongoose.Types.ObjectId.isValid(accountId)) {
    const err = new Error('Invalid account ID format');
    err.statusCode = 400;
    throw err;
  }

  const account = await Account.findById(accountId);
  if (!account) {
    const err = new Error('Account not found');
    err.statusCode = 404;
    throw err;
  }

  const transactions = await Transaction.find({
    $or: [{ fromAccount: accountId }, { toAccount: accountId }],
  })
    .populate('fromAccount', 'name')
    .populate('toAccount', 'name')
    .sort({ timestamp: -1 })
    .limit(50);

  return { account, transactions };
};

module.exports = { transferFunds, getTransactionHistory };
