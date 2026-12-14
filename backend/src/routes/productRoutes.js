import express from 'express';
import {
  createProduct,
  deleteProduct,
  toggleProductStock,
  updateProduct,
} from '../controllers/productController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, authorize('shopkeeper'));

router.post('/', createProduct);
router.patch('/:productId', updateProduct);
router.patch('/:productId/toggle-stock', toggleProductStock);
router.delete('/:productId', deleteProduct);

export default router;
