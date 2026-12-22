import express from 'express';
import multer from 'multer';
import {
  bulkUploadProducts,
  createProduct,
  deleteProduct,
  toggleProductStock,
  updateProduct,
} from '../controllers/productController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';
import { validateObjectId } from '../middleware/errorMiddleware.js';

const bulkFileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max for CSV/Excel catalogues
}).single('file');

const router = express.Router();

router.use(protect, authorize('shopkeeper'));

router.post('/', createProduct);
router.post('/bulk', (req, res, next) => {
  bulkFileUpload(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Catalogue file upload failed' });
    }
    next();
  });
}, bulkUploadProducts);
router.patch('/:productId', validateObjectId('productId'), updateProduct);
router.patch('/:productId/toggle-stock', validateObjectId('productId'), toggleProductStock);
router.delete('/:productId', validateObjectId('productId'), deleteProduct);

export default router;
