import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Shop from '../models/Shop.js';
import User from '../models/User.js';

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
    const { name, phone, password, role = 'customer' } = req.body;

    if (!name || !phone || !password) {
      return res.status(400).json({ message: 'Name, phone, and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    // Delivery riders must be created by their shopkeeper so they bind to the right shop
    if (!['customer', 'shopkeeper'].includes(role)) {
      return res.status(400).json({ message: 'Role must be customer or shopkeeper' });
    }

    const existing = await User.findOne({ phone: String(phone).trim() });
    if (existing) {
      return res.status(400).json({ message: 'An account with this phone number already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      phone: String(phone).trim(),
      passwordHash,
      role,
    });

    const token = signToken(user);
    return res.status(201).json({ token, user });
  } catch (error) {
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
