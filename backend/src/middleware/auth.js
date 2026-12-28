import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

const secret = () => process.env.JWT_SECRET || 'eventsphere-dev-secret-change-me';

export function signToken(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role, email: user.email },
    secret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

async function resolveUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  const decoded = jwt.verify(token, secret());
  return User.findById(decoded.id);
}

/** Require a valid JWT — attaches req.user */
export async function protect(req, res, next) {
  try {
    const user = await resolveUser(req);
    if (!user) return res.status(401).json({ success: false, message: 'Not authorized. Please sign in.' });
    if (user.status === 'suspended') {
      return res.status(403).json({ success: false, message: 'Your account is suspended. Contact the platform admin.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired session. Please sign in again.' });
  }
}

/** Attach req.user if a valid token is present, otherwise continue anonymously */
export async function optionalAuth(req, _res, next) {
  try {
    req.user = (await resolveUser(req)) || null;
  } catch {
    req.user = null;
  }
  next();
}

/** Require one of the given roles (use after protect). Admin always passes. */
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: 'Not authorized.' });
  if (req.user.role === 'admin' || roles.includes(req.user.role)) return next();
  return res.status(403).json({ success: false, message: `This area requires ${/^[aeiou]/i.test(roles[0]) ? 'an' : 'a'} ${roles.join(' / ')} account.` });
};

export const requireAdmin = requireRole('admin');
