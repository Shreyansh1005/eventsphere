import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { User } from '../models/User.js';
import { getSettings } from '../models/Setting.js';
import { protect, signToken } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { notify, notifyAdmins } from '../services/notify.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT) || 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please wait a few minutes and try again.' },
});

const portalOf = (role) => (role === 'admin' ? 'admin' : role === 'organizer' ? 'organizer' : 'attendee');

function session(user) {
  return { token: signToken(user), user: user.publicProfile(), portal: portalOf(user.role) };
}

/**
 * POST /api/auth/register
 * Body: { name, email, password, role: 'attendee' | 'organizer' | 'admin', company?, adminSecret? }
 */
router.post(
  '/register',
  authLimiter,
  ah(async (req, res) => {
    const { name, email, password, role = 'attendee', adminSecret, company, phone } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password) fail(400, 'Name, email, and password are required.');
    if (String(password).length < 8) fail(400, 'Password must be at least 8 characters.');
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) fail(400, 'Password must contain letters and numbers.');

    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) fail(409, 'An account with this email already exists.');

    const settings = await getSettings();
    let finalRole = 'attendee';
    if (role === 'organizer' || role === 'user') {
      if (!settings.allowOrganizerSignup) fail(403, 'Organizer sign-ups are currently closed. Contact the platform admin.');
      finalRole = 'organizer';
    }
    if (role === 'admin') {
      const expected = process.env.ADMIN_SECRET;
      if (!expected || adminSecret !== expected) fail(403, 'Invalid admin secret. Cannot create admin account.');
      finalRole = 'admin';
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: finalRole,
      company: company?.trim() || '',
      phone: phone?.trim() || '',
      lastLoginAt: new Date(),
    });

    await notify(user._id, {
      type: 'system',
      title: `Welcome to EventSphere, ${user.name.split(' ')[0]}!`,
      message:
        finalRole === 'organizer'
          ? 'Your organizer workspace is ready. Create your first event, add ticket types and start selling.'
          : 'Discover events, book tickets and keep everything in one place.',
      link: finalRole === 'organizer' ? '/organizer/events/new' : '/me',
      email: false,
    });
    if (finalRole === 'organizer') {
      await notifyAdmins({ type: 'system', title: 'New organizer joined', message: `${user.name} (${user.email}) registered as an organizer.`, link: '/admin/users' });
    }

    res.status(201).json({ success: true, message: 'Account created.', data: session(user) });
  })
);

/**
 * POST /api/auth/login
 * Body: { email, password, portal? } — when `portal` is given, the account must have access to it.
 */
router.post(
  '/login',
  authLimiter,
  ah(async (req, res) => {
    const { email, password, portal } = req.body || {};
    if (!email?.trim() || !password) fail(400, 'Email and password are required.');

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.matchPassword(password))) fail(401, 'Invalid email or password.');
    if (user.status === 'suspended') fail(403, 'Your account is suspended. Contact the platform admin.');

    if (user.role === 'user') user.role = 'organizer'; // migrate v1 accounts
    if (portal === 'admin' && user.role !== 'admin') fail(403, 'This account does not have admin access.');
    if (portal === 'organizer' && !['organizer', 'admin'].includes(user.role)) {
      fail(403, 'This is an attendee account. Switch to the Attendee portal, or upgrade to organizer from your profile.');
    }

    user.lastLoginAt = new Date();
    await user.save();
    res.json({ success: true, message: 'Signed in successfully.', data: session(user) });
  })
);

/** GET /api/auth/me */
router.get('/me', protect, (req, res) => {
  res.json({ success: true, data: req.user.publicProfile() });
});

/** PUT /api/auth/profile */
router.put(
  '/profile',
  protect,
  ah(async (req, res) => {
    const allowed = ['name', 'avatar', 'phone', 'company', 'bio', 'website', 'notificationPrefs'];
    for (const key of allowed) if (req.body[key] !== undefined) req.user[key] = req.body[key];
    await req.user.save();
    res.json({ success: true, message: 'Profile updated.', data: req.user.publicProfile() });
  })
);

/** PUT /api/auth/password */
router.put(
  '/password',
  protect,
  ah(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.matchPassword(currentPassword || ''))) fail(400, 'Current password is incorrect.');
    if (!newPassword || newPassword.length < 8) fail(400, 'New password must be at least 8 characters.');
    user.password = newPassword;
    await user.save();
    res.json({ success: true, message: 'Password changed.' });
  })
);

/** POST /api/auth/upgrade — attendee becomes organizer (Backstage-style "start hosting") */
router.post(
  '/upgrade',
  protect,
  ah(async (req, res) => {
    if (req.user.role !== 'attendee') fail(400, 'Your account can already host events.');
    const settings = await getSettings();
    if (!settings.allowOrganizerSignup) fail(403, 'Organizer access is currently by invitation only.');
    req.user.role = 'organizer';
    if (req.body?.company) req.user.company = req.body.company;
    await req.user.save();
    res.json({ success: true, message: 'You can now host events.', data: session(req.user) });
  })
);

export default router;
