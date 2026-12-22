import express from 'express';
import {
  assignDeliveryMan,
  createOrder,
  deletePastOrder,
  getDeliveryOrders,
  getMyOrders,
  getShopOrders,
  markOrderDelivered,
  updateOrderStatus,
} from '../controllers/orderController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';
import { validateObjectId } from '../middleware/errorMiddleware.js';

const router = express.Router();

// Customer routes
router.post('/', protect, authorize('customer'), createOrder);
router.get('/my', protect, authorize('customer'), getMyOrders);

// Shopkeeper routes
router.get('/shop', protect, authorize('shopkeeper'), getShopOrders);
router.patch('/:orderId/status', validateObjectId('orderId'), protect, authorize('shopkeeper'), updateOrderStatus);
router.patch('/:orderId/assign', validateObjectId('orderId'), protect, authorize('shopkeeper'), assignDeliveryMan);

// Delivery man routes
router.get('/delivery', protect, authorize('delivery'), getDeliveryOrders);
router.patch('/:orderId/deliver', validateObjectId('orderId'), protect, authorize('delivery'), markOrderDelivered);

// Past order history cleanup (any role involved in a delivered/cancelled order)
router.delete('/:orderId', validateObjectId('orderId'), protect, deletePastOrder);

export default router;
