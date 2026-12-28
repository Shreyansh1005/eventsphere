import { Router } from 'express';
import { Event, CATEGORIES } from '../models/Event.js';
import { optionalAuth } from '../middleware/auth.js';
import { ah, fail, escapeRegex } from '../utils/http.js';
import { getSettings } from '../models/Setting.js';
import { User } from '../models/User.js';
import { stripeEnabled } from '../services/payments.js';

const router = Router();

const PUBLIC_FILTER = { status: { $in: ['published', 'completed'] }, moderation: 'approved' };

/** Which direct-payment methods the organizer has set up (never the account details themselves) */
async function directMethods(event) {
  const u = await User.findById(event.createdBy).select('receiving');
  const r = u?.receiving || {};
  return [...(r.upiId ? ['upi'] : []), ...(r.accountNumber || r.iban || r.qrImage ? ['bank_transfer'] : [])];
}

/** GET /api/events — public, published events. Query: q, category, upcoming=true, featured=true, limit */
router.get(
  '/',
  ah(async (req, res) => {
    const filter = { ...PUBLIC_FILTER };
    if (req.query.category && CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
    if (req.query.featured === 'true') filter.isFeatured = true;
    if (req.query.upcoming === 'true') filter.startDate = { $gte: new Date(Date.now() - 12 * 3600e3) };
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(req.query.q), 'i');
      filter.$or = [{ title: rx }, { tagline: rx }, { location: rx }, { category: rx }, { 'organizer.name': rx }];
    }
    const limit = Math.min(parseInt(req.query.limit, 10) || 200, 500);
    const events = await Event.find(filter).sort({ startDate: 1 }).limit(limit);
    // upcoming first (featured on top), then past events most-recent first
    const now = Date.now() - 6 * 3600e3;
    const endOf = (e) => new Date(e.endDate || e.startDate || 0).getTime();
    const upcoming = events.filter((e) => endOf(e) >= now).sort((a, b) => (b.isFeatured - a.isFeatured) || (a.startDate - b.startDate));
    const past = events.filter((e) => endOf(e) < now).sort((a, b) => b.startDate - a.startDate);
    const data = [...upcoming, ...past].map((e) => e.toJSON());
    res.json({ success: true, count: data.length, data });
  })
);

/** GET /api/events/meta — categories + public checkout settings */
router.get(
  '/meta',
  ah(async (_req, res) => {
    const s = await getSettings();
    res.json({
      success: true,
      data: {
        categories: CATEGORIES,
        currency: s.currency,
        platformName: s.platformName,
        passFeesToBuyer: s.passFeesToBuyer,
        platformFeePercent: s.platformFeePercent,
        platformFeeFixed: s.platformFeeFixed,
        paymentMethods: Object.entries(s.paymentMethods.toObject ? s.paymentMethods.toObject() : s.paymentMethods)
          .filter(([, on]) => on)
          .map(([k]) => k),
        stripe: stripeEnabled(),
      },
    });
  })
);

/** GET /api/events/site/:slug — an organizer's event website (owners can preview it before it's live) */
router.get(
  '/site/:slug',
  optionalAuth,
  ah(async (req, res) => {
    const event = await Event.findOne({ 'site.slug': String(req.params.slug).toLowerCase() });
    if (!event) fail(404, 'Event website not found');
    const isOwner = req.user && (req.user.role === 'admin' || String(event.createdBy) === String(req.user._id));
    const isPublic = PUBLIC_FILTER.status.$in.includes(event.status) && event.moderation === 'approved';
    if (!isOwner && (!event.site?.enabled || (!isPublic && event.status !== 'cancelled'))) fail(404, 'Event website not found');
    res.json({ success: true, data: { ...event.toJSON(), directMethods: await directMethods(event), preview: isOwner && (!event.site?.enabled || !isPublic) } });
  })
);

/** GET /api/events/:id — single event by publicId (drafts visible to their owner / admins) */
router.get(
  '/:id',
  optionalAuth,
  ah(async (req, res) => {
    const event = await Event.findOne({ publicId: req.params.id });
    if (!event) fail(404, 'Event not found');
    const isOwner = req.user && (req.user.role === 'admin' || String(event.createdBy) === String(req.user._id));
    const isPublic = PUBLIC_FILTER.status.$in.includes(event.status) && event.moderation === 'approved';
    if (!isPublic && !isOwner && event.status !== 'cancelled') fail(404, 'Event not found');
    res.json({ success: true, data: { ...event.toJSON(), directMethods: await directMethods(event) } });
  })
);

/** POST /api/events/:id/view — lightweight page-view counter for organizer analytics */
router.post(
  '/:id/view',
  ah(async (req, res) => {
    await Event.updateOne({ publicId: req.params.id }, { $inc: { views: 1 } });
    res.json({ success: true });
  })
);

export default router;