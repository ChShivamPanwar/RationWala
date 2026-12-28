import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDB } from './src/config/db.js';
import { apiNotFound, errorHandler } from './src/middleware/errorMiddleware.js';
import authRoutes from './src/routes/authRoutes.js';
import orderRoutes from './src/routes/orderRoutes.js';
import productRoutes from './src/routes/productRoutes.js';
import shopRoutes from './src/routes/shopRoutes.js';
import uploadRoutes from './src/routes/uploadRoutes.js';
import { initSocket } from './src/socket/socket.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 1. Load backend/.env if present (production hosts like Railway inject env vars directly)
dotenv.config({ path: path.resolve(__dirname, '.env') });

// 2. Create Express app + HTTP server (required so Socket.io can share the same port)
const app = express();
app.disable('x-powered-by');
const httpServer = http.createServer(app);
const io = initSocket(httpServer);
app.set('io', io);

// 3. Security headers & CORS
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
app.use(
  cors({
    origin: process.env.NODE_ENV === 'production' ? true : allowedOrigin,
  })
);
app.use(express.json({ limit: '1mb' }));

// Serve uploaded product images publicly at /uploads/<filename>
app.use('/uploads', express.static(path.resolve(__dirname, 'uploads')));

// 4. Health-check route (reports both server and MongoDB status)
app.get('/api/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.json({
    ok: true,
    message: 'RationWala Backend is running!',
    database: dbReady ? 'connected' : 'not_connected',
    env: process.env.NODE_ENV || 'development',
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
app.use('/api', apiNotFound);

// 7. Serve built React frontend in production (or whenever frontend/dist exists)
const frontendDistDir = path.resolve(__dirname, '../frontend/dist');
const frontendIndexPath = path.join(frontendDistDir, 'index.html');
if (fs.existsSync(frontendIndexPath)) {
  // Content-hashed Vite bundles under /assets/ can be cached long-term
  app.use(
    '/assets',
    express.static(path.join(frontendDistDir, 'assets'), {
      maxAge: '1y',
      immutable: true,
    })
  );
  // Missing old hashed assets must return 404 (never serve index.html as JS/CSS)
  app.use('/assets', (_req, res) => {
    res.status(404).type('text/plain').send('Asset not found');
  });

  // Serve remaining static files (icons, manifest, sw.js) without caching sw.js or HTML
  app.use(
    express.static(frontendDistDir, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('sw.js') || filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        }
      },
    })
  );

  // Serve SPA entry point with no-store so browsers always get the latest deployment
  app.get('/{*splat}', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(frontendIndexPath);
  });
}

// 8. Centralized error handler
app.use(errorHandler);

// 9. Connect to MongoDB Atlas, then start listening on HTTP + Socket.io
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  httpServer.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});

// Graceful shutdown for clean restarts on cloud hosts (Railway)
function shutdown() {
  httpServer.close(async () => {
    await mongoose.connection.close();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
