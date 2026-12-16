import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import Shop from '../models/Shop.js';
import User from '../models/User.js';

/**
 * Attaches Socket.io to the HTTP server and authenticates every socket with JWT.
 * Users automatically join private rooms based on their role:
 * - Customer: user:<userId>
 * - Shopkeeper: user:<userId> + shop:<shopId>
 * - Delivery Man: user:<userId> + delivery:<userId>
 */
export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin:
        process.env.NODE_ENV === 'production'
          ? true
          : process.env.CLIENT_URL || 'http://localhost:5173',
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Missing auth token'));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId);
      if (!user) return next(new Error('User not found'));

      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid auth token'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.user;
    socket.join(`user:${user._id}`);

    if (user.role === 'shopkeeper') {
      const shop = await Shop.findOne({ ownerId: user._id });
      if (shop) socket.join(`shop:${shop._id}`);

      // Allows a shopkeeper who just created their shop to join its room immediately
      socket.on('shop:join', async () => {
        const myShop = await Shop.findOne({ ownerId: user._id });
        if (myShop) socket.join(`shop:${myShop._id}`);
      });
    }

    if (user.role === 'delivery') {
      socket.join(`delivery:${user._id}`);
    }
  });

  return io;
}
