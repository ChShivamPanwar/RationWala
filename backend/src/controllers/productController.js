import * as XLSX from 'xlsx';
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

function getRowField(normalizedRow, keys) {
  for (const key of keys) {
    if (normalizedRow[key] !== undefined && String(normalizedRow[key]).trim() !== '') {
      return normalizedRow[key];
    }
  }
  return '';
}

function parseBooleanFlag(raw, defaultValue = true) {
  if (raw === '' || raw === null || raw === undefined) return defaultValue;
  const val = String(raw).trim().toLowerCase();
  if (['false', '0', 'no', 'n', 'out', 'soldout'].includes(val)) return false;
  if (['true', '1', 'yes', 'y', 'in', 'available'].includes(val)) return true;
  return defaultValue;
}

/**
 * POST /api/products/bulk
 * Shopkeeper uploads a CSV or Excel (.xlsx/.xls) file to create products in bulk.
 * Existing individual product management remains unchanged.
 */
export async function bulkUploadProducts(req, res) {
  try {
    const shop = await Shop.findOne({ ownerId: req.user._id });
    if (!shop) {
      return res.status(400).json({ message: 'Create your shop profile before uploading a catalogue' });
    }

    if (!req.file?.buffer) {
      return res.status(400).json({ message: 'Please upload a .csv, .xlsx, or .xls catalogue file' });
    }

    const originalName = (req.file.originalname || '').toLowerCase();
    if (!/\.(csv|xlsx|xls)$/.test(originalName)) {
      return res.status(400).json({
        message: 'Unsupported file type. Upload a CSV (.csv) or Excel (.xlsx, .xls) file.',
      });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return res.status(400).json({ message: 'The uploaded file has no sheets or data' });
    }

    const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], { defval: '' });
    if (!rawRows.length) {
      return res.status(400).json({ message: 'No product rows found in the uploaded file' });
    }
    if (rawRows.length > 500) {
      return res.status(400).json({ message: 'Please upload up to 500 products per file' });
    }

    const validDocs = [];
    const errors = [];

    rawRows.forEach((rawRow, idx) => {
      const rowNum = idx + 2; // 1-based + header row
      const norm = {};
      for (const [k, v] of Object.entries(rawRow)) {
        norm[String(k).trim().toLowerCase().replace(/[\s_-]+/g, '')] = v;
      }

      const name = String(getRowField(norm, ['name', 'product', 'productname', 'item', 'title'])).trim();
      const rawPrice = getRowField(norm, ['price', 'mrp', 'rate', 'cost']);
      const unit = String(getRowField(norm, ['unit', 'pack', 'size', 'weight', 'uom']) || '1 pc').trim();
      const category = String(getRowField(norm, ['category', 'cat', 'section', 'group']) || 'General').trim();
      const rawStock = getRowField(norm, ['stockqty', 'stock', 'qty', 'quantity', 'limit']);
      const rawImage = String(getRowField(norm, ['imageurl', 'image', 'photo', 'photourl', 'img'])).trim();
      const rawInStock = getRowField(norm, ['instock', 'available', 'status']);

      if (!name) {
        errors.push(`Row ${rowNum}: Missing product name`);
        return;
      }

      const price = Number(rawPrice);
      if (rawPrice === '' || !Number.isFinite(price) || price < 0) {
        errors.push(`Row ${rowNum} (${name}): Invalid price "${rawPrice}"`);
        return;
      }

      let parsedStock = null;
      if (rawStock !== '') {
        try {
          parsedStock = parseStockQty(rawStock);
        } catch (err) {
          errors.push(`Row ${rowNum} (${name}): ${err.message}`);
          return;
        }
      }

      const inStockFlag = parsedStock === 0 ? false : parseBooleanFlag(rawInStock, true);

      validDocs.push({
        shopId: shop._id,
        name,
        price,
        unit,
        category,
        stockQty: parsedStock,
        inStock: inStockFlag,
        imageUrl: normalizeImageUrl(rawImage),
      });
    });

    if (!validDocs.length) {
      return res.status(400).json({
        message: 'No valid products found to import',
        createdCount: 0,
        skippedCount: errors.length,
        errors: errors.slice(0, 20),
      });
    }

    const created = await Product.insertMany(validDocs);
    return res.status(201).json({
      message: `Imported ${created.length} product(s) into your catalogue`,
      createdCount: created.length,
      skippedCount: errors.length,
      errors: errors.slice(0, 20),
      products: created,
    });
  } catch (error) {
    console.error('Bulk upload products error:', error);
    return res.status(500).json({ message: 'Server error processing bulk catalogue file' });
  }
}
