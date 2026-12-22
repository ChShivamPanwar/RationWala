import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Verifies the Bearer JWT token from the Authorization header
 * and attaches the logged-in user document to req.user.
 */
export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Not authorized: missing token' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({ message: 'Not authorized: user no longer exists' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Not authorized: invalid or expired token' });
  }
}

/**
 * Optional auth middleware for public browse endpoints that apply extra rules
 * when a signed-in user (such as a shopkeeper) calls them.
 */
export async function optionalProtect(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId);
      if (user) req.user = user;
    }
  } catch {
    // Invalid/expired optional token is treated as guest on public endpoints
  }
  next();
}

/**
 * Restricts access to users whose role is included in allowedRoles.
 * Must be used after protect().
 */
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied: requires ${allowedRoles.join(' or ')} role`,
      });
    }
    next();
  };
}
