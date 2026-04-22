# 🏦 Banking Transaction System

A production-grade, ACID-compliant money transfer API built with Node.js, Express.js, MongoDB, and Mongoose.

---

## 📁 Project Structure

```
banking-transaction-system/
├── server.js                     # App entry point, Express setup, graceful shutdown
├── config/
│   └── db.js                     # MongoDB connection (Replica Set aware)
├── models/
│   ├── Account.js                # Account schema with debit/credit instance methods
│   └── Transaction.js            # Transaction log schema with indexes
├── routes/
│   └── transaction.js            # All API route definitions
├── services/
│   └── transactionService.js     # Core ACID transfer logic using Mongoose sessions
├── middleware/
│   └── errorHandler.js           # Centralized error handling + 404 handler
├── .env                          # Environment variables
├── package.json
└── README.md
```

---

## ⚙️ Prerequisites

- Node.js v18+
- MongoDB **running as a Replica Set** (required for multi-document ACID transactions)

### 🔧 Setting Up MongoDB as a Replica Set (One-Time Local Setup)

MongoDB transactions **only work on Replica Sets**. A standalone `mongod` will throw:

> `Transaction numbers are only allowed on a replica member or mongos`

**Step 1: Create a data directory**
```bash
mkdir -p ~/data/rs0
```

**Step 2: Start `mongod` with `--replSet` flag**
```bash
mongod --replSet rs0 --dbpath ~/data/rs0 --port 27017
```

**Step 3: Initialize the replica set (run ONCE in mongo shell)**
```bash
mongosh
> rs.initiate()
> rs.status()  # Verify: you should see "PRIMARY"
```

Your connection string in `.env` stays `mongodb://127.0.0.1:27017/banking_db`.

---

## 🚀 Running the Project

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
# Edit .env if needed (defaults work for local dev)

# 3. Start the server
npm run dev      # Development (with nodemon auto-restart)
npm start        # Production
```

Server starts at `http://localhost:3000`

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| POST | `/api/accounts` | Create a bank account |
| GET | `/api/accounts/:id` | Get account + balance |
| POST | `/api/transfer` | Transfer money (ACID transaction) |
| GET | `/api/transactions/:accountId` | Transaction history |

---

## 🧪 Postman Testing Guide

### Step 1 — Create Account A (Alice with ₹10,000)

**POST** `http://localhost:3000/api/accounts`

```json
{
  "name": "Alice",
  "balance": 10000
}
```

**Expected Response (201):**
```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "_id": "665f1234abcd5678ef901234",
    "name": "Alice",
    "balance": 10000,
    "createdAt": "2024-06-04T10:00:00.000Z",
    "updatedAt": "2024-06-04T10:00:00.000Z"
  }
}
```

📌 **Copy Alice's `_id`** — you'll need it for transfers.

---

### Step 2 — Create Account B (Bob with ₹500)

**POST** `http://localhost:3000/api/accounts`

```json
{
  "name": "Bob",
  "balance": 500
}
```

**Expected Response (201):**
```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "_id": "665f5678abcd1234ef905678",
    "name": "Bob",
    "balance": 500,
    ...
  }
}
```

📌 **Copy Bob's `_id`** too.

---

### Step 3 — ✅ Successful Transfer (Alice → Bob, ₹2000)

**POST** `http://localhost:3000/api/transfer`

```json
{
  "fromAccountId": "665f1234abcd5678ef901234",
  "toAccountId":   "665f5678abcd1234ef905678",
  "amount": 2000
}
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Transfer of ₹2000 completed successfully",
  "data": {
    "transactionId": "665fabc123def456789abc12",
    "status": "SUCCESS",
    "amount": 2000,
    "senderBalanceAfter": 8000,
    "receiverBalanceAfter": 2500,
    "timestamp": "2024-06-04T10:05:00.000Z"
  }
}
```

**Verify balances:**
- Alice: `GET /api/accounts/665f1234abcd5678ef901234` → balance: **8000** ✅
- Bob: `GET /api/accounts/665f5678abcd1234ef905678` → balance: **2500** ✅

---

### Step 4 — ❌ Failure Case: Insufficient Balance (Rollback Demo)

Now try to transfer ₹9000 from Alice (who only has ₹8000):

**POST** `http://localhost:3000/api/transfer`

```json
{
  "fromAccountId": "665f1234abcd5678ef901234",
  "toAccountId":   "665f5678abcd1234ef905678",
  "amount": 9000
}
```

**Expected Response (400):**
```json
{
  "success": false,
  "message": "Insufficient balance. Available: ₹8000, Requested: ₹9000"
}
```

**Verify ROLLBACK — balances must be UNCHANGED:**
- Alice: `GET /api/accounts/...` → balance: **8000** ✅ (not 0)
- Bob: `GET /api/accounts/...` → balance: **2500** ✅ (not 11000)

**Check failure was logged:**

`GET http://localhost:3000/api/transactions/665f1234abcd5678ef901234`

You'll see the FAILED transaction logged with `failureReason`:
```json
{
  "status": "FAILED",
  "failureReason": "Insufficient balance. Available: ₹8000, Requested: ₹9000",
  "amount": 9000
}
```

---

### Step 5 — ❌ Failure Case: Account Not Found

**POST** `http://localhost:3000/api/transfer`

```json
{
  "fromAccountId": "665f1234abcd5678ef901234",
  "toAccountId":   "000000000000000000000000",
  "amount": 100
}
```

**Expected Response (404):**
```json
{
  "success": false,
  "message": "Receiver account not found: 000000000000000000000000"
}
```

---

### Step 6 — ❌ Failure Case: Invalid Amount

**POST** `http://localhost:3000/api/transfer`

```json
{
  "fromAccountId": "665f1234abcd5678ef901234",
  "toAccountId":   "665f5678abcd1234ef905678",
  "amount": -500
}
```

**Expected Response (400):**
```json
{
  "success": false,
  "message": "Amount must be a positive finite number"
}
```

---

### Step 7 — 📋 View Transaction History

**GET** `http://localhost:3000/api/transactions/665f1234abcd5678ef901234`

```json
{
  "success": true,
  "data": {
    "account": {
      "id": "665f1234abcd5678ef901234",
      "name": "Alice",
      "currentBalance": 8000
    },
    "totalTransactions": 3,
    "transactions": [
      {
        "status": "FAILED",
        "amount": 9000,
        "failureReason": "Insufficient balance...",
        "timestamp": "2024-06-04T10:10:00.000Z"
      },
      {
        "status": "SUCCESS",
        "amount": 2000,
        "senderBalanceAfter": 8000,
        "receiverBalanceAfter": 2500,
        "timestamp": "2024-06-04T10:05:00.000Z"
      }
    ]
  }
}
```

---

## 🔒 ACID Guarantees — How This System Implements Them

| Property | Implementation |
|----------|---------------|
| **Atomicity** | `session.startTransaction()` + `commitTransaction()` / `abortTransaction()` — either ALL writes happen or NONE do |
| **Consistency** | Mongoose validators + `min: 0` on balance + `debit()` method throws before negative balance is possible |
| **Isolation** | `readConcern: snapshot` — each transaction sees a consistent snapshot; concurrent writes cause `WriteConflict` (code 112) which triggers retry |
| **Durability** | `writeConcern: { w: 'majority' }` — commits are acknowledged only after the majority of replica set members have written the data |

---

## ⚡ Concurrency Safety

The system handles race conditions through MongoDB's built-in **optimistic concurrency control**:

1. Two simultaneous withdrawal requests for the same account both start sessions
2. Both read the current balance
3. The **first** to commit wins; it atomically updates the document version
4. The **second** encounters a `WriteConflict` error (code 112)
5. The error handler returns a **409 Conflict** response
6. The client should **retry** — the failed transaction is logged

---

## 🛡️ Security Considerations

- Balance floor enforced at **both** application layer (`debit()` method) AND database layer (`min: 0` validator)
- ObjectId format is validated before any DB query to prevent NoSQL injection vectors
- Same-account transfers are rejected
- All monetary amounts are validated as positive finite numbers
- Stack traces are only exposed in `NODE_ENV=development`
