import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import Order from '../models/Order.js';
import Shop from '../models/Shop.js';
import User from '../models/User.js';
import {
  buildGeoPoint,
  estimateEtaMinutes,
  extractLatLng,
  haversineKm,
  parseCoords,
} from '../utils/geo.js';

/**
 * Persists a delivery partner's live GPS point on their User profile and active Orders,
 * then broadcasts `order:location` with live distanceKm + ETA to customer, shop, and rider rooms.
 */
export async function broadcastRiderLocation(io, riderId, lat, lng) {
  const now = new Date();
  await User.updateOne(
    { _id: riderId },
    { $set: { location: buildGeoPoint(lat, lng), locationUpdatedAt: now } }
  );

  const activeOrders = await Order.find({
    deliveryManId: riderId,
    status: { $in: ['accepted', 'packed', 'out_for_delivery'] },
  }).populate('shopId', 'location');

  const updates = [];
  for (const order of activeOrders) {
    order.riderLocation = { lat, lng, updatedAt: now };
    await order.save();

    const dest =
      parseCoords(order.customerLocation?.lat, order.customerLocation?.lng) ||
      extractLatLng(order.shopId?.location);
    const distanceKm = dest ? haversineKm(lat, lng, dest.lat, dest.lng) : null;
    const etaMinutes = distanceKm !== null ? estimateEtaMinutes(distanceKm) : null;

    const payload = {
      orderId: order._id.toString(),
      riderLocation: { lat, lng, updatedAt: now.toISOString() },
      distanceKm,
      etaMinutes,
    };
    updates.push(payload);

    if (io) {
      io.to(`user:${order.customerId}`).emit('order:location', payload);
      io.to(`shop:${order.shopId?._id || order.shopId}`).emit('order:location', payload);
      io.to(`delivery:${riderId}`).emit('order:location', payload);
    }
  }

  return updates;
}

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

      socket.on('shop:join', async () => {
        const myShop = await Shop.findOne({ ownerId: user._id });
        if (myShop) socket.join(`shop:${myShop._id}`);
      });
    }

    if (user.role === 'delivery') {
      socket.join(`delivery:${user._id}`);

      // Continuous real-time GPS updates streamed from delivery rider's device
      socket.on('rider:location', async (data) => {
        try {
          const coords = parseCoords(data?.lat, data?.lng);
          if (!coords) return;
          await broadcastRiderLocation(io, user._id, coords.lat, coords.lng);
        } catch (err) {
          console.error('Socket rider:location error:', err?.message || err);
        }
      });
    }
  });

  return io;
}
