import express from 'express';
import {
  createShop,
  getMyShop,
  getShopById,
  listShops,
  toggleShopOpen,
  updateMyShop,
} from '../controllers/shopController.js';
import { authorize, optionalProtect, protect } from '../middleware/authMiddleware.js';
import { validateObjectId } from '../middleware/errorMiddleware.js';

const router = express.Router();

// Shopkeeper routes (must come before /:shopId so 'mine' isn't treated as an ID)
router.post('/', protect, authorize('shopkeeper'), createShop);
router.get('/mine', protect, authorize('shopkeeper'), getMyShop);
router.patch('/mine', protect, authorize('shopkeeper'), updateMyShop);
router.patch('/mine/toggle-open', protect, authorize('shopkeeper'), toggleShopOpen);

// Browse routes (optionalProtect enforces that shopkeepers can only view their own shop)
router.get('/', optionalProtect, listShops);
router.get('/:shopId', validateObjectId('shopId'), optionalProtect, getShopById);

export default router;
