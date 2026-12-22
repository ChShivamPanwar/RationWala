import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    // Snapshot name & price at purchase time so future menu edits never alter past receipts
    name: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    qty: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true,
    },
    // Assigned by the shopkeeper from their own delivery riders
    deliveryManId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    items: {
      type: [orderItemSchema],
      validate: [(arr) => arr.length > 0, 'Order must contain at least one item'],
    },
    itemsTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    deliveryFee: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['COD', 'ONLINE'],
      default: 'COD',
    },
    // Tracks whether the delivery man collected COD cash to settle with the shopkeeper
    cashCollected: {
      type: Boolean,
      default: false,
    },
    address: {
      street: { type: String, required: [true, 'Street/House is required'], trim: true },
      landmark: { type: String, required: [true, 'Landmark is required'], trim: true },
      area: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
      phone: { type: String, required: [true, 'Delivery phone is required'], trim: true },
    },
    status: {
      type: String,
      enum: ['placed', 'accepted', 'packed', 'out_for_delivery', 'delivered', 'cancelled'],
      default: 'placed',
    },
    deliveryOtp: {
      type: String,
      required: true,
    },
    // Customer destination GPS pin captured at checkout for live ETA map
    customerLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    // Real-time delivery rider coordinates streamed via Socket.io / REST
    riderLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      updatedAt: { type: Date, default: null },
    },
    // Tracks which users (customer, shopkeeper, rider) deleted this past order from their own history
    hiddenBy: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
  },
  { timestamps: true }
);

const Order = mongoose.model('Order', orderSchema);
export default Order;
