const mongoose = require('mongoose');

/**
 * Establishes a connection to MongoDB.
 * MongoDB transactions require a Replica Set (or use the replica set
 * emulation via --replSet flag). Without this, sessions will throw errors.
 *
 * For local dev: start mongod with --replSet rs0
 * Then run: rs.initiate() once in the mongo shell.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      // These options ensure Mongoose uses the new connection string parser
      // and the new Server Discover and Monitoring engine
      serverSelectionTimeoutMS: 5000,
    });

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    console.log(`📦 Database: ${conn.connection.name}`);
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    process.exit(1); // Exit process with failure
  }
};

module.exports = connectDB;
