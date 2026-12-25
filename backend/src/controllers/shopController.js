import Product from '../models/Product.js';
import Shop from '../models/Shop.js';
import User from '../models/User.js';
import {
  buildGeoPoint,
  estimateEtaMinutes,
  extractLatLng,
  haversineKm,
  parseCoords,
} from '../utils/geo.js';
import { normalizeImageUrl } from '../utils/imageUrl.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveCoordsFromBody(body, fallbackUser) {
  const direct = parseCoords(body?.lat ?? body?.location?.lat, body?.lng ?? body?.location?.lng);
  if (direct) return direct;
  if (fallbackUser?.location) return extractLatLng(fallbackUser.location);
  return null;
}

/**
 * POST /api/shops
 * Shopkeeper creates their shop profile (one shop per owner).
 */
export async function createShop(req, res) {
  try {
    const existing = await Shop.findOne({ ownerId: req.user._id });
    if (existing) {
      return res.status(400).json({ message: 'You already have a registered shop' });
    }

    const {
      name,
      category,
      area,
      pincode,
      address,
      phone,
      deliveryFee = 0,
      minOrder = 0,
      deliveryEnabled = true,
      deliveryRadiusKm = 10,
      bannerUrl = '',
    } = req.body;
    const coords = resolveCoordsFromBody(req.body, req.user);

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
      deliveryEnabled: Boolean(deliveryEnabled),
      deliveryRadiusKm: Math.min(20, Math.max(1, Number(deliveryRadiusKm) || 10)),
      bannerUrl: normalizeImageUrl(bannerUrl),
      ...(coords ? { location: buildGeoPoint(coords.lat, coords.lng) } : {}),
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
 * Returns the logged-in shopkeeper's shop, delivery riders, and product catalog.
 */
export async function getMyShop(req, res) {
  try {
    const shop = await Shop.findOne({ ownerId: req.user._id });
    if (!shop) {
      return res.status(404).json({ message: 'Shop not created yet' });
    }

    const [deliveryMen, products] = await Promise.all([
      User.find({ shopId: shop._id, role: 'delivery' }).select(
        'name phone isAvailable location locationUpdatedAt createdAt'
      ),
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
 * Allows a shopkeeper to update shop details, category, or GPS location pin.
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
      'deliveryEnabled',
      'deliveryRadiusKm',
      'bannerUrl',
    ];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (field === 'deliveryRadiusKm') {
          const val = Number(req.body[field]);
          if (!Number.isFinite(val) || val < 1 || val > 20) {
            return res.status(400).json({ message: 'Delivery range must be between 1 and 20 km' });
          }
          shop[field] = val;
        } else if (field === 'deliveryEnabled') {
          shop[field] = Boolean(req.body[field]);
        } else if (field === 'bannerUrl') {
          shop[field] = normalizeImageUrl(req.body[field]);
        } else {
          shop[field] = req.body[field];
        }
      }
    }

    const coords = parseCoords(
      req.body?.lat ?? req.body?.location?.lat,
      req.body?.lng ?? req.body?.location?.lng
    );
    if (coords) {
      shop.location = buildGeoPoint(coords.lat, coords.lng);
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
 * Hyperlocal shop browse endpoint:
 * - Role-based isolation: shopkeepers only receive their own shop.
 * - Global search (`q`): matches shop name, category, area, address, or pincode.
 * - Hyperlocal radius (`lat`, `lng`, `radiusKm` clamped 10-20 km): returns ONLY shops
 *   within the chosen 10-20 km range sorted by nearest distance with `distanceKm` & `etaMinutes`.
 */
export async function listShops(req, res) {
  try {
    const { q, category, pincode, area, openOnly, deliverableOnly, lat, lng, radiusKm } = req.query;
    const filter = {};

    // Strict RBAC: shopkeepers can only see their own shop
    if (req.user?.role === 'shopkeeper') {
      filter.ownerId = req.user._id;
    }

    if (category && category !== 'All') filter.category = String(category).trim();
    if (pincode) filter.pincode = String(pincode).trim();
    if (area) filter.area = new RegExp(escapeRegex(String(area).trim()), 'i');
    if (openOnly === 'true') filter.isOpen = true;
    if (deliverableOnly === 'true') filter.deliveryEnabled = { $ne: false };

    if (q && String(q).trim()) {
      const rx = new RegExp(escapeRegex(String(q).trim()), 'i');
      filter.$or = [
        { name: rx },
        { category: rx },
        { area: rx },
        { address: rx },
        { pincode: rx },
      ];
    }

    const rawShops = await Shop.find(filter).sort({ isOpen: -1, createdAt: -1 }).lean();

    const userCoords = parseCoords(lat, lng);
    if (userCoords && req.user?.role !== 'shopkeeper') {
      const parsedRadius = Number(radiusKm);
      const effectiveRadiusKm = Number.isFinite(parsedRadius)
        ? Math.min(20, Math.max(10, parsedRadius))
        : 15;

      const nearbyShops = [];
      for (const shop of rawShops) {
        const shopCoords = extractLatLng(shop.location);
        if (!shopCoords) continue;
        const distanceKm = haversineKm(
          userCoords.lat,
          userCoords.lng,
          shopCoords.lat,
          shopCoords.lng
        );
        if (distanceKm <= effectiveRadiusKm) {
          const shopDeliveryEnabled = shop.deliveryEnabled !== false;
          const shopDeliveryRadiusKm = shop.deliveryRadiusKm ?? 10;
          const withinDeliveryRange = shopDeliveryEnabled && distanceKm <= shopDeliveryRadiusKm;

          if (deliverableOnly === 'true' && !withinDeliveryRange) continue;

          nearbyShops.push({
            ...shop,
            deliveryEnabled: shopDeliveryEnabled,
            deliveryRadiusKm: shopDeliveryRadiusKm,
            distanceKm,
            withinDeliveryRange,
            etaMinutes: estimateEtaMinutes(distanceKm),
          });
        }
      }

      nearbyShops.sort((a, b) => a.distanceKm - b.distanceKm);

      return res.json({
        shops: nearbyShops,
        appliedRadiusKm: effectiveRadiusKm,
        locationActive: true,
        totalCatalogShops: rawShops.length,
      });
    }

    return res.json({
      shops: rawShops,
      appliedRadiusKm: null,
      locationActive: false,
      totalCatalogShops: rawShops.length,
    });
  } catch (error) {
    console.error('List shops error:', error);
    return res.status(500).json({ message: 'Server error listing shops' });
  }
}

/**
 * GET /api/shops/:shopId
 * Returns one shop and its product catalog.
 * Strict RBAC: shopkeeper accounts are blocked (403) from viewing any shop other than their own.
 */
export async function getShopById(req, res) {
  try {
    const shop = await Shop.findById(req.params.shopId);
    if (!shop) {
      return res.status(404).json({ message: 'Shop not found' });
    }

    if (req.user?.role === 'shopkeeper' && !shop.ownerId.equals(req.user._id)) {
      return res.status(403).json({
        message: 'Shopkeeper accounts can only view and manage their own shop',
      });
    }

    const products = await Product.find({ shopId: shop._id }).sort({ category: 1, name: 1 });
    return res.json({ shop, products });
  } catch (error) {
    console.error('Get shop error:', error);
    return res.status(500).json({ message: 'Server error loading shop' });
  }
}
