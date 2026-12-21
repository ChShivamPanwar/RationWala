import { v2 as cloudinary } from 'cloudinary';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { authorize, protect } from '../middleware/authMiddleware.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeName = `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    cb(null, safeName);
  },
});

const memoryStorage = multer.memoryStorage();

function createUploadMiddleware() {
  return multer({
    storage: isCloudinaryConfigured() ? memoryStorage : diskStorage,
    limits: { fileSize: 3 * 1024 * 1024 }, // 3 MB max
    fileFilter: (_req, file, cb) => {
      const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      if (!allowed.includes(file.mimetype)) {
        return cb(new Error('Only JPG, PNG, WebP, or GIF images are allowed'));
      }
      cb(null, true);
    },
  }).single('image');
}

function uploadBufferToCloudinary(buffer) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'rationwala/products',
        transformation: [{ width: 800, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
      },
      (err, result) => {
        if (err) return reject(err);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

const router = express.Router();

/**
 * POST /api/uploads/product-image
 * Uploads to Cloudinary when configured, otherwise falls back to local /uploads/.
 */
router.post('/product-image', protect, authorize('shopkeeper'), (req, res) => {
  const upload = createUploadMiddleware();
  upload(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Image upload failed' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' });
    }

    if (isCloudinaryConfigured()) {
      try {
        const result = await uploadBufferToCloudinary(req.file.buffer);
        return res.status(201).json({ imageUrl: result.secure_url, storage: 'cloudinary' });
      } catch (cloudErr) {
        console.error('Cloudinary upload error:', cloudErr);
        return res.status(502).json({ message: 'Cloud image upload failed' });
      }
    }

    return res.status(201).json({ imageUrl: `/uploads/${req.file.filename}`, storage: 'local' });
  });
});

export default router;
