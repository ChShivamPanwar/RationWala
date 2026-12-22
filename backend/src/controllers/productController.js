import Product from '../models/Product.js';
import Shop from '../models/Shop.js';
import { normalizeImageUrl } from '../utils/imageUrl.js';

function parseStockQty(raw) {
  if (raw === '' || raw === null || raw === undefined) return null;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0) {
    throw new Error('Stock quantity must be a whole number (0 or more)');
  }
  return num;
}

async function getOwnedProduct(ownerId, productId) {
  const shop = await Shop.findOne({ ownerId });
  if (!shop) return { errorStatus: 404, errorMsg: 'Create your shop profile first' };

  const product = await Product.findById(productId);
  if (!product) return { errorStatus: 404, errorMsg: 'Product not found' };

  if (!product.shopId.equals(shop._id)) {
    return { errorStatus: 403, errorMsg: 'You can only manage products in your own shop' };
  }

  return { product };
}

/**
 * POST /api/products
 * Shopkeeper adds a new item to their shop catalog.
 */
export async function createProduct(req, res) {
  try {
    const shop = await Shop.findOne({ ownerId: req.user._id });
    if (!shop) {
      return res.status(400).json({ message: 'Create your shop profile before adding products' });
    }

    const { name, price, unit, category, inStock = true, stockQty, imageUrl = '' } = req.body;
    const parsedStock = parseStockQty(stockQty);

    const product = await Product.create({
      shopId: shop._id,
      name,
      price,
      unit,
      category,
      stockQty: parsedStock,
      inStock: parsedStock === 0 ? false : inStock,
      imageUrl: normalizeImageUrl(imageUrl),
    });

    return res.status(201).json({ product });
  } catch (error) {
    if (error.name === 'ValidationError' || error.message?.includes('Stock quantity')) {
      const firstMsg =
        error.errors ? Object.values(error.errors)[0]?.message : error.message;
      return res.status(400).json({ message: firstMsg || 'Validation failed' });
    }
    console.error('Create product error:', error);
    return res.status(500).json({ message: 'Server error creating product' });
  }
}

/**
 * PATCH /api/products/:productId
 * Shopkeeper edits product details.
 */
export async function updateProduct(req, res) {
  try {
    const { product, errorStatus, errorMsg } = await getOwnedProduct(
      req.user._id,
      req.params.productId
    );
    if (errorMsg) return res.status(errorStatus).json({ message: errorMsg });

    const allowedFields = ['name', 'price', 'unit', 'category', 'inStock'];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        product[field] = req.body[field];
      }
    }

    if (req.body.imageUrl !== undefined) {
      product.imageUrl = normalizeImageUrl(req.body.imageUrl);
    }

    if (req.body.stockQty !== undefined) {
      const parsedStock = parseStockQty(req.body.stockQty);
      product.stockQty = parsedStock;
      if (parsedStock === 0) {
        product.inStock = false;
      } else if (parsedStock !== null && parsedStock > 0 && req.body.inStock === undefined) {
        product.inStock = true;
      }
    }

    await product.save();
    return res.json({ product });
  } catch (error) {
    if (error.name === 'ValidationError' || error.message?.includes('Stock quantity')) {
      const firstMsg =
        error.errors ? Object.values(error.errors)[0]?.message : error.message;
      return res.status(400).json({ message: firstMsg || 'Validation failed' });
    }
    console.error('Update product error:', error);
    return res.status(500).json({ message: 'Server error updating product' });
  }
}

/**
 * PATCH /api/products/:productId/toggle-stock
 * 1-tap In-Stock / Out-of-Stock toggle.
 */
export async function toggleProductStock(req, res) {
  try {
    const { product, errorStatus, errorMsg } = await getOwnedProduct(
      req.user._id,
      req.params.productId
    );
    if (errorMsg) return res.status(errorStatus).json({ message: errorMsg });

    product.inStock = !product.inStock;
    await product.save();
    return res.json({ product });
  } catch (error) {
    console.error('Toggle product stock error:', error);
    return res.status(500).json({ message: 'Server error toggling product stock' });
  }
}

/**
 * DELETE /api/products/:productId
 * Shopkeeper removes a product from their catalog.
 */
export async function deleteProduct(req, res) {
  try {
    const { product, errorStatus, errorMsg } = await getOwnedProduct(
      req.user._id,
      req.params.productId
    );
    if (errorMsg) return res.status(errorStatus).json({ message: errorMsg });

    await product.deleteOne();
    return res.json({ message: 'Product deleted' });
  } catch (error) {
    console.error('Delete product error:', error);
    return res.status(500).json({ message: 'Server error deleting product' });
  }
}
