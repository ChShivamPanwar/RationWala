import mongoose from 'mongoose';

/**
 * Connects Express/Node to MongoDB Atlas using Mongoose.
 * Throws or logs a clear message if MONGO_URI is missing or still has a placeholder.
 */
export async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!uri || uri.includes('<YOUR_DB_PASSWORD>')) {
    console.warn(
      'MONGO_URI is not configured yet. Add your real MongoDB Atlas password to backend/.env to connect the database.'
    );
    return false;
  }

  try {
    const conn = await mongoose.connect(uri, {
      // Keep a modest pool suitable for Atlas M0 free tier and single Node server
      maxPoolSize: 20,
      // Fail fast (5s) if Atlas IP/credentials are wrong instead of hanging 30s
      serverSelectionTimeoutMS: 5000,
      // Close hung socket operations after 30s
      socketTimeoutMS: 30000,
    });

    console.log(`MongoDB connected: ${conn.connection.host} (db: ${conn.connection.name})`);
    return true;
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
}
