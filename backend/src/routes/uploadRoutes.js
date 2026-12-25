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

function getCloudinaryConfig() {
  const cloud_name = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const api_key = process.env.CLOUDINARY_API_KEY?.trim();
  const api_secret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (cloud_name && api_key && api_secret) {
    return { cloud_name, api_key, api_secret };
  }
  return null;
}

function makeSafeFilename(originalName) {
  const ext = path.extname(originalName || '').toLowerCase() || '.jpg';
  return `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max for mobile camera photos
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/gif',
      'image/avif',
      'image/heic',
      'image/heif',
    ];
    if (!allowed.includes(file.mimetype?.toLowerCase())) {
      return cb(new Error('Please select a valid image file (JPG, PNG, WebP, HEIC, or GIF)'));
    }
    cb(null, true);
  },
}).single('image');

function uploadBufferToCloudinary(buffer, config, folder = 'rationwala/products', width = 900) {
  cloudinary.config(config);

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ width, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
      },
      (err, result) => {
        if (err) return reject(err);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

function saveLocally(file) {
  const filename = makeSafeFilename(file.originalname);
  fs.writeFileSync(path.join(uploadDir, filename), file.buffer);
  return `/uploads/${filename}`;
}

const router = express.Router();

function handleCloudinaryOrLocalUpload(req, res, { folder, width, urlKey, label }) {
  upload(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || `${label} upload failed` });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' });
    }

    const cloudConfig = getCloudinaryConfig();
    if (cloudConfig) {
      try {
        const result = await uploadBufferToCloudinary(req.file.buffer, cloudConfig, folder, width);
        return res.status(201).json({ [urlKey]: result.secure_url, storage: 'cloudinary' });
      } catch (cloudErr) {
        console.warn(
          `Cloudinary ${label} upload failed, falling back to local storage:`,
          cloudErr?.message || cloudErr
        );
        const localUrl = saveLocally(req.file);
        return res.status(201).json({
          [urlKey]: localUrl,
          storage: 'local-fallback',
          warning: 'Cloud upload failed; saved locally instead. Check Cloudinary API Secret.',
        });
      }
    }

    const localUrl = saveLocally(req.file);
    return res.status(201).json({ [urlKey]: localUrl, storage: 'local' });
  });
}

/**
 * POST /api/uploads/product-image
 * Uploads to Cloudinary when configured; automatically falls back to local /uploads/
 * if Cloudinary keys are absent or misconfigured so shopkeepers are never blocked.
 */
router.post('/product-image', protect, authorize('shopkeeper'), (req, res) => {
  handleCloudinaryOrLocalUpload(req, res, {
    folder: 'rationwala/products',
    width: 900,
    urlKey: 'imageUrl',
    label: 'Image',
  });
});

/**
 * POST /api/uploads/shop-banner
 * Uploads a storefront photo/banner for a shopkeeper's Shop profile.
 */
router.post('/shop-banner', protect, authorize('shopkeeper'), (req, res) => {
  handleCloudinaryOrLocalUpload(req, res, {
    folder: 'rationwala/banners',
    width: 1200,
    urlKey: 'bannerUrl',
    label: 'Shop banner',
  });
});

/**
 * POST /api/uploads/avatar
 * Allows any logged-in user (customer, shopkeeper, or delivery rider) to upload
 * a profile picture to Cloudinary with automatic local fallback.
 */
router.post('/avatar', protect, (req, res) => {
  handleCloudinaryOrLocalUpload(req, res, {
    folder: 'rationwala/avatars',
    width: 400,
    urlKey: 'avatarUrl',
    label: 'Profile picture',
  });
});

export default router;
