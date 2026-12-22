import express from 'express';
import {
  changePassword,
  createDeliveryMan,
  deleteAccount,
  getMe,
  login,
  register,
  requestLoginOtp,
  requestMyPasswordOtp,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
  toggleAvailability,
  updateEmail,
  updateMyLocation,
  updateProfile,
  verifyLoginOtp,
} from '../controllers/authController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public auth routes
router.post('/register', register);
router.post('/login', login);
router.post('/request-otp', requestLoginOtp);
router.post('/verify-otp', verifyLoginOtp);
router.post('/request-password-otp', requestPasswordResetOtp);
router.post('/reset-password', resetPasswordWithOtp);

// Protected routes (requires valid JWT)
router.get('/me', protect, getMe);
router.patch('/email', protect, updateEmail);
router.patch('/profile', protect, updateProfile);
router.patch('/location', protect, updateMyLocation);
router.post('/me/password-otp', protect, requestMyPasswordOtp);
router.patch('/password', protect, changePassword);
router.patch('/availability', protect, authorize('delivery'), toggleAvailability);
router.delete('/me', protect, deleteAccount);

// Shopkeeper-only route to register their own delivery rider
router.post('/delivery-men', protect, authorize('shopkeeper'), createDeliveryMan);

export default router;
