import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Shop from '../models/Shop.js';
import User from '../models/User.js';
import { broadcastRiderLocation } from '../socket/socket.js';
import { buildGeoPoint, parseCoords } from '../utils/geo.js';
import { normalizeImageUrl } from '../utils/imageUrl.js';
import { isEmailConfigured, maskEmail, sendOtpEmail } from '../utils/mailer.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is missing in environment configuration');
  }
  return jwt.sign(
    { userId: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

/**
 * POST /api/auth/register
 * Public registration for customers and shopkeepers.
 */
export async function register(req, res) {
  try {
    const { name, phone, email, password, role = 'customer' } = req.body;

    if (!name || !phone || !password) {
      return res.status(400).json({ message: 'Name, phone, and password are required' });
    }

    if (
      typeof name !== 'string' ||
      typeof phone !== 'string' ||
      typeof password !== 'string' ||
      (email !== undefined && typeof email !== 'string')
    ) {
      return res.status(400).json({ message: 'Invalid input format' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    // Delivery riders must be created by their shopkeeper so they bind to the right shop
    if (!['customer', 'shopkeeper'].includes(role)) {
      return res.status(400).json({ message: 'Role must be customer or shopkeeper' });
    }

    const cleanPhone = String(phone).trim();
    const existingPhone = await User.findOne({ phone: cleanPhone });
    if (existingPhone) {
      return res.status(400).json({ message: 'An account with this phone number already exists' });
    }

    const cleanEmail = email ? String(email).trim().toLowerCase() : undefined;
    if (cleanEmail) {
      const existingEmail = await User.findOne({ email: cleanEmail });
      if (existingEmail) {
        return res.status(400).json({ message: 'An account with this email already exists' });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      phone: cleanPhone,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      passwordHash,
      role,
    });

    const token = signToken(user);
    return res.status(201).json({ token, user });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'An account with this phone or email already exists' });
    }
    if (error.name === 'ValidationError') {
      const firstMsg = Object.values(error.errors)[0]?.message || 'Validation failed';
      return res.status(400).json({ message: firstMsg });
    }
    console.error('Register error:', error);
    return res.status(500).json({ message: 'Server error during registration' });
  }
}

/**
 * POST /api/auth/login
 * Authenticates any user (customer, shopkeeper, or delivery) via phone + password.
 */
export async function login(req, res) {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json({ message: 'Phone and password are required' });
    }

    if (typeof phone !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Phone and password must be valid text values' });
    }

    const user = await User.findOne({ phone: String(phone).trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid phone number or password' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid phone number or password' });
    }

    const token = signToken(user);
    return res.json({ token, user });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Server error during login' });
  }
}

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's profile.
 */
export async function getMe(req, res) {
  return res.json({ user: req.user });
}

/**
 * POST /api/auth/delivery-men
 * Allows a logged-in shopkeeper to register their own delivery rider.
 */
export async function createDeliveryMan(req, res) {
  try {
    const { name, phone, password } = req.body;

    if (!name || !phone || !password) {
      return res.status(400).json({ message: 'Name, phone, and password are required' });
    }

    if (typeof name !== 'string' || typeof phone !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Invalid rider input format' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const shop = await Shop.findOne({ ownerId: req.user._id });
    if (!shop) {
      return res.status(400).json({
        message: 'Create your shop profile first before adding a delivery man',
      });
    }

    const existing = await User.findOne({ phone: String(phone).trim() });
    if (existing) {
      return res.status(400).json({ message: 'Phone number is already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const deliveryMan = await User.create({
      name,
      phone: String(phone).trim(),
      passwordHash,
      role: 'delivery',
      shopId: shop._id,
    });

    return res.status(201).json({ deliveryMan });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Phone number is already registered' });
    }
    if (error.name === 'ValidationError') {
      const firstMsg = Object.values(error.errors)[0]?.message || 'Validation failed';
      return res.status(400).json({ message: firstMsg });
    }
    console.error('Create delivery man error:', error);
    return res.status(500).json({ message: 'Server error creating delivery man' });
  }
}

/**
 * PATCH /api/auth/availability
 * Allows a delivery rider to toggle their Available / Offline status.
 */
export async function toggleAvailability(req, res) {
  try {
    req.user.isAvailable = !req.user.isAvailable;
    await req.user.save();
    return res.json({ user: req.user });
  } catch (error) {
    console.error('Toggle availability error:', error);
    return res.status(500).json({ message: 'Server error updating availability' });
  }
}

/**
 * PATCH /api/auth/email
 * Allows an existing logged-in user to link/update their email for real Email OTP login.
 */
export async function updateEmail(req, res) {
  try {
    const cleanEmail = String(req.body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ message: 'Enter a valid email address' });
    }

    const taken = await User.findOne({ email: cleanEmail, _id: { $ne: req.user._id } });
    if (taken) {
      return res.status(400).json({ message: 'This email is already linked to another account' });
    }

    req.user.email = cleanEmail;
    await req.user.save();
    return res.json({ user: req.user });
  } catch (error) {
    console.error('Update email error:', error);
    return res.status(500).json({ message: 'Server error updating email' });
  }
}

/**
 * PATCH /api/auth/profile
 * Allows a logged-in user to update name, phone, email, and saved delivery address.
 */
export async function updateProfile(req, res) {
  try {
    const { name, phone, email, address, avatarUrl } = req.body;

    if (name !== undefined) {
      const cleanName = String(name).trim();
      if (!cleanName) {
        return res.status(400).json({ message: 'Name cannot be empty' });
      }
      req.user.name = cleanName;
    }

    if (avatarUrl !== undefined) {
      const cleanAvatar = String(avatarUrl || '').trim();
      req.user.avatarUrl = cleanAvatar ? normalizeImageUrl(cleanAvatar) : '';
    }

    if (phone !== undefined) {
      const cleanPhone = String(phone).trim();
      if (!/^[0-9]{10}$/.test(cleanPhone)) {
        return res.status(400).json({ message: 'Phone number must be 10 digits' });
      }
      const phoneTaken = await User.findOne({ phone: cleanPhone, _id: { $ne: req.user._id } });
      if (phoneTaken) {
        return res.status(400).json({ message: 'This phone number is already registered' });
      }
      req.user.phone = cleanPhone;
    }

    if (email !== undefined) {
      const cleanEmail = String(email).trim().toLowerCase();
      if (!cleanEmail) {
        req.user.email = undefined;
      } else {
        if (!EMAIL_REGEX.test(cleanEmail)) {
          return res.status(400).json({ message: 'Enter a valid email address' });
        }
        const emailTaken = await User.findOne({ email: cleanEmail, _id: { $ne: req.user._id } });
        if (emailTaken) {
          return res.status(400).json({ message: 'This email is already linked to another account' });
        }
        req.user.email = cleanEmail;
      }
    }

    if (address && typeof address === 'object') {
      const nextPincode = String(address.pincode ?? req.user.address?.pincode ?? '').trim();
      if (nextPincode && !/^[0-9]{6}$/.test(nextPincode)) {
        return res.status(400).json({ message: 'Address pincode must be 6 digits' });
      }
      req.user.address = {
        street: String(address.street ?? req.user.address?.street ?? '').trim(),
        landmark: String(address.landmark ?? req.user.address?.landmark ?? '').trim(),
        area: String(address.area ?? req.user.address?.area ?? '').trim(),
        pincode: nextPincode,
      };
    }

    await req.user.save();
    return res.json({ user: req.user, message: 'Profile updated successfully' });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Phone or email is already linked to another account' });
    }
    if (error.name === 'ValidationError') {
      const firstMsg = Object.values(error.errors)[0]?.message || 'Validation failed';
      return res.status(400).json({ message: firstMsg });
    }
    console.error('Update profile error:', error);
    return res.status(500).json({ message: 'Server error updating profile' });
  }
}

/**
 * PATCH /api/auth/location
 * Syncs live GPS location for any user role (customer, shopkeeper, delivery).
 * - Shopkeepers automatically sync shop location if unset (or when syncShop=true).
 * - Delivery riders also broadcast live coordinates + ETA to active orders via Socket.io.
 */
export async function updateMyLocation(req, res) {
  try {
    const coords = parseCoords(req.body?.lat, req.body?.lng);
    if (!coords) {
      return res.status(400).json({ message: 'Valid latitude and longitude are required' });
    }

    const now = new Date();
    req.user.location = buildGeoPoint(coords.lat, coords.lng);
    req.user.locationUpdatedAt = now;
    await req.user.save();

    let shopSynced = false;
    if (req.user.role === 'shopkeeper') {
      const shop = await Shop.findOne({ ownerId: req.user._id });
      const needsCoords = !shop?.location?.coordinates || shop.location.coordinates.length !== 2;
      if (shop && (req.body?.syncShop === true || needsCoords)) {
        shop.location = buildGeoPoint(coords.lat, coords.lng);
        await shop.save();
        shopSynced = true;
      }
    }

    let activeOrderUpdates = [];
    if (req.user.role === 'delivery') {
      activeOrderUpdates = await broadcastRiderLocation(
        req.app.get('io'),
        req.user._id,
        coords.lat,
        coords.lng
      );
    }

    return res.json({
      user: req.user,
      location: coords,
      shopSynced,
      activeOrderUpdates,
    });
  } catch (error) {
    console.error('Update location error:', error);
    return res.status(500).json({ message: 'Server error updating location' });
  }
}

async function issuePasswordResetOtp(user) {
  if (!isEmailConfigured()) {
    const err = new Error('Email OTP is not configured on the server yet.');
    err.statusCode = 503;
    throw err;
  }
  if (!user.email) {
    const err = new Error('Link your email in Profile settings before resetting your password via OTP.');
    err.statusCode = 400;
    throw err;
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  user.passwordResetOtpHash = await bcrypt.hash(otp, 8);
  user.passwordResetOtpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
  await user.save();

  await sendOtpEmail(user.email, otp, user.name, 'password_reset');
  return maskEmail(user.email);
}

async function verifyOtpAndResetPassword(user, rawOtp, newPassword) {
  const otp = String(rawOtp || '').trim();
  const nextPassword = String(newPassword || '');

  if (!/^[0-9]{6}$/.test(otp)) {
    return { status: 400, message: 'Enter the 6-digit Email OTP first before resetting password' };
  }
  if (typeof newPassword !== 'string' || nextPassword.length < 6) {
    return { status: 400, message: 'New password must be at least 6 characters' };
  }
  if (!user.passwordResetOtpHash || !user.passwordResetOtpExpiresAt) {
    return { status: 400, message: 'No active password reset OTP. Request a new OTP first.' };
  }
  if (user.passwordResetOtpExpiresAt.getTime() < Date.now()) {
    user.passwordResetOtpHash = null;
    user.passwordResetOtpExpiresAt = null;
    await user.save();
    return { status: 400, message: 'Password reset OTP expired. Request a new OTP.' };
  }

  const isValid = await bcrypt.compare(otp, user.passwordResetOtpHash);
  if (!isValid) {
    return { status: 401, message: 'Invalid OTP. Check your email and try again.' };
  }

  user.passwordResetOtpHash = null;
  user.passwordResetOtpExpiresAt = null;
  user.passwordHash = await bcrypt.hash(nextPassword, 10);
  await user.save();
  return null;
}

/**
 * POST /api/auth/request-password-otp
 * Public endpoint: sends a 6-digit password-reset OTP to a registered email.
 */
export async function requestPasswordResetOtp(req, res) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: 'Enter a valid registered email address' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        message: 'No account is linked to this email. Link your email first to reset password.',
      });
    }

    const maskedEmail = await issuePasswordResetOtp(user);
    return res.json({
      message: `6-digit password reset OTP sent to ${maskedEmail}`,
      maskedEmail,
    });
  } catch (error) {
    console.error('Request password reset OTP error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message || 'Could not send reset OTP email' });
  }
}

/**
 * POST /api/auth/reset-password
 * Public endpoint: resets password strictly after verifying the 6-digit Email OTP.
 */
export async function resetPasswordWithOtp(req, res) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const { otp, newPassword } = req.body;

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: 'Enter your registered email address' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'No account found for this email' });
    }

    const err = await verifyOtpAndResetPassword(user, otp, newPassword);
    if (err) {
      return res.status(err.status).json({ message: err.message });
    }

    return res.json({ message: 'Password reset successfully. Sign in with your new password.' });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ message: 'Server error resetting password' });
  }
}

/**
 * POST /api/auth/me/password-otp
 * Logged-in endpoint: sends a 6-digit password-reset OTP to the user's linked email.
 */
export async function requestMyPasswordOtp(req, res) {
  try {
    const maskedEmail = await issuePasswordResetOtp(req.user);
    return res.json({
      message: `6-digit password reset OTP sent to ${maskedEmail}`,
      maskedEmail,
    });
  } catch (error) {
    console.error('Request my password OTP error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message || 'Could not send reset OTP email' });
  }
}

/**
 * PATCH /api/auth/password
 * Logged-in endpoint: resets password ONLY after verifying the 6-digit Email OTP.
 */
export async function changePassword(req, res) {
  try {
    const { otp, newPassword } = req.body;
    const err = await verifyOtpAndResetPassword(req.user, otp, newPassword);
    if (err) {
      return res.status(err.status).json({ message: err.message });
    }
    return res.json({ message: 'Password reset successfully via Email OTP' });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ message: 'Server error updating password' });
  }
}

/**
 * DELETE /api/auth/me
 * Permanently deletes the logged-in user account after confirmation.
 */
export async function deleteAccount(req, res) {
  try {
    const confirmation = String(req.body?.confirmation || '').trim().toUpperCase();
    if (confirmation !== 'DELETE') {
      return res.status(400).json({
        message: 'Type DELETE to confirm permanent account deletion',
      });
    }

    const activeStatuses = ['placed', 'accepted', 'packed', 'out_for_delivery'];

    if (req.user.role === 'shopkeeper') {
      const shop = await Shop.findOne({ ownerId: req.user._id });
      if (shop) {
        await Order.updateMany(
          { shopId: shop._id, status: { $in: activeStatuses } },
          { $set: { status: 'cancelled' } }
        );
        await Product.deleteMany({ shopId: shop._id });
        await User.deleteMany({ shopId: shop._id, role: 'delivery' });
        await Shop.deleteOne({ _id: shop._id });
      }
    } else if (req.user.role === 'customer') {
      const activeOrders = await Order.find({
        customerId: req.user._id,
        status: { $in: activeStatuses },
      });
      for (const order of activeOrders) {
        order.status = 'cancelled';
        await order.save();
        for (const item of order.items) {
          await Product.updateOne(
            { _id: item.productId, stockQty: { $ne: null } },
            { $inc: { stockQty: item.qty }, $set: { inStock: true } }
          );
        }
      }
    } else if (req.user.role === 'delivery') {
      await Order.updateMany(
        { deliveryManId: req.user._id, status: { $in: activeStatuses } },
        { $set: { deliveryManId: null } }
      );
    }

    await User.deleteOne({ _id: req.user._id });
    return res.json({ message: 'Account deleted permanently' });
  } catch (error) {
    console.error('Delete account error:', error);
    return res.status(500).json({ message: 'Server error deleting account' });
  }
}

/**
 * POST /api/auth/request-otp
 * Generates a 6-digit login OTP (valid 5 mins) and emails it strictly to a registered email.
 */
export async function requestLoginOtp(req, res) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        message: 'Enter a valid registered email address (phone numbers are not accepted for Email OTP)',
      });
    }

    if (!isEmailConfigured()) {
      return res.status(503).json({
        message: 'Email OTP is not configured on the server yet. Please sign in with Password.',
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        message:
          'No account is linked to this email. Sign up with email, or sign in with Password to link your email.',
      });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    user.loginOtpHash = await bcrypt.hash(otp, 8);
    user.loginOtpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await user.save();

    await sendOtpEmail(user.email, otp, user.name);
    const maskedEmail = maskEmail(user.email);

    return res.json({
      message: `6-digit OTP sent to ${maskedEmail}`,
      maskedEmail,
    });
  } catch (error) {
    console.error('Request OTP error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message || 'Could not send login OTP email' });
  }
}

/**
 * POST /api/auth/verify-otp
 * Verifies the 6-digit Email OTP and returns a signed JWT + user profile.
 */
export async function verifyLoginOtp(req, res) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();

    if (!EMAIL_REGEX.test(email) || !otp) {
      return res.status(400).json({ message: 'Valid registered email and 6-digit OTP are required' });
    }

    const user = await User.findOne({ email });
    if (!user || !user.loginOtpHash || !user.loginOtpExpiresAt) {
      return res.status(400).json({ message: 'No active OTP found. Request a new OTP.' });
    }

    if (user.loginOtpExpiresAt.getTime() < Date.now()) {
      user.loginOtpHash = null;
      user.loginOtpExpiresAt = null;
      await user.save();
      return res.status(400).json({ message: 'OTP expired. Request a new one.' });
    }

    const isValid = await bcrypt.compare(otp, user.loginOtpHash);
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid OTP' });
    }

    user.loginOtpHash = null;
    user.loginOtpExpiresAt = null;
    await user.save();

    const token = signToken(user);
    return res.json({ token, user });
  } catch (error) {
    console.error('Verify OTP error:', error);
    return res.status(500).json({ message: 'Server error verifying OTP' });
  }
}
