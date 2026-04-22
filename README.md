# 🏦 Secure Banking API

A production-grade REST API with JWT authentication, built with Node.js, Express.js, and MongoDB.

---

## 📁 Project Structure

```
banking-api/
├── server.js                   # Main entry point
├── package.json
├── .env                        # Environment variables (never commit!)
│
├── config/
│   └── db.js                   # MongoDB connection
│
├── models/
│   ├── User.js                 # User schema (bcrypt pre-save hook)
│   └── Account.js              # Bank account + transaction history
│
├── routes/
│   ├── auth.js                 # Register, Login, Refresh, Logout
│   └── banking.js              # Balance, Deposit, Withdraw (protected)
│
├── middleware/
│   ├── authMiddleware.js       # JWT verification, attaches req.user
│   └── errorHandler.js        # Centralized error responses
│
└── utils/
    └── token.js                # generateAccessToken, generateRefreshToken, verify*
```

---

## ⚡ Quick Start

### Prerequisites
- Node.js v18+
- MongoDB (local or [MongoDB Atlas](https://www.mongodb.com/atlas))

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Edit `.env`:
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/banking_api
JWT_ACCESS_SECRET=replace_with_long_random_string_min_32_chars
JWT_REFRESH_SECRET=replace_with_different_long_random_string
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d
NODE_ENV=development
```

> **Generate strong secrets:**
> ```bash
> node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
> ```

### 3. Start the server
```bash
# Development (auto-reload)
npm run dev

# Production
npm start
```

Server starts at: `http://localhost:5000`

---

## 📡 API Endpoints

### Auth Routes (`/api/auth`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | ❌ | Create new user + bank account |
| POST | `/api/auth/login` | ❌ | Login, receive JWT tokens |
| POST | `/api/auth/refresh-token` | ❌ | Exchange refresh token for new access token |
| POST | `/api/auth/logout` | ❌ | Invalidate refresh token |

### Banking Routes (`/api/banking`) — 🔒 Protected

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/banking/balance` | ✅ Bearer Token | Get current balance |
| POST | `/api/banking/deposit` | ✅ Bearer Token | Deposit money |
| POST | `/api/banking/withdraw` | ✅ Bearer Token | Withdraw money |
| GET | `/api/banking/transactions` | ✅ Bearer Token | Transaction history |

---

## 🧪 Testing with Postman

### Step 1 — Register a User

**Request:**
```
POST http://localhost:5000/api/auth/register
Content-Type: application/json

{
  "name": "Alice Johnson",
  "email": "alice@example.com",
  "password": "secret123"
}
```

**Success Response (201):**
```json
{
  "success": true,
  "message": "Registration successful. You can now log in.",
  "data": {
    "user": {
      "id": "64f1a2b3c4d5e6f7a8b9c0d1",
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "createdAt": "2024-01-15T10:30:00.000Z"
    },
    "account": {
      "accountNumber": "1705312200",
      "balance": 0,
      "currency": "USD"
    }
  }
}
```

**Error Response (409) — duplicate email:**
```json
{
  "success": false,
  "message": "An account with this email already exists."
}
```

---

### Step 2 — Login

**Request:**
```
POST http://localhost:5000/api/auth/login
Content-Type: application/json

{
  "email": "alice@example.com",
  "password": "secret123"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "user": {
      "id": "64f1a2b3c4d5e6f7a8b9c0d1",
      "name": "Alice Johnson",
      "email": "alice@example.com"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": "15m"
  }
}
```

> 📋 **Copy the `accessToken`** — you'll need it for all protected routes.

**Error Response (401) — wrong credentials:**
```json
{
  "success": false,
  "message": "Invalid email or password."
}
```

---

### Step 3 — Check Balance (Protected)

**Request:**
```
GET http://localhost:5000/api/banking/balance
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "accountNumber": "1705312200",
    "balance": 0,
    "currency": "USD",
    "owner": "Alice Johnson",
    "lastUpdated": "2024-01-15T10:30:00.000Z"
  }
}
```

**Error Response (401) — no/invalid token:**
```json
{
  "success": false,
  "message": "Access denied. No token provided. Use: Authorization: Bearer <token>"
}
```

---

### Step 4 — Deposit Money (Protected)

**Request:**
```
POST http://localhost:5000/api/banking/deposit
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json

{
  "amount": 500.00,
  "description": "Initial deposit"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Successfully deposited USD 500.00",
  "data": {
    "transactionType": "deposit",
    "amount": 500,
    "currency": "USD",
    "newBalance": 500,
    "description": "Initial deposit",
    "timestamp": "2024-01-15T10:35:00.000Z"
  }
}
```

---

### Step 5 — Withdraw Money (Protected)

**Request:**
```
POST http://localhost:5000/api/banking/withdraw
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json

{
  "amount": 150.00,
  "description": "ATM withdrawal"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Successfully withdrew USD 150.00",
  "data": {
    "transactionType": "withdrawal",
    "amount": 150,
    "currency": "USD",
    "newBalance": 350,
    "description": "ATM withdrawal",
    "timestamp": "2024-01-15T10:40:00.000Z"
  }
}
```

**Error Response (400) — insufficient funds:**
```json
{
  "success": false,
  "message": "Insufficient funds.",
  "data": {
    "requestedAmount": 9999,
    "availableBalance": 350,
    "currency": "USD",
    "shortfall": 9649
  }
}
```

---

### Step 6 — Refresh Access Token

Use this when you get a `TOKEN_EXPIRED` error.

**Request:**
```
POST http://localhost:5000/api/auth/refresh-token
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Token refreshed successfully.",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...(new)",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...(new)",
    "expiresIn": "15m"
  }
}
```

---

### Step 7 — Transaction History (Protected)

**Request:**
```
GET http://localhost:5000/api/banking/transactions
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## 🔐 Security Features

| Feature | Implementation |
|---------|---------------|
| Password Hashing | bcrypt with 12 salt rounds |
| No Plain Passwords | Mongoose `select: false` on password field |
| JWT Access Token | 15-minute expiry, HS256 |
| JWT Refresh Token | 7-day expiry, separate secret |
| Token Rotation | New refresh token issued on every refresh |
| Token Reuse Detection | Old token invalidated; DB token checked |
| Generic Auth Errors | "Invalid email or password" (prevents user enumeration) |
| Input Validation | express-validator on all inputs |
| Centralized Error Handling | No stack traces leaked in production |
| Environment Variables | All secrets in `.env`, never hardcoded |

---

## 🚨 Common Error Codes

| HTTP Code | Meaning |
|-----------|---------|
| 400 | Bad Request — validation failed |
| 401 | Unauthorized — missing/invalid/expired token |
| 404 | Not Found — route or resource doesn't exist |
| 409 | Conflict — duplicate email |
| 500 | Internal Server Error |

**JWT-specific codes in response body:**
- `TOKEN_EXPIRED` — access token expired, use refresh endpoint
- `TOKEN_INVALID` — malformed token
- `REFRESH_TOKEN_EXPIRED` — must log in again
- `TOKEN_REUSE_DETECTED` — potential attack detected, all tokens invalidated

---

## 🔮 Production Checklist

- [ ] Use a strong, unique `JWT_ACCESS_SECRET` (min 64 chars)
- [ ] Use a strong, unique `JWT_REFRESH_SECRET` (different from access secret)
- [ ] Set `NODE_ENV=production`
- [ ] Use MongoDB Atlas or a secured MongoDB instance
- [ ] Add rate limiting (`express-rate-limit`)
- [ ] Add HTTPS (TLS/SSL)
- [ ] Add Helmet.js for security headers
- [ ] Add CORS configuration
- [ ] Store refresh tokens hashed in the DB
- [ ] Set up logging (Winston/Morgan)
