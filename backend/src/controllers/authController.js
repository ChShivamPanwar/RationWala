import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Shop from '../models/Shop.js';
import User from '../models/User.js';
import { isEmailConfigured, maskEmail, sendOtpEmail } from '../utils/mailer.js';

function findUserByIdentifier(rawIdentifier) {
  const value = String(rawIdentifier || '').trim();
  if (!value) return null;
  if (value.includes('@')) {
    return User.findOne({ email: value.toLowerCase() });
  }
  return User.findOne({ phone: value });
}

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
 * POST /api/auth/request-otp
 * Generates a 6-digit login OTP (valid 5 mins) and emails it to the user's registered email.
 * Never returns any OTP in the HTTP response.
 */
export async function requestLoginOtp(req, res) {
  try {
    const identifier = String(req.body.identifier || req.body.phone || req.body.email || '').trim();
    if (!identifier) {
      return res.status(400).json({ message: 'Enter your registered phone number or email' });
    }

    if (!isEmailConfigured()) {
      return res.status(503).json({
        message: 'Email OTP is not configured on the server yet. Please sign in with Password.',
      });
    }

    const user = await findUserByIdentifier(identifier);
    if (!user) {
      return res.status(404).json({
        message: 'No account found for this phone number or email. Please sign up first.',
      });
    }

    if (!user.email) {
      return res.status(400).json({
        message:
          'No email is linked to this phone number yet. Sign in with Password first and link your email.',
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
    const identifier = String(req.body.identifier || req.body.phone || req.body.email || '').trim();
    const otp = String(req.body.otp || '').trim();

    if (!identifier || !otp) {
      return res.status(400).json({ message: 'Phone/email and 6-digit OTP are required' });
    }

    const user = await findUserByIdentifier(identifier);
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
