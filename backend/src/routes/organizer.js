import { Router } from 'express';
import mongoose from 'mongoose';
import { protect, requireRole } from '../middleware/auth.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { Payment } from '../models/Payment.js';
import { Payout } from '../models/Payout.js';
import { Announcement } from '../models/Notification.js';
import { getSettings } from '../models/Setting.js';
import { ah, fail, escapeRegex } from '../utils/http.js';
import { eventFieldsFromBody, cleanSlug, RESERVED_SLUGS } from '../services/eventInput.js';
import { notify, notifyAdmins } from '../services/notify.js';
import { releaseOrder, confirmOrder } from '../services/orders.js';
import { refundStripe } from '../services/payments.js';
import { paymentSeries, ticketSeries, sumPayments, splitHalves, round } from '../services/analytics.js';

const router = Router();
router.use(protect, requireRole('organizer'));

/** Admins can open any event workspace; organizers only their own */
async function ownedEvent(req) {
  const event = await Event.findOne({ publicId: req.params.id });
  if (!event) fail(404, 'Event not found');
  if (req.user.role !== 'admin' && String(event.createdBy) !== String(req.user._id)) fail(403, 'You do not manage this event.');
  return event;
}

const scope = (req) => ({ organizer: req.user._id });

/** Make sure an enabled event website has a free, valid slug (mutates fields.site) */
async function settleSite(fields, title, selfId) {
  const site = fields.site;
  if (!site) return;
  if (!site.slug && site.enabled) site.slug = cleanSlug(title);
  if (!site.slug) return;
  if (site.slug.length < 3) fail(400, 'Website address must be at least 3 characters.');
  if (RESERVED_SLUGS.includes(site.slug)) fail(400, `"${site.slug}" is reserved — pick another website address.`);
  const taken = await Event.exists({ 'site.slug': site.slug, ...(selfId ? { _id: { $ne: selfId } } : {}) });
  if (taken) fail(409, `The website address /e/${site.slug} is already taken.`);
}
const rangeOf = (req) => Math.min(Math.max(parseInt(req.query.range, 10) || 30, 7), 365);

/* ───────────────────────── Dashboard ───────────────────────── */

router.get(
  '/overview',
  ah(async (req, res) => {
    const days = rangeOf(req);
    const uid = req.user._id;
    const events = await Event.find({ createdBy: uid });
    const ids = events.map((e) => e._id);
    const now = new Date();

    const [totals, revenue, tickets, recentOrders, checkins] = await Promise.all([
      sumPayments({ organizer: uid }),
      paymentSeries({ organizer: uid }, days),
      ticketSeries({ organizer: uid }, days),
      Registration.find({ organizer: uid, status: 'confirmed' }).sort({ confirmedAt: -1 }).limit(8).populate('event', 'title publicId image'),
      Registration.aggregate([
        { $match: { event: { $in: ids }, status: 'confirmed' } },
        { $unwind: '$tickets' },
        { $group: { _id: null, total: { $sum: 1 }, checked: { $sum: { $cond: ['$tickets.checkedIn', 1, 0] } } } },
      ]),
    ]);

    const series = revenue.map((d, i) => ({ ...d, tickets: tickets[i].tickets }));
    const revTrend = splitHalves(series, 'revenue');
    const tixTrend = splitHalves(series, 'tickets');
    const ticketsSold = events.reduce((s, e) => s + e.attendeesCount, 0);
    const capacity = events.reduce((s, e) => s + e.maxCapacity, 0);
    const views = events.reduce((s, e) => s + (e.views || 0), 0);

    const perEvent = await Payment.aggregate([
      { $match: { organizer: uid, status: 'paid' } },
      { $group: { _id: '$event', revenue: { $sum: '$amount' }, orders: { $sum: 1 } } },
    ]);
    const revMap = Object.fromEntries(perEvent.map((r) => [String(r._id), r]));
    const topEvents = events
      .map((e) => ({
        id: e.publicId,
        title: e.title,
        image: e.image,
        status: e.status,
        startDate: e.startDate,
        sold: e.attendeesCount,
        capacity: e.maxCapacity,
        revenue: round(revMap[String(e._id)]?.revenue),
        views: e.views,
      }))
      .sort((a, b) => b.revenue - a.revenue || b.sold - a.sold)
      .slice(0, 6);

    const byCategory = {};
    for (const e of events) byCategory[e.category] = (byCategory[e.category] || 0) + e.attendeesCount;

    const ticketMix = {};
    for (const e of events) for (const t of e.ticketTypes) ticketMix[t.name] = (ticketMix[t.name] || 0) + t.sold;

    const upcoming = events
      .filter((e) => e.status === 'published' && e.startDate && e.startDate >= new Date(now.getTime() - 6 * 3600e3))
      .sort((a, b) => a.startDate - b.startDate)
      .slice(0, 5);

    res.json({
      success: true,
      data: {
        kpis: {
          grossRevenue: totals.gross,
          netRevenue: totals.net,
          platformFees: totals.fees,
          orders: totals.count,
          ticketsSold,
          capacity,
          sellThrough: capacity ? Math.round((ticketsSold / capacity) * 1000) / 10 : 0,
          events: events.length,
          published: events.filter((e) => e.status === 'published').length,
          drafts: events.filter((e) => e.status === 'draft').length,
          views,
          conversion: views ? Math.round((totals.count / views) * 1000) / 10 : 0,
          checkInRate: checkins[0]?.total ? Math.round((checkins[0].checked / checkins[0].total) * 1000) / 10 : 0,
          revenueChange: revTrend.change,
          ticketsChange: tixTrend.change,
          rangeRevenue: round(revTrend.curr + revTrend.prev),
          rangeTickets: tixTrend.curr + tixTrend.prev,
        },
        series,
        topEvents,
        byCategory: Object.entries(byCategory).map(([name, value]) => ({ name, value })),
        ticketMix: Object.entries(ticketMix).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value })),
        recentOrders,
        upcoming,
      },
    });
  })
);

/* ───────────────────────── Events CRUD ───────────────────────── */

/** GET /api/organizer/site-slug?slug=&event= — is this event website address free? */
router.get(
  '/site-slug',
  ah(async (req, res) => {
    const slug = cleanSlug(req.query.slug);
    let selfId = null;
    if (req.query.event) selfId = (await Event.findOne({ publicId: req.query.event }, '_id'))?._id || null;
    const reserved = RESERVED_SLUGS.includes(slug);
    const taken = slug ? await Event.exists({ 'site.slug': slug, ...(selfId ? { _id: { $ne: selfId } } : {}) }) : false;
    res.json({ success: true, data: { slug, available: Boolean(slug) && slug.length >= 3 && !reserved && !taken, reserved, taken: Boolean(taken) } });
  })
);

router.get(
  '/events',
  ah(async (req, res) => {
    const filter = req.user.role === 'admin' && req.query.all === 'true' ? {} : { createdBy: req.user._id };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.q) filter.title = new RegExp(escapeRegex(req.query.q), 'i');
    const events = await Event.find(filter).sort({ startDate: -1 });
    const rev = await Payment.aggregate([
      { $match: { event: { $in: events.map((e) => e._id) }, status: 'paid' } },
      { $group: { _id: '$event', revenue: { $sum: '$amount' } } },
    ]);
    const map = Object.fromEntries(rev.map((r) => [String(r._id), round(r.revenue)]));
    res.json({ success: true, data: events.map((e) => ({ ...e.toJSON(), revenue: map[String(e._id)] || 0 })) });
  })
);

router.post(
  '/events',
  ah(async (req, res) => {
    const fields = eventFieldsFromBody(req.body);
    if (!fields.title) fail(400, 'Title is required');
    const wantsPublish = req.body.status !== 'draft';
    // drafts can be saved step by step; a date is only needed to publish
    if (wantsPublish && !fields.startDate) fail(400, 'Start date is required');
    await settleSite(fields, fields.title);
    const settings = await getSettings();
    const needsReview = settings.requireEventApproval && req.user.role !== 'admin';

    const event = await Event.create({
      ...fields,
      currency: fields.currency || settings.currency,
      status: wantsPublish ? 'published' : 'draft',
      moderation: needsReview ? 'pending' : 'approved',
      createdBy: req.user._id,
      organizer: {
        name: req.body.organizerName || req.user.company || req.user.name,
        avatar: req.user.avatar,
        role: req.user.company ? 'Organizer' : 'Event Host',
      },
    });

    if (needsReview && wantsPublish) {
      await notifyAdmins({ type: 'moderation', title: 'Event awaiting approval', message: `${event.title} by ${event.organizer.name}`, link: '/admin/events?moderation=pending' });
    }
    res.status(201).json({ success: true, data: event.toJSON(), message: needsReview && wantsPublish ? 'Submitted for review.' : 'Event saved.' });
  })
);

router.get(
  '/events/:id',
  ah(async (req, res) => {
    const event = await ownedEvent(req);
    res.json({ success: true, data: event.toJSON() });
  })
);

router.put(
  '/events/:id',
  ah(async (req, res) => {
    const event = await ownedEvent(req);
    const before = { startDate: event.startDate?.getTime(), venue: event.venue, time: event.time };
    const fields = eventFieldsFromBody(req.body, event);
    await settleSite(fields, fields.title || event.title, event._id);
    Object.assign(event, fields);
    if (req.body.organizerName) event.organizer.name = req.body.organizerName;
    await event.save();

    const changed =
      before.startDate !== event.startDate?.getTime() || before.venue !== event.venue || before.time !== event.time;
    let notified = 0;
    if (changed && req.body.notifyAttendees !== false) {
      const attendees = await Registration.distinct('user', { event: event._id, status: 'confirmed' });
      notified = await notify(attendees, {
        type: 'event_update',
        title: `Schedule update · ${event.title}`,
        message: `The event details changed. It's now on ${event.displayDate}, ${event.time} at ${event.venue}.`,
        link: `/events/${event.publicId}`,
      });
    }
    res.json({ success: true, data: event.toJSON(), message: notified ? `Saved · ${notified} attendees notified of the change.` : 'Saved.' });
  })
);

/** POST /events/:id/status  { status: 'published' | 'draft' | 'cancelled' | 'completed', reason? } */
router.post(
  '/events/:id/status',
  ah(async (req, res) => {
    const event = await ownedEvent(req);
    const { status, reason } = req.body || {};
    if (!['published', 'draft', 'cancelled', 'completed'].includes(status)) fail(400, 'Invalid status');
    if (status === 'published') {
      const missing = [];
      if (!event.startDate) missing.push('a start date');
      if (event.mode !== 'online' && !event.venue) missing.push('a venue');
      if (!(event.ticketTypes || []).some((t) => t.active !== false)) missing.push('at least one ticket type');
      if (missing.length) fail(400, `Add ${missing.join(', ')} before publishing.`);
    }
    event.status = status;
    const settings = await getSettings();
    if (status === 'published' && settings.requireEventApproval && req.user.role !== 'admin' && event.moderation !== 'approved') {
      event.moderation = 'pending';
      await notifyAdmins({ type: 'moderation', title: 'Event awaiting approval', message: event.title, link: '/admin/events?moderation=pending' });
    }
    await event.save();

    let notified = 0;
    if (status === 'cancelled') {
      const attendees = await Registration.distinct('user', { event: event._id, status: 'confirmed' });
      notified = await notify(attendees, {
        type: 'event_update',
        title: `Cancelled · ${event.title}`,
        message: `Unfortunately this event has been cancelled.${reason ? ` Reason: ${reason}` : ''} Paid orders will be refunded by the organizer.`,
        link: '/me/tickets',
      });
    }
    res.json({ success: true, data: event.toJSON(), message: notified ? `${notified} attendees notified.` : `Event ${status}.` });
  })
);

router.post(
  '/events/:id/duplicate',
  ah(async (req, res) => {
    const event = await ownedEvent(req);
    const copy = event.toObject();
    delete copy._id;
    delete copy.publicId;
    delete copy.createdAt;
    delete copy.updatedAt;
    copy.title = `${event.title} (copy)`;
    copy.status = 'draft';
    copy.views = 0;
    copy.isFeatured = false;
    copy.ticketTypes = copy.ticketTypes.map(({ _id, ...t }) => ({ ...t, sold: 0 }));
    copy.createdBy = req.user._id;
    const created = await Event.create(copy);
    res.status(201).json({ success: true, data: created.toJSON() });
  })
);

router.delete(
  '/events/:id',
  ah(async (req, res) => {
    const event = await ownedEvent(req);
    const sales = await Registration.countDocuments({ event: event._id, status: 'confirmed' });
    if (sales > 0 && req.user.role !== 'admin') fail(400, 'This event has registrations — cancel it instead of deleting.');
    await event.deleteOne();
    res.json({ success: true, message: 'Event deleted.' });
  })
);

/* ───────────────────────── Event workspace ───────────────────────── */

router.get(
  '/events/:id/analytics',
  ah(async (req, res) => {
    const event = await ownedEvent(req);
    const days = rangeOf(req);
    const [totals, revenue, tickets, checkins, methods] = await Promise.all([
      sumPayments({ event: event._id }),
      paymentSeries({ event: event._id }, days),
      ticketSeries({ event: event._id }, days),
      Registration.aggregate([
        { $match: { event: event._id, status: 'confirmed' } },
        { $unwind: '$tickets' },
        { $group: { _id: '$tickets.ticketTypeName', total: { $sum: 1 }, checked: { $sum: { $cond: ['$tickets.checkedIn', 1, 0] } } } },
      ]),
      Payment.aggregate([{ $match: { event: event._id, status: 'paid' } }, { $group: { _id: '$method', value: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    ]);
    const totalTickets = checkins.reduce((s, c) => s + c.total, 0);
    const checked = checkins.reduce((s, c) => s + c.checked, 0);
    const refunded = await Registration.countDocuments({ event: event._id, status: 'refunded' });
    res.json({
      success: true,
      data: {
        kpis: {
          gross: totals.gross,
          net: totals.net,
          fees: totals.fees,
          orders: totals.count,
          sold: event.attendeesCount,
          capacity: event.maxCapacity,
          views: event.views,
          checkedIn: checked,
          checkInRate: totalTickets ? Math.round((checked / totalTickets) * 1000) / 10 : 0,
          conversion: event.views ? Math.round((totals.count / event.views) * 1000) / 10 : 0,
          refunded,
        },
        series: revenue.map((d, i) => ({ ...d, tickets: tickets[i].tickets })),
        ticketTypes: event.ticketTypes.map((t) => ({ id: t._id, name: t.name, price: t.price, sold: t.sold, quantity: t.quantity, revenue: round(t.sold * t.price) })),
        checkins: checkins.map((c) => ({ name: c._id, total: c.total, checked: c.checked })),
        paymentMethods: methods.map((m) => ({ name: m._id, value: round(m.value), count: m.count })),
      },
    });
  })
);

/** GET /events/:id/attendees — flattened ticket holders. Query: q, status=checked|pending */
router.get(
  '/events/:id/attendees',
  ah(async (req, res) => {
    const event = await ownedEvent(req);
    const regs = await Registration.find({ event: event._id, status: 'confirmed' }).sort({ confirmedAt: -1 });
    let rows = regs.flatMap((r) =>
      r.tickets.map((t) => ({
        id: t._id,
        code: t.code,
        name: t.holderName,
        email: t.holderEmail,
        ticketType: t.ticketTypeName,
        price: t.price,
        checkedIn: t.checkedIn,
        checkedInAt: t.checkedInAt,
        orderNumber: r.orderNumber,
        orderId: r._id,
        bookedAt: r.confirmedAt,
      }))
    );
    if (req.query.q) {
      const q = req.query.q.toLowerCase();
      rows = rows.filter((r) => [r.name, r.email, r.code, r.orderNumber].some((v) => v?.toLowerCase().includes(q)));
    }
    if (req.query.status === 'checked') rows = rows.filter((r) => r.checkedIn);
    if (req.query.status === 'pending') rows = rows.filter((r) => !r.checkedIn);

    if (req.query.format === 'csv') {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['Name', 'Email', 'Ticket', 'Price', 'Code', 'Order', 'Booked', 'Checked in', 'Checked in at'];
      const csv = [header.join(',')]
        .concat(rows.map((r) => [r.name, r.email, r.ticketType, r.price, r.code, r.orderNumber, r.bookedAt?.toISOString(), r.checkedIn ? 'Yes' : 'No', r.checkedInAt?.toISOString() || ''].map(esc).join(',')))
        .join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${event.publicId}-attendees.csv"`);
      return res.send(csv);
    }
    res.json({ success: true, data: rows });
  })
);

/** POST /events/:id/checkin  { code } or { ticketId, undo? } */
router.post(
  '/events/:id/checkin',
  ah(async (req, res) => {
    const event = await ownedEvent(req);
    const { code, ticketId, undo } = req.body || {};
    const match = code ? { 'tickets.code': String(code).trim().toUpperCase() } : { 'tickets._id': new mongoose.Types.ObjectId(ticketId) };
    const reg = await Registration.findOne({ event: event._id, ...match });
    if (!reg) fail(404, 'No ticket with that code for this event.');
    if (reg.status !== 'confirmed') fail(400, `This order is ${reg.status}.`);
    const ticket = reg.tickets.find((t) => (code ? t.code === String(code).trim().toUpperCase() : String(t._id) === String(ticketId)));
    if (!undo && ticket.checkedIn) {
      return res.status(409).json({ success: false, message: `Already checked in at ${ticket.checkedInAt.toLocaleTimeString()}.`, data: ticket });
    }
    ticket.checkedIn = !undo;
    ticket.checkedInAt = undo ? undefined : new Date();
    await reg.save();
    res.json({ success: true, message: undo ? 'Check-in undone.' : `${ticket.holderName} checked in · ${ticket.ticketTypeName}`, data: ticket });
  })
);

/** GET /events/:id/orders */
router.get(
  '/events/:id/orders',
  ah(async (req, res) => {
    const event = await ownedEvent(req);
    const orders = await Registration.find({ event: event._id, status: { $ne: 'pending' } })
      .populate('payment', 'reference method status cardBrand cardLast4 amount platformFee organizerNet paidAt refundedAt')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: orders });
  })
);

/** POST /orders/:orderId/refund */
router.post(
  '/orders/:orderId/refund',
  ah(async (req, res) => {
    const reg = await Registration.findById(req.params.orderId).populate('event');
    if (!reg) fail(404, 'Order not found');
    if (req.user.role !== 'admin' && String(reg.organizer) !== String(req.user._id)) fail(403, 'Not your order.');
    if (reg.status !== 'confirmed') fail(400, `Order is ${reg.status}.`);
    const payment = reg.payment ? await Payment.findById(reg.payment) : null;
    if (payment?.provider === 'stripe') await refundStripe(payment.providerRef);
    if (payment) {
      payment.status = payment.amount > 0 ? 'refunded' : payment.status;
      payment.refundedAt = new Date();
      payment.refundReason = req.body?.reason || '';
      await payment.save();
    }
    await releaseOrder(reg, reg.total > 0 ? 'refunded' : 'cancelled');
    await notify(reg.user, {
      type: 'payment',
      title: reg.total > 0 ? `Refund issued · ${reg.event.title}` : `Registration cancelled · ${reg.event.title}`,
      message: reg.total > 0 ? `${reg.currency} ${reg.total.toFixed(2)} for order ${reg.orderNumber} is on its way back to you.` : `Order ${reg.orderNumber} was cancelled by the organizer.`,
      link: '/me/payments',
    });
    res.json({ success: true, message: reg.total > 0 ? 'Refund issued.' : 'Order cancelled.', data: reg });
  })
);

/** POST /events/:id/announce  { title, message, audience: 'all' | ticketTypeName } */
router.post(
  '/events/:id/announce',
  ah(async (req, res) => {
    const event = await ownedEvent(req);
    const { title, message, ticketType, email = true } = req.body || {};
    if (!title?.trim() || !message?.trim()) fail(400, 'Title and message are required.');
    const filter = { event: event._id, status: 'confirmed' };
    if (ticketType && ticketType !== 'all') filter['items.name'] = ticketType;
    const users = await Registration.distinct('user', filter);
    const count = await notify(users, { type: 'broadcast', title: `${event.title}: ${title.trim()}`, message: message.trim(), link: `/events/${event.publicId}`, sentBy: req.user._id, email });
    await Announcement.create({ title, message, audience: ticketType && ticketType !== 'all' ? `event:${ticketType}` : 'event', event: event._id, channels: email ? ['in_app', 'email'] : ['in_app'], recipients: count, sentBy: req.user._id, sentByRole: req.user.role });
    res.json({ success: true, message: `Sent to ${count} attendee${count === 1 ? '' : 's'}.`, data: { recipients: count } });
  })
);

router.get(
  '/events/:id/announcements',
  ah(async (req, res) => {
    const event = await ownedEvent(req);
    const items = await Announcement.find({ event: event._id }).sort({ createdAt: -1 });
    res.json({ success: true, data: items });
  })
);

/* ───────────────────────── Payments & payouts ───────────────────────── */

router.get(
  '/payments',
  ah(async (req, res) => {
    const payments = await Payment.find({ ...scope(req), status: { $ne: 'pending' } })
      .select('-proof.screenshot')
      .populate('event', 'title publicId')
      .populate('user', 'name email')
      .populate('registration', 'orderNumber quantity')
      .sort({ createdAt: -1 })
      .limit(500);
    res.json({ success: true, data: payments });
  })
);

async function balanceFor(userId) {
  // UPI / bank-transfer money already sits with the organizer: it isn't paid out, and its platform fee is owed back
  const earned = await sumPayments({ organizer: userId, settlement: { $ne: 'direct' } });
  const direct = await sumPayments({ organizer: userId, settlement: 'direct' });
  const [paidOut] = await Payout.aggregate([
    { $match: { organizer: userId, status: { $in: ['requested', 'approved', 'paid'] } } },
    { $group: { _id: '$status', total: { $sum: '$amount' } } },
  ]).then((rows) => [Object.fromEntries(rows.map((r) => [r._id, r.total]))]);
  const reserved = (paidOut.requested || 0) + (paidOut.approved || 0) + (paidOut.paid || 0);
  return { earned: earned.net, gross: earned.gross, fees: earned.fees, paidOut: round(paidOut.paid || 0), pending: round((paidOut.requested || 0) + (paidOut.approved || 0)), directCollected: direct.gross, directFeesOwed: direct.fees, available: round(earned.net - reserved - direct.fees) };
}

router.get(
  '/payouts',
  ah(async (req, res) => {
    const [balance, payouts, settings] = await Promise.all([balanceFor(req.user._id), Payout.find({ organizer: req.user._id }).sort({ createdAt: -1 }), getSettings()]);
    res.json({ success: true, data: { balance, payouts, minimum: settings.payoutMinimum, currency: settings.currency } });
  })
);

router.post(
  '/payouts',
  ah(async (req, res) => {
    const settings = await getSettings();
    const balance = await balanceFor(req.user._id);
    const amount = round(Number(req.body?.amount) || balance.available);
    if (amount < settings.payoutMinimum) fail(400, `Minimum payout is ${settings.currency} ${settings.payoutMinimum}.`);
    if (amount > balance.available) fail(400, 'Amount exceeds your available balance.');
    const payout = await Payout.create({ organizer: req.user._id, amount, currency: settings.currency, method: req.body?.method || 'bank_transfer', accountDetails: req.body?.accountDetails || '', note: req.body?.note || '' });
    await notifyAdmins({ type: 'payout', title: 'Payout requested', message: `${req.user.name} requested ${settings.currency} ${amount.toFixed(2)}.`, link: '/admin/payouts' });
    res.status(201).json({ success: true, message: 'Payout requested.', data: payout });
  })
);

/* ───────────────────────── Direct payments (UPI / bank) ───────────────────────── */

const RECEIVING_FIELDS = { upiId: 80, upiName: 80, bankName: 80, accountName: 80, accountNumber: 40, iban: 40, ifsc: 20, instructions: 500 };

/** GET /receiving — where this organizer receives UPI / bank payments */
router.get(
  '/receiving',
  ah(async (req, res) => {
    res.json({ success: true, data: req.user.receiving || {} });
  })
);

/** PUT /receiving */
router.put(
  '/receiving',
  ah(async (req, res) => {
    const b = req.body || {};
    const r = req.user.receiving || {};
    for (const [k, max] of Object.entries(RECEIVING_FIELDS)) if (b[k] !== undefined) r[k] = String(b[k] || '').trim().slice(0, max);
    if (r.upiId && !/^[\w.-]{2,}@[a-zA-Z][\w.-]{1,}$/.test(r.upiId)) fail(400, 'That UPI ID doesn\'t look right — it should be like name@okhdfcbank.');
    if (r.iban) r.iban = r.iban.replace(/\s+/g, '').toUpperCase();
    if (r.ifsc) r.ifsc = r.ifsc.toUpperCase();
    if (b.qrImage !== undefined) {
      const q = String(b.qrImage || '');
      if (q && (!/^data:image\/(png|jpe?g|webp);base64,/.test(q) || q.length > 400_000)) fail(400, 'QR image must be a PNG, JPG or WEBP under 300 KB.');
      r.qrImage = q;
    }
    req.user.receiving = r;
    await req.user.save();
    res.json({ success: true, message: 'Payment accounts saved.', data: req.user.receiving });
  })
);

/** GET /payment-reviews?status=submitted|paid|failed — UPI / bank payments waiting for (or after) confirmation */
router.get(
  '/payment-reviews',
  ah(async (req, res) => {
    const status = ['submitted', 'paid', 'failed'].includes(req.query.status) ? req.query.status : 'submitted';
    const filter = { settlement: 'direct', status };
    if (req.user.role !== 'admin') filter.organizer = req.user._id;
    const rows = await Payment.find(filter)
      .populate('event', 'publicId title image')
      .populate('registration', 'orderNumber buyerName buyerEmail buyerPhone quantity items status')
      .sort({ 'proof.submittedAt': -1, createdAt: -1 })
      .limit(200);
    const count = await Payment.countDocuments({ ...filter, status: 'submitted' });
    res.json({ success: true, data: { items: rows, pending: count } });
  })
);

async function reviewable(req) {
  const payment = await Payment.findById(req.params.paymentId);
  if (!payment || payment.settlement !== 'direct') fail(404, 'Payment not found');
  if (req.user.role !== 'admin' && String(payment.organizer) !== String(req.user._id)) fail(403, 'Not your payment.');
  if (payment.status !== 'submitted') fail(400, `Payment is ${payment.status}.`);
  return payment;
}

/** POST /payments/:paymentId/approve — money received: issue the tickets */
router.post(
  '/payments/:paymentId/approve',
  ah(async (req, res) => {
    const payment = await reviewable(req);
    payment.review = { by: req.user._id, at: new Date(), note: String(req.body?.note || '').slice(0, 300) };
    await payment.save();
    const reg = await confirmOrder(payment.registration, { providerRef: payment.proof?.reference, cardBrand: payment.method === 'upi' ? 'UPI' : 'Bank transfer' });
    res.json({ success: true, message: `Payment confirmed · ${reg.quantity} ticket(s) issued.`, data: { registration: reg, payment: await Payment.findById(payment._id) } });
  })
);

/** POST /payments/:paymentId/reject { reason } — money not found: the buyer can resubmit a correct reference */
router.post(
  '/payments/:paymentId/reject',
  ah(async (req, res) => {
    const payment = await reviewable(req);
    const reason = String(req.body?.reason || '').trim().slice(0, 300) || 'We could not find this payment.';
    payment.status = 'failed';
    payment.failureReason = reason;
    payment.review = { by: req.user._id, at: new Date(), note: reason };
    await payment.save();
    const reg = await Registration.findById(payment.registration).populate('event', 'title publicId');
    if (reg && reg.status === 'verifying') {
      reg.status = 'pending';
      await reg.save();
    }
    await notify(payment.user, {
      type: 'payment',
      title: `Payment not confirmed · ${reg?.event?.title || 'your order'}`,
      message: `The organizer couldn't confirm your ${payment.method === 'upi' ? 'UPI' : 'bank'} payment for order ${reg?.orderNumber}: ${reason} You can submit the correct transaction ID from My tickets.`,
      link: '/me/tickets',
    });
    res.json({ success: true, message: 'Payment rejected · the buyer was notified.', data: payment });
  })
);

export default router;