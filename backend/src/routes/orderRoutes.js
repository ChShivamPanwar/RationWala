import express from 'express';
import {
  assignDeliveryMan,
  createOrder,
  getDeliveryOrders,
  getMyOrders,
  getShopOrders,
  markOrderDelivered,
  updateOrderStatus,
} from '../controllers/orderController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Customer routes
router.post('/', protect, authorize('customer'), createOrder);
router.get('/my', protect, authorize('customer'), getMyOrders);

// Shopkeeper routes
router.get('/shop', protect, authorize('shopkeeper'), getShopOrders);
router.patch('/:orderId/status', protect, authorize('shopkeeper'), updateOrderStatus);
router.patch('/:orderId/assign', protect, authorize('shopkeeper'), assignDeliveryMan);

// Delivery man routes
router.get('/delivery', protect, authorize('delivery'), getDeliveryOrders);
router.patch('/:orderId/deliver', protect, authorize('delivery'), markOrderDelivered);

export default router;
