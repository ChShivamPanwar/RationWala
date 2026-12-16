import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDB } from './src/config/db.js';
import authRoutes from './src/routes/authRoutes.js';
import orderRoutes from './src/routes/orderRoutes.js';
import productRoutes from './src/routes/productRoutes.js';
import shopRoutes from './src/routes/shopRoutes.js';
import uploadRoutes from './src/routes/uploadRoutes.js';
import { initSocket } from './src/socket/socket.js';

// 1. Load variables from .env into process.env
dotenv.config();

// 2. Create Express app + HTTP server (required so Socket.io can share the same port)
const app = express();
const httpServer = http.createServer(app);
const io = initSocket(httpServer);
app.set('io', io);

// 3. Middleware: runs on incoming requests before routes
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
  })
);
app.use(express.json()); // Parses incoming JSON payloads (req.body)

// Serve uploaded product images publicly at /uploads/<filename>
app.use('/uploads', express.static(path.resolve('uploads')));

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
app.use('/api/uploads', uploadRoutes);

// 6. Fallback 404 for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

// 7. Connect to MongoDB Atlas, then start listening on HTTP + Socket.io
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  httpServer.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});
