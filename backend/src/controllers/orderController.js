import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Shop from '../models/Shop.js';
import User from '../models/User.js';
import { extractLatLng, haversineKm, parseCoords } from '../utils/geo.js';

/**
 * Populates order references and emits real-time updates to involved rooms.
 */
async function emitOrderEvent(req, order, eventName = 'order:updated') {
  const io = req.app.get('io');
  if (!io) return;

  const populated = await Order.findById(order._id)
    .populate('shopId', 'name phone area address location')
    .populate('customerId', 'name phone')
    .populate('deliveryManId', 'name phone location locationUpdatedAt');

  if (!populated) return;

  const shopId = populated.shopId?._id || order.shopId;
  const customerId = populated.customerId?._id || order.customerId;
  const deliveryManId = populated.deliveryManId?._id || order.deliveryManId;

  if (eventName === 'order:new') {
    io.to(`shop:${shopId}`).emit('order:new', populated);
    return;
  }

  io.to(`shop:${shopId}`).emit('order:updated', populated);
  io.to(`user:${customerId}`).emit('order:updated', populated);
  if (deliveryManId) {
    io.to(`delivery:${deliveryManId}`).emit(
      eventName === 'order:assigned' ? 'order:assigned' : 'order:updated',
      populated
    );
  }
}

/**
 * POST /api/orders
 * Customer places a single-shop order. Prices are verified on the server from MongoDB.
 */
export async function createOrder(req, res) {
  try {
    const { shopId, items, address, paymentMethod = 'COD' } = req.body;

    if (!shopId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'shopId and at least one item are required' });
    }

    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res.status(404).json({ message: 'Shop not found' });
    }
    if (!shop.isOpen) {
      return res.status(400).json({ message: 'This shop is currently closed' });
    }
    if (shop.deliveryEnabled === false) {
      return res.status(400).json({
        message: `${shop.name} is currently not offering home delivery`,
      });
    }

    const resolvedCustomerCoords =
      parseCoords(req.body?.customerLocation?.lat, req.body?.customerLocation?.lng) ||
      extractLatLng(req.user?.location);
    const shopCoords = extractLatLng(shop.location);
    if (resolvedCustomerCoords && shopCoords) {
      const distanceKm = haversineKm(
        shopCoords.lat,
        shopCoords.lng,
        resolvedCustomerCoords.lat,
        resolvedCustomerCoords.lng
      );
      const maxRange = shop.deliveryRadiusKm ?? 10;
      if (distanceKm > maxRange) {
        return res.status(400).json({
          message: `You are ${distanceKm} km away. ${shop.name} only delivers within ${maxRange} km.`,
        });
      }
    }

    const qtyByProduct = new Map();
    for (const item of items) {
      const qty = Number(item.qty);
      if (!Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({ message: 'Each item quantity must be at least 1' });
      }
      const id = String(item.productId);
      qtyByProduct.set(id, (qtyByProduct.get(id) || 0) + qty);
    }

    const productIds = Array.from(qtyByProduct.keys());
    const dbProducts = await Product.find({ _id: { $in: productIds }, shopId: shop._id });
    const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

    const orderItems = [];
    let itemsTotal = 0;

    for (const [productId, qty] of qtyByProduct.entries()) {
      const dbProduct = productMap.get(productId);
      if (!dbProduct) {
        return res.status(400).json({
          message: 'All items in an order must belong to the selected shop',
        });
      }
      if (!dbProduct.inStock || (dbProduct.stockQty !== null && dbProduct.stockQty === 0)) {
        return res.status(400).json({ message: `${dbProduct.name} is currently out of stock` });
      }
      if (dbProduct.stockQty !== null && qty > dbProduct.stockQty) {
        return res.status(400).json({
          message: `Only ${dbProduct.stockQty} ${dbProduct.name} available in stock`,
        });
      }

      orderItems.push({
        productId: dbProduct._id,
        name: dbProduct.name,
        price: dbProduct.price,
        qty,
      });
      itemsTotal += dbProduct.price * qty;
    }

    if (itemsTotal < shop.minOrder) {
      return res.status(400).json({
        message: `Minimum order amount for ${shop.name} is ₹${shop.minOrder}`,
      });
    }

    // Atomically decrement limited-stock products; roll back if any concurrent item runs out
    const decremented = [];
    for (const item of orderItems) {
      const dbProduct = productMap.get(item.productId.toString());
      if (dbProduct.stockQty === null) continue;

      const updated = await Product.findOneAndUpdate(
        {
          _id: dbProduct._id,
          inStock: true,
          stockQty: { $gte: item.qty },
        },
        { $inc: { stockQty: -item.qty } },
        { new: true }
      );

      if (!updated) {
        for (const prev of decremented) {
          await Product.updateOne(
            { _id: prev.productId },
            { $inc: { stockQty: prev.qty }, $set: { inStock: true } }
          );
        }
        return res.status(400).json({
          message: `Not enough stock left for ${dbProduct.name}`,
        });
      }

      decremented.push({ productId: dbProduct._id, qty: item.qty });
      if (updated.stockQty === 0) {
        updated.inStock = false;
        await updated.save();
      }
    }

    const deliveryFee = shop.deliveryFee || 0;
    const totalAmount = itemsTotal + deliveryFee;
    const deliveryOtp = String(Math.floor(1000 + Math.random() * 9000));

    const order = await Order.create({
      customerId: req.user._id,
      shopId: shop._id,
      items: orderItems,
      itemsTotal,
      deliveryFee,
      totalAmount,
      paymentMethod,
      address,
      deliveryOtp,
      ...(resolvedCustomerCoords
        ? { customerLocation: { lat: resolvedCustomerCoords.lat, lng: resolvedCustomerCoords.lng } }
        : {}),
    });

    await emitOrderEvent(req, order, 'order:new');
    return res.status(201).json({ order });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMsg = Object.values(error.errors)[0]?.message || 'Validation failed';
      return res.status(400).json({ message: firstMsg });
    }
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid ID format' });
    }
    console.error('Create order error:', error);
    return res.status(500).json({ message: 'Server error placing order' });
  }
}

/**
 * GET /api/orders/my
 * Customer views their own order history.
 */
export async function getMyOrders(req, res) {
  try {
    const orders = await Order.find({
      customerId: req.user._id,
      hiddenBy: { $ne: req.user._id },
    })
      .populate('shopId', 'name phone area address location')
      .populate('deliveryManId', 'name phone location locationUpdatedAt')
      .sort({ createdAt: -1 });
    return res.json({ orders });
  } catch (error) {
    console.error('Get my orders error:', error);
    return res.status(500).json({ message: 'Server error loading your orders' });
  }
}

/**
 * GET /api/orders/shop
 * Shopkeeper views incoming & past orders for their shop.
 */
export async function getShopOrders(req, res) {
  try {
    const shop = await Shop.findOne({ ownerId: req.user._id });
    if (!shop) {
      return res.status(404).json({ message: 'Create your shop profile first' });
    }

    const orders = await Order.find({
      shopId: shop._id,
      hiddenBy: { $ne: req.user._id },
    })
      .populate('shopId', 'name phone area address location')
      .populate('customerId', 'name phone')
      .populate('deliveryManId', 'name phone location locationUpdatedAt')
      .sort({ createdAt: -1 });
    return res.json({ orders });
  } catch (error) {
    console.error('Get shop orders error:', error);
    return res.status(500).json({ message: 'Server error loading shop orders' });
  }
}

/**
 * PATCH /api/orders/:orderId/status
 * Shopkeeper updates order preparation status (accepted, packed, cancelled).
 */
export async function updateOrderStatus(req, res) {
  try {
    const { status } = req.body;
    if (!['accepted', 'packed', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status update for shopkeeper' });
    }

    const shop = await Shop.findOne({ ownerId: req.user._id });
    if (!shop) return res.status(404).json({ message: 'Shop not found' });

    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.shopId.equals(shop._id)) {
      return res.status(403).json({ message: 'Order belongs to another shop' });
    }
    if (['delivered', 'cancelled'].includes(order.status)) {
      return res.status(400).json({ message: `Cannot change status of a ${order.status} order` });
    }

    order.status = status;
    await order.save();

    if (status === 'cancelled') {
      for (const item of order.items || []) {
        await Product.updateOne(
          { _id: item.productId, stockQty: { $ne: null } },
          { $inc: { stockQty: item.qty }, $set: { inStock: true } }
        );
      }
    }

    await emitOrderEvent(req, order, 'order:updated');
    return res.json({ order });
  } catch (error) {
    console.error('Update order status error:', error);
    return res.status(500).json({ message: 'Server error updating order status' });
  }
}

/**
 * PATCH /api/orders/:orderId/assign
 * Shopkeeper assigns one of their own delivery riders and marks out_for_delivery.
 */
export async function assignDeliveryMan(req, res) {
  try {
    const { deliveryManId } = req.body;
    if (!deliveryManId) {
      return res.status(400).json({ message: 'deliveryManId is required' });
    }

    const shop = await Shop.findOne({ ownerId: req.user._id });
    if (!shop) return res.status(404).json({ message: 'Shop not found' });

    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.shopId.equals(shop._id)) {
      return res.status(403).json({ message: 'Order belongs to another shop' });
    }
    if (['delivered', 'cancelled'].includes(order.status)) {
      return res.status(400).json({ message: `Cannot assign rider to a ${order.status} order` });
    }

    const rider = await User.findById(deliveryManId);
    if (!rider || rider.role !== 'delivery' || !rider.shopId?.equals(shop._id)) {
      return res.status(400).json({ message: 'Rider must be a delivery man from your own shop' });
    }

    order.deliveryManId = rider._id;
    order.status = 'out_for_delivery';
    const initialRiderCoords = extractLatLng(rider.location) || extractLatLng(shop.location);
    if (initialRiderCoords) {
      order.riderLocation = {
        lat: initialRiderCoords.lat,
        lng: initialRiderCoords.lng,
        updatedAt: new Date(),
      };
    }
    await order.save();
    await emitOrderEvent(req, order, 'order:assigned');

    return res.json({ order });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid ID format' });
    }
    console.error('Assign delivery man error:', error);
    return res.status(500).json({ message: 'Server error assigning delivery rider' });
  }
}

/**
 * GET /api/orders/delivery
 * Delivery rider views orders assigned to them.
 */
export async function getDeliveryOrders(req, res) {
  try {
    const orders = await Order.find({
      deliveryManId: req.user._id,
      hiddenBy: { $ne: req.user._id },
    })
      .populate('shopId', 'name address phone location')
      .populate('customerId', 'name phone')
      .sort({ createdAt: -1 });
    return res.json({ orders });
  } catch (error) {
    console.error('Get delivery orders error:', error);
    return res.status(500).json({ message: 'Server error loading assigned deliveries' });
  }
}

/**
 * PATCH /api/orders/:orderId/deliver
 * Delivery rider completes delivery after verifying the customer's 4-digit OTP.
 */
export async function markOrderDelivered(req, res) {
  try {
    const { otp, cashCollected } = req.body;
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (!order.deliveryManId || !order.deliveryManId.equals(req.user._id)) {
      return res.status(403).json({ message: 'This order is not assigned to you' });
    }
    if (order.status === 'delivered') {
      return res.status(400).json({ message: 'Order has already been delivered' });
    }
    if (order.status === 'cancelled') {
      return res.status(400).json({ message: 'Cannot deliver a cancelled order' });
    }

    if (String(otp).trim() !== order.deliveryOtp) {
      return res.status(400).json({ message: 'Invalid delivery OTP' });
    }

    order.status = 'delivered';
    if (order.paymentMethod === 'COD') {
      order.cashCollected = cashCollected !== undefined ? Boolean(cashCollected) : true;
    }
    await order.save();
    await emitOrderEvent(req, order, 'order:updated');

    return res.json({ order });
  } catch (error) {
    console.error('Deliver order error:', error);
    return res.status(500).json({ message: 'Server error completing delivery' });
  }
}

/**
 * DELETE /api/orders/:orderId
 * Allows a customer, shopkeeper, or delivery rider to delete a PAST (delivered/cancelled)
 * order from their own history without erasing the other party's receipt.
 * Once all involved parties delete it, the document is physically purged from MongoDB.
 */
export async function deletePastOrder(req, res) {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (!['delivered', 'cancelled'].includes(order.status)) {
      return res.status(400).json({
        message: 'Only delivered or cancelled past orders can be deleted',
      });
    }

    const shop = await Shop.findById(order.shopId).select('ownerId');
    const userIdStr = req.user._id.toString();

    const isCustomer = order.customerId?.toString() === userIdStr;
    const isShopOwner = shop?.ownerId?.toString() === userIdStr;
    const isAssignedRider = order.deliveryManId?.toString() === userIdStr;

    if (!isCustomer && !isShopOwner && !isAssignedRider) {
      return res.status(403).json({
        message: 'You are not authorized to delete this order',
      });
    }

    const hiddenSet = new Set((order.hiddenBy || []).map((id) => id.toString()));
    hiddenSet.add(userIdStr);

    // Determine all existing participants; physically purge once every participant has deleted it
    const participantIds = [
      order.customerId?.toString(),
      shop?.ownerId?.toString(),
      order.deliveryManId?.toString(),
    ].filter(Boolean);

    const allHidden = participantIds.every((pid) => hiddenSet.has(pid));
    if (allHidden) {
      await Order.deleteOne({ _id: order._id });
      return res.json({ message: 'Past order permanently deleted', purged: true });
    }

    await Order.updateOne({ _id: order._id }, { $addToSet: { hiddenBy: req.user._id } });
    return res.json({ message: 'Past order removed from your history', purged: false });
  } catch (error) {
    console.error('Delete past order error:', error);
    return res.status(500).json({ message: 'Server error deleting past order' });
  }
}
