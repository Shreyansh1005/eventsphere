import { Router } from 'express';
import { protect, requireAdmin } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { Payment } from '../models/Payment.js';
import { Payout } from '../models/Payout.js';
import { Announcement } from '../models/Notification.js';
import { getSettings } from '../models/Setting.js';
import { ah, fail, escapeRegex, paginate, daysAgo } from '../utils/http.js';
import { notify } from '../services/notify.js';
import { paymentSeries, ticketSeries, sumPayments, splitHalves, emptySeries, round } from '../services/analytics.js';

const router = Router();
router.use(protect, requireAdmin);

/* ───────────────────────── Platform overview ───────────────────────── */

router.get(
  '/overview',
  ah(async (req, res) => {
    const days = Math.min(Math.max(parseInt(req.query.range, 10) || 30, 7), 365);
    const since = daysAgo(days - 1);

    const [totals, revenue, tickets, roleRows, statusRows, catRows, signupRows, topOrgRows, recentPayments, pendingPayouts, pendingEvents, methodRows] =
      await Promise.all([
        sumPayments({}),
        paymentSeries({}, days),
        ticketSeries({}, days),
        User.aggregate([{ $group: { _id: '$role', value: { $sum: 1 } } }]),
        Event.aggregate([{ $group: { _id: '$status', value: { $sum: 1 } } }]),
        Event.aggregate([{ $group: { _id: '$category', events: { $sum: 1 }, tickets: { $sum: '$attendeesCount' } } }]),
        User.aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, value: { $sum: 1 } } },
        ]),
        Payment.aggregate([
          { $match: { status: 'paid' } },
          { $group: { _id: '$organizer', revenue: { $sum: '$amount' }, fees: { $sum: '$platformFee' }, orders: { $sum: 1 } } },
          { $sort: { revenue: -1 } },
          { $limit: 6 },
          { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'org' } },
        ]),
        Payment.find({ status: { $in: ['paid', 'refunded'] } }).sort({ paidAt: -1 }).limit(8).populate('user', 'name email avatar').populate('event', 'title publicId'),
        Payout.countDocuments({ status: 'requested' }),
        Event.countDocuments({ moderation: 'pending' }),
        Payment.aggregate([{ $match: { status: 'paid', amount: { $gt: 0 } } }, { $group: { _id: '$method', value: { $sum: '$amount' } } }]),
      ]);

    const signupMap = Object.fromEntries(signupRows.map((r) => [r._id, r.value]));
    const series = revenue.map((d, i) => ({ ...d, tickets: tickets[i].tickets, signups: signupMap[d.date] || 0 }));
    const roles = Object.fromEntries(roleRows.map((r) => [r._id === 'user' ? 'organizer' : r._id, r.value]));
    const statuses = Object.fromEntries(statusRows.map((r) => [r._id, r.value]));
    const totalUsers = roleRows.reduce((s, r) => s + r.value, 0);
    const upcoming = await Event.countDocuments({ status: 'published', startDate: { $gte: new Date() } });
    const ticketsSold = await Registration.aggregate([{ $match: { status: 'confirmed' } }, { $group: { _id: null, t: { $sum: '$quantity' } } }]);

    res.json({
      success: true,
      data: {
        kpis: {
          gmv: totals.gross,
          platformRevenue: totals.fees,
          organizerEarnings: totals.net,
          orders: totals.count,
          users: totalUsers,
          attendees: roles.attendee || 0,
          organizers: roles.organizer || 0,
          admins: roles.admin || 0,
          events: Object.values(statuses).reduce((s, v) => s + v, 0),
          liveEvents: statuses.published || 0,
          upcoming,
          ticketsSold: ticketsSold[0]?.t || 0,
          pendingPayouts,
          pendingEvents,
          gmvChange: splitHalves(series, 'revenue').change,
          feesChange: splitHalves(series, 'fees').change,
          signupsChange: splitHalves(series, 'signups').change,
          ticketsChange: splitHalves(series, 'tickets').change,
        },
        series,
        usersByRole: ['attendee', 'organizer', 'admin'].map((r) => ({ name: r, value: roles[r] || 0 })),
        eventsByStatus: Object.entries(statuses).map(([name, value]) => ({ name, value })),
        categories: catRows.map((c) => ({ name: c._id, events: c.events, tickets: c.tickets })),
        paymentMethods: methodRows.map((m) => ({ name: m._id, value: round(m.value) })),
        topOrganizers: topOrgRows.map((r) => ({ id: r._id, name: r.org[0]?.company || r.org[0]?.name || 'Unknown', email: r.org[0]?.email, avatar: r.org[0]?.avatar, revenue: round(r.revenue), fees: round(r.fees), orders: r.orders })),
        recentPayments,
      },
    });
  })
);

/* ───────────────────────── Events moderation ───────────────────────── */

router.get(
  '/events',
  ah(async (req, res) => {
    const filter = {};
    for (const k of ['status', 'moderation', 'category']) if (req.query[k]) filter[k] = req.query[k];
    if (req.query.featured === 'true') filter.isFeatured = true;
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(req.query.q), 'i');
      filter.$or = [{ title: rx }, { 'organizer.name': rx }, { location: rx }];
    }
    const { limit, skip, page } = paginate(req, 50);
    const [items, total] = await Promise.all([
      Event.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('createdBy', 'name email company'),
      Event.countDocuments(filter),
    ]);
    const rev = await Payment.aggregate([
      { $match: { event: { $in: items.map((e) => e._id) }, status: 'paid' } },
      { $group: { _id: '$event', revenue: { $sum: '$amount' } } },
    ]);
    const map = Object.fromEntries(rev.map((r) => [String(r._id), round(r.revenue)]));
    res.json({ success: true, data: { items: items.map((e) => ({ ...e.toJSON(), revenue: map[String(e._id)] || 0, owner: e.createdBy })), total, page, limit } });
  })
);

/** PATCH /events/:id  { isFeatured?, moderation?, moderationNote?, status? } */
router.patch(
  '/events/:id',
  ah(async (req, res) => {
    const event = await Event.findOne({ publicId: req.params.id });
    if (!event) fail(404, 'Event not found');
    const { isFeatured, moderation, moderationNote, status } = req.body || {};
    if (isFeatured !== undefined) event.isFeatured = !!isFeatured;
    if (status && ['published', 'draft', 'cancelled', 'completed'].includes(status)) event.status = status;
    if (moderation && ['approved', 'pending', 'rejected'].includes(moderation)) {
      event.moderation = moderation;
      event.moderationNote = moderationNote || '';
      if (event.createdBy) {
        await notify(event.createdBy, {
          type: 'moderation',
          title: moderation === 'approved' ? `Approved · ${event.title}` : moderation === 'rejected' ? `Not approved · ${event.title}` : `Under review · ${event.title}`,
          message: moderation === 'approved' ? 'Your event is live on EventSphere.' : moderationNote || 'An admin changed the review status of your event.',
          link: `/organizer/events/${event.publicId}`,
        });
      }
    }
    await event.save();
    res.json({ success: true, data: event.toJSON() });
  })
);

router.delete(
  '/events/:id',
  ah(async (req, res) => {
    const event = await Event.findOne({ publicId: req.params.id });
    if (!event) fail(404, 'Event not found');
    await event.deleteOne();
    res.json({ success: true, message: 'Event deleted.' });
  })
);

/* ───────────────────────── Users ───────────────────────── */

router.get(
  '/users',
  ah(async (req, res) => {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(req.query.q), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { company: rx }];
    }
    const { limit, skip, page } = paginate(req, 50);
    const [items, total] = await Promise.all([User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit), User.countDocuments(filter)]);
    const ids = items.map((u) => u._id);
    const [hosted, spent, booked] = await Promise.all([
      Event.aggregate([{ $match: { createdBy: { $in: ids } } }, { $group: { _id: '$createdBy', n: { $sum: 1 } } }]),
      Payment.aggregate([{ $match: { user: { $in: ids }, status: 'paid' } }, { $group: { _id: '$user', n: { $sum: '$amount' } } }]),
      Registration.aggregate([{ $match: { user: { $in: ids }, status: 'confirmed' } }, { $group: { _id: '$user', n: { $sum: '$quantity' } } }]),
    ]);
    const m = (rows) => Object.fromEntries(rows.map((r) => [String(r._id), r.n]));
    const [h, s, b] = [m(hosted), m(spent), m(booked)];
    res.json({
      success: true,
      data: {
        items: items.map((u) => ({ ...u.publicProfile(), lastLoginAt: u.lastLoginAt, eventsHosted: h[u.id] || 0, spent: round(s[u.id]), tickets: b[u.id] || 0 })),
        total,
        page,
        limit,
      },
    });
  })
);

router.patch(
  '/users/:id',
  ah(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) fail(404, 'User not found');
    const { role, status } = req.body || {};
    if (String(user._id) === String(req.user._id) && (role || status)) fail(400, 'You cannot change your own role or status.');
    if (role && ['attendee', 'organizer', 'admin'].includes(role)) user.role = role;
    if (status && ['active', 'suspended'].includes(status)) user.status = status;
    await user.save();
    if (role) await notify(user._id, { type: 'system', title: 'Your access changed', message: `Your account role is now "${role}".`, link: '/app', email: false });
    res.json({ success: true, data: user.publicProfile() });
  })
);

router.delete(
  '/users/:id',
  ah(async (req, res) => {
    if (String(req.params.id) === String(req.user._id)) fail(400, 'You cannot delete your own account.');
    await User.deleteOne({ _id: req.params.id });
    res.json({ success: true, message: 'User deleted.' });
  })
);

/* ───────────────────────── Payments & payouts ───────────────────────── */

router.get(
  '/payments',
  ah(async (req, res) => {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.method) filter.method = req.query.method;
    const { limit, skip, page } = paginate(req, 50);
    const [items, total, totals] = await Promise.all([
      Payment.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user', 'name email')
        .populate('organizer', 'name company')
        .populate('event', 'title publicId')
        .populate('registration', 'orderNumber quantity status'),
      Payment.countDocuments(filter),
      sumPayments({}),
    ]);
    const refunded = await Payment.aggregate([{ $match: { status: 'refunded' } }, { $group: { _id: null, t: { $sum: '$amount' }, n: { $sum: 1 } } }]);
    res.json({ success: true, data: { items, total, page, limit, totals: { ...totals, refunded: round(refunded[0]?.t), refunds: refunded[0]?.n || 0 } } });
  })
);

router.get(
  '/payouts',
  ah(async (req, res) => {
    const filter = req.query.status ? { status: req.query.status } : {};
    const items = await Payout.find(filter).sort({ createdAt: -1 }).populate('organizer', 'name email company avatar');
    res.json({ success: true, data: items });
  })
);

router.patch(
  '/payouts/:id',
  ah(async (req, res) => {
    const payout = await Payout.findById(req.params.id);
    if (!payout) fail(404, 'Payout not found');
    const { status, note } = req.body || {};
    if (!['approved', 'paid', 'rejected'].includes(status)) fail(400, 'Invalid status');
    payout.status = status;
    if (note) payout.note = note;
    payout.processedBy = req.user._id;
    payout.processedAt = new Date();
    await payout.save();
    await notify(payout.organizer, {
      type: 'payout',
      title: `Payout ${status}`,
      message: `${payout.currency} ${payout.amount.toFixed(2)} payout is now ${status}.${note ? ` Note: ${note}` : ''}`,
      link: '/organizer/payouts',
    });
    res.json({ success: true, data: payout });
  })
);

/* ───────────────────────── Notifications / broadcast ───────────────────────── */

/** POST /broadcast  { audience: 'all' | 'attendees' | 'organizers', title, message, email? } */
router.post(
  '/broadcast',
  ah(async (req, res) => {
    const { audience = 'all', title, message, email = false, link = '' } = req.body || {};
    if (!title?.trim() || !message?.trim()) fail(400, 'Title and message are required.');
    const filter = { status: 'active' };
    if (audience === 'attendees') filter.role = 'attendee';
    if (audience === 'organizers') filter.role = { $in: ['organizer', 'user'] };
    const users = await User.find(filter).select('_id');
    const count = await notify(users.map((u) => u._id), { type: 'broadcast', title: title.trim(), message: message.trim(), link, sentBy: req.user._id, email });
    const record = await Announcement.create({ title, message, audience, channels: email ? ['in_app', 'email'] : ['in_app'], recipients: count, sentBy: req.user._id, sentByRole: 'admin' });
    res.json({ success: true, message: `Broadcast sent to ${count} users.`, data: record });
  })
);

router.get(
  '/broadcasts',
  ah(async (_req, res) => {
    const items = await Announcement.find({}).sort({ createdAt: -1 }).limit(100).populate('sentBy', 'name').populate('event', 'title publicId');
    res.json({ success: true, data: items });
  })
);

/* ───────────────────────── Settings ───────────────────────── */

router.get(
  '/settings',
  ah(async (_req, res) => {
    res.json({ success: true, data: await getSettings() });
  })
);

router.put(
  '/settings',
  ah(async (req, res) => {
    const s = await getSettings();
    const fields = ['platformName', 'currency', 'platformFeePercent', 'platformFeeFixed', 'passFeesToBuyer', 'requireEventApproval', 'allowOrganizerSignup', 'payoutMinimum', 'supportEmail'];
    for (const f of fields) if (req.body[f] !== undefined) s[f] = req.body[f];
    if (req.body.paymentMethods) {
      for (const [k, v] of Object.entries(req.body.paymentMethods)) if (k in s.paymentMethods.toObject()) s.paymentMethods[k] = !!v;
    }
    await s.save();
    res.json({ success: true, message: 'Settings saved.', data: s });
  })
);

export { emptySeries };
export default router;
