import express from 'express';
import {
  createDeliveryMan,
  getMe,
  login,
  register,
  requestLoginOtp,
  toggleAvailability,
  updateEmail,
  verifyLoginOtp,
} from '../controllers/authController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public auth routes
router.post('/register', register);
router.post('/login', login);
router.post('/request-otp', requestLoginOtp);
router.post('/verify-otp', verifyLoginOtp);

// Protected routes (requires valid JWT)
router.get('/me', protect, getMe);
router.patch('/email', protect, updateEmail);
router.patch('/availability', protect, authorize('delivery'), toggleAvailability);

// Shopkeeper-only route to register their own delivery rider
router.post('/delivery-men', protect, authorize('shopkeeper'), createDeliveryMan);

export default router;
