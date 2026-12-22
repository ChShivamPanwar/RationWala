import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    unit: {
      type: String,
      required: [true, 'Unit is required (e.g. 1 kg, 500 ml, 1 packet)'],
      trim: true,
    },
    category: {
      type: String,
      default: 'General',
      trim: true,
    },
    // Simple 1-tap toggle for local shops + optional exact stock limit
    inStock: {
      type: Boolean,
      default: true,
    },
    stockQty: {
      type: Number,
      default: null,
      min: [0, 'Stock quantity cannot be negative'],
    },
    imageUrl: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

const Product = mongoose.model('Product', productSchema);
export default Product;
