import express from 'express';
import {
  createDeliveryMan,
  getMe,
  login,
  register,
} from '../controllers/authController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public auth routes
router.post('/register', register);
router.post('/login', login);

// Protected routes (requires valid JWT)
router.get('/me', protect, getMe);

// Shopkeeper-only route to register their own delivery rider
router.post('/delivery-men', protect, authorize('shopkeeper'), createDeliveryMan);

export default router;
