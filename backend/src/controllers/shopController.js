import Product from '../models/Product.js';
import Shop from '../models/Shop.js';
import User from '../models/User.js';

/**
 * POST /api/shops
 * Shopkeeper creates their shop profile (one shop per owner in V1).
 */
export async function createShop(req, res) {
  try {
    const existing = await Shop.findOne({ ownerId: req.user._id });
    if (existing) {
      return res.status(400).json({ message: 'You already have a registered shop' });
    }

    const { name, category, area, pincode, address, phone, deliveryFee = 0, minOrder = 0 } = req.body;
    const shop = await Shop.create({
      ownerId: req.user._id,
      name,
      category,
      area,
      pincode,
      address,
      phone: phone || req.user.phone,
      deliveryFee,
      minOrder,
    });

    return res.status(201).json({ shop });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMsg = Object.values(error.errors)[0]?.message || 'Validation failed';
      return res.status(400).json({ message: firstMsg });
    }
    console.error('Create shop error:', error);
    return res.status(500).json({ message: 'Server error creating shop' });
  }
}

/**
 * GET /api/shops/mine
 * Returns the logged-in shopkeeper's shop and their delivery riders.
 */
export async function getMyShop(req, res) {
  try {
    const shop = await Shop.findOne({ ownerId: req.user._id });
    if (!shop) {
      return res.status(404).json({ message: 'Shop not created yet' });
    }

    const [deliveryMen, products] = await Promise.all([
      User.find({ shopId: shop._id, role: 'delivery' }).select('name phone isAvailable createdAt'),
      Product.find({ shopId: shop._id }).sort({ category: 1, name: 1 }),
    ]);

    return res.json({ shop, deliveryMen, products });
  } catch (error) {
    console.error('Get my shop error:', error);
    return res.status(500).json({ message: 'Server error loading your shop' });
  }
}

/**
 * PATCH /api/shops/mine/toggle-open
 * 1-tap switch for the shopkeeper to open or close their shop.
 */
export async function toggleShopOpen(req, res) {
  try {
    const shop = await Shop.findOne({ ownerId: req.user._id });
    if (!shop) {
      return res.status(404).json({ message: 'Shop not found' });
    }

    shop.isOpen = !shop.isOpen;
    await shop.save();

    return res.json({ shop });
  } catch (error) {
    console.error('Toggle shop open error:', error);
    return res.status(500).json({ message: 'Server error toggling shop status' });
  }
}

/**
 * PATCH /api/shops/mine
 * Allows a shopkeeper to update shop details or category (e.g. Toy & Gifting).
 */
export async function updateMyShop(req, res) {
  try {
    const shop = await Shop.findOne({ ownerId: req.user._id });
    if (!shop) {
      return res.status(404).json({ message: 'Shop not found' });
    }

    const allowedFields = [
      'name',
      'category',
      'area',
      'pincode',
      'address',
      'phone',
      'deliveryFee',
      'minOrder',
    ];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        shop[field] = req.body[field];
      }
    }

    await shop.save();
    return res.json({ shop });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMsg = Object.values(error.errors)[0]?.message || 'Validation failed';
      return res.status(400).json({ message: firstMsg });
    }
    console.error('Update shop error:', error);
    return res.status(500).json({ message: 'Server error updating shop' });
  }
}

/**
 * GET /api/shops
 * Public customer browse endpoint with optional pincode, area, and openOnly filters.
 */
export async function listShops(req, res) {
  try {
    const { pincode, area, openOnly } = req.query;
    const filter = {};

    if (pincode) filter.pincode = String(pincode).trim();
    if (area) filter.area = new RegExp(String(area).trim(), 'i');
    if (openOnly === 'true') filter.isOpen = true;

    const shops = await Shop.find(filter).sort({ isOpen: -1, createdAt: -1 });
    return res.json({ shops });
  } catch (error) {
    console.error('List shops error:', error);
    return res.status(500).json({ message: 'Server error listing shops' });
  }
}

/**
 * GET /api/shops/:shopId
 * Public endpoint returning one shop and its product catalog.
 */
export async function getShopById(req, res) {
  try {
    const shop = await Shop.findById(req.params.shopId);
    if (!shop) {
      return res.status(404).json({ message: 'Shop not found' });
    }

    const products = await Product.find({ shopId: shop._id }).sort({ category: 1, name: 1 });
    return res.json({ shop, products });
  } catch (error) {
    console.error('Get shop error:', error);
    return res.status(500).json({ message: 'Server error loading shop' });
  }
}
