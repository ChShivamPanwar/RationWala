import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './src/config/db.js';
import authRoutes from './src/routes/authRoutes.js';
import shopRoutes from './src/routes/shopRoutes.js';
import productRoutes from './src/routes/productRoutes.js';
import orderRoutes from './src/routes/orderRoutes.js';

// 1. Load variables from .env into process.env
dotenv.config();

// 2. Create the Express app (our web server)
const app = express();

// 3. Middleware: runs on incoming requests before routes
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
  })
);
app.use(express.json()); // Parses incoming JSON payloads (req.body)

// 4. Health-check route (reports both server and MongoDB status)
app.get('/api/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.json({
    ok: true,
    message: 'RationWala Backend is running!',
    database: dbReady ? 'connected' : 'not_connected',
    timestamp: new Date().toISOString(),
  });
});

// 5. Feature API routes
app.use('/api/auth', authRoutes);
app.use('/api/shops', shopRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);

// 6. Fallback 404 for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

// 7. Connect to MongoDB Atlas, then start listening
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});
