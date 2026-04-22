require('dotenv').config();
const express = require('express');
const connectDB = require('./config/db');
const transactionRoutes = require('./routes/transaction');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

const app = express();

// ─────────────────────────────────────────────────────────────────────────────
// Connect to MongoDB
// IMPORTANT: MongoDB transactions require a Replica Set.
// See README.md for local setup instructions.
// ─────────────────────────────────────────────────────────────────────────────
connectDB();

// ─────────────────────────────────────────────────────────────────────────────
// Core Middleware
// ─────────────────────────────────────────────────────────────────────────────
app.use(express.json()); // Parse JSON request bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// ─────────────────────────────────────────────────────────────────────────────
// Request Logger (dev mode)
// ─────────────────────────────────────────────────────────────────────────────
if (process.env.NODE_ENV === 'development') {
  app.use((req, res, next) => {
    console.log(`📨 ${new Date().toISOString()} | ${req.method} ${req.originalUrl}`);
    next();
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Routes
// ─────────────────────────────────────────────────────────────────────────────
app.use('/api', transactionRoutes);

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Banking Transaction Service is running',
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Error Handling (must be LAST)
// ─────────────────────────────────────────────────────────────────────────────
app.use(notFoundHandler); // Handle unmatched routes
app.use(errorHandler);    // Handle all errors

// ─────────────────────────────────────────────────────────────────────────────
// Start Server
// ─────────────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => {
  console.log(`\n🚀 Banking Transaction Service`);
  console.log(`   Environment : ${process.env.NODE_ENV}`);
  console.log(`   Listening on: http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/health\n`);
});

// ─────────────────────────────────────────────────────────────────────────────
// Graceful Shutdown
// ─────────────────────────────────────────────────────────────────────────────
const shutdown = (signal) => {
  console.log(`\n⚡ Received ${signal}. Shutting down gracefully...`);
  server.close(() => {
    console.log('🔴 HTTP server closed.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Handle unhandled promise rejections (safety net)
process.on('unhandledRejection', (reason, promise) => {
  console.error('🔥 Unhandled Rejection at:', promise, 'reason:', reason);
  server.close(() => process.exit(1));
});

module.exports = app;
