import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { Registration } from '../models/Registration.js';
import { Payment } from '../models/Payment.js';
import { Event } from '../models/Event.js';
import { ah, fail } from '../utils/http.js';
import { releaseOrder } from '../services/orders.js';
import { notify } from '../services/notify.js';
import { round } from '../services/analytics.js';

const router = Router();
router.use(protect);

const EVENT_FIELDS = 'publicId title image startDate endDate displayDate time venue location category status mode onlineUrl organizer currency ticketTypes ticketDesign site.slug site.enabled';

/** GET /api/me/overview — attendee dashboard */
router.get(
  '/overview',
  ah(async (req, res) => {
    const regs = await Registration.find({ user: req.user._id, status: 'confirmed' }).populate('event', EVENT_FIELDS).sort({ createdAt: -1 });
    const now = Date.now();
    // one row per event (a user can hold several orders for the same event)
    const byEvent = new Map();
    for (const r of regs.filter((x) => x.event)) {
      const key = String(r.event._id);
      if (!byEvent.has(key)) byEvent.set(key, r);
      else byEvent.get(key).quantity += r.quantity;
    }
    const valid = [...byEvent.values()];
    const upcoming = valid.filter((r) => !r.event.startDate || new Date(r.event.endDate || r.event.startDate).getTime() >= now - 6 * 3600e3);
    upcoming.sort((a, b) => new Date(a.event.startDate) - new Date(b.event.startDate));
    const past = valid.filter((r) => !upcoming.includes(r));
    const payments = await Payment.find({ user: req.user._id, status: 'paid' });
    const spent = round(payments.reduce((s, p) => s + p.amount, 0));

    // Spend by category for a small chart
    const byCat = {};
    for (const r of valid) byCat[r.event.category] = (byCat[r.event.category] || 0) + r.quantity;

    const saved = await Event.find({ publicId: { $in: req.user.bookmarks } }).select(EVENT_FIELDS + ' price isFree');
    const recommended = await Event.find({
      status: 'published',
      moderation: 'approved',
      startDate: { $gte: new Date() },
      _id: { $nin: valid.map((r) => r.event._id) },
    })
      .sort({ isFeatured: -1, attendeesCount: -1 })
      .limit(4);

    res.json({
      success: true,
      data: {
        stats: {
          upcoming: upcoming.length,
          attended: past.length,
          tickets: valid.reduce((s, r) => s + r.quantity, 0),
          spent,
          saved: saved.length,
        },
        nextEvent: upcoming[0] || null,
        upcoming: upcoming.slice(0, 5),
        categories: Object.entries(byCat).map(([name, value]) => ({ name, value })),
        saved,
        recommended,
      },
    });
  })
);

/** GET /api/me/tickets — all orders with tickets */
router.get(
  '/tickets',
  ah(async (req, res) => {
    const regs = await Registration.find({ user: req.user._id, status: { $in: ['pending', 'verifying', 'confirmed', 'cancelled', 'refunded'] } })
      .populate('event', EVENT_FIELDS)
      .populate('payment', 'method status settlement cardBrand cardLast4 reference amount currency failureReason proof.reference proof.submittedAt')
      .sort({ createdAt: -1 });
    // unpaid orders only matter when they are UPI / bank orders the buyer still has to pay or fix
    const rows = regs.filter((r) => r.event && (r.status !== 'pending' || r.payment?.settlement === 'direct'));
    res.json({ success: true, data: rows });
  })
);

/** POST /api/me/tickets/:id/cancel — cancel a free order, or request a refund on a paid one */
router.post(
  '/tickets/:id/cancel',
  ah(async (req, res) => {
    const reg = await Registration.findOne({ _id: req.params.id, user: req.user._id }).populate('event');
    if (!reg) fail(404, 'Order not found');
    if (reg.status !== 'confirmed') fail(400, `Order is already ${reg.status}.`);
    if (reg.event?.startDate && new Date(reg.event.startDate) < new Date()) fail(400, 'This event has already started.');
    if (reg.total > 0) {
      // Paid tickets: send a refund request to the organizer instead of auto-refunding
      await notify(reg.organizer, {
        type: 'payment',
        title: `Refund requested · ${reg.event.title}`,
        message: `${reg.buyerName} requested a refund for order ${reg.orderNumber}${req.body?.reason ? `: "${req.body.reason}"` : '.'}`,
        link: `/organizer/events/${reg.event.publicId}?tab=orders`,
      });
      return res.json({ success: true, message: 'Refund request sent to the organizer.', data: reg });
    }
    await releaseOrder(reg, 'cancelled');
    await notify(reg.user, { type: 'registration', title: 'Registration cancelled', message: `Your registration for ${reg.event.title} was cancelled.`, link: '/me/tickets', email: false });
    res.json({ success: true, message: 'Registration cancelled.', data: reg });
  })
);

/** GET /api/me/payments */
router.get(
  '/payments',
  ah(async (req, res) => {
    const payments = await Payment.find({ user: req.user._id, status: { $ne: 'pending' } })
      .populate('event', 'publicId title image')
      .populate('registration', 'orderNumber quantity')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: payments });
  })
);

/** GET /api/me/bookmarks  ·  POST /api/me/bookmarks/:eventId (toggle) */
router.get(
  '/bookmarks',
  ah(async (req, res) => {
    const events = await Event.find({ publicId: { $in: req.user.bookmarks } });
    res.json({ success: true, data: events });
  })
);
router.post(
  '/bookmarks/:eventId',
  ah(async (req, res) => {
    const id = req.params.eventId;
    const has = req.user.bookmarks.includes(id);
    req.user.bookmarks = has ? req.user.bookmarks.filter((b) => b !== id) : [...req.user.bookmarks, id];
    await req.user.save();
    res.json({ success: true, data: { bookmarks: req.user.bookmarks, saved: !has } });
  })
);

export default router;