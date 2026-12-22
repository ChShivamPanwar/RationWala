import mongoose from 'mongoose';

const shopSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // Each shopkeeper owns one shop in V1
    },
    name: {
      type: String,
      required: [true, 'Shop name is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: ['Kirana', 'Dairy', 'Bakery', 'Medical', 'Vegetables', 'Toy & Gifting', 'Other'],
      default: 'Kirana',
    },
    area: {
      type: String,
      required: [true, 'Area/Mohalla is required'],
      trim: true,
    },
    pincode: {
      type: String,
      required: [true, 'Pincode is required'],
      trim: true,
      match: [/^[0-9]{6}$/, 'Pincode must be 6 digits'],
    },
    address: {
      type: String,
      required: [true, 'Shop address is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Shop phone number is required'],
      trim: true,
      match: [/^[0-9]{10}$/, 'Shop phone must be 10 digits'],
    },
    isOpen: {
      type: Boolean,
      default: true,
    },
    deliveryFee: {
      type: Number,
      default: 0,
      min: 0,
    },
    minOrder: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

// Speeds up customer searches filtering open shops by pincode
shopSchema.index({ pincode: 1, isOpen: 1 });

const Shop = mongoose.model('Shop', shopSchema);
export default Shop;
