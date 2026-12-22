import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
      match: [/^[0-9]{10}$/, 'Phone number must be 10 digits'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address'],
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: '',
    },
    // Live GeoJSON location synced for customers, shopkeepers, and delivery riders
    location: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: undefined,
      },
    },
    locationUpdatedAt: {
      type: Date,
      default: null,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
    },
    role: {
      type: String,
      enum: ['customer', 'shopkeeper', 'delivery'],
      default: 'customer',
    },
    // Links a delivery rider to the specific shopkeeper's Shop they work for
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      default: null,
    },
    // Used by delivery riders to mark if they are ready for assignments
    isAvailable: {
      type: Boolean,
      default: true,
    },
    // Optional saved default delivery address for customers
    address: {
      street: { type: String, trim: true, default: '' },
      landmark: { type: String, trim: true, default: '' },
      area: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
    },
    // Temporary hashed OTP for email OTP login (expires in 5 mins)
    loginOtpHash: {
      type: String,
      default: null,
    },
    loginOtpExpiresAt: {
      type: Date,
      default: null,
    },
    // Temporary hashed OTP for password reset (expires in 5 mins)
    passwordResetOtpHash: {
      type: String,
      default: null,
    },
    passwordResetOtpExpiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    // Automatically strip sensitive/internal fields whenever User is sent as JSON
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.loginOtpHash;
        delete ret.loginOtpExpiresAt;
        delete ret.passwordResetOtpHash;
        delete ret.passwordResetOtpExpiresAt;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ location: '2dsphere' }, { sparse: true });

const User = mongoose.model('User', userSchema);
export default User;
