import express from 'express';
import {
  createProduct,
  deleteProduct,
  toggleProductStock,
  updateProduct,
} from '../controllers/productController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';
import { validateObjectId } from '../middleware/errorMiddleware.js';

const router = express.Router();

router.use(protect, authorize('shopkeeper'));

router.post('/', createProduct);
router.patch('/:productId', validateObjectId('productId'), updateProduct);
router.patch('/:productId/toggle-stock', validateObjectId('productId'), toggleProductStock);
router.delete('/:productId', validateObjectId('productId'), deleteProduct);

export default router;
