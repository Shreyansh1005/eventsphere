import { Router } from 'express';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { Payment, DIRECT_METHODS } from '../models/Payment.js';
import { User } from '../models/User.js';
import { getSettings } from '../models/Setting.js';
import { protect } from '../middleware/auth.js';
import { ah, fail, randomCode } from '../utils/http.js';
import { confirmOrder } from '../services/orders.js';
import { computeFees, eventMethods, simulateCharge, stripeEnabled, createStripeCheckout, verifyStripeSession, paymentInstructions } from '../services/payments.js';
import { notify } from '../services/notify.js';
import { round } from '../services/analytics.js';

const router = Router();
router.use(protect);

/**
 * POST /api/checkout
 * Body: { eventId, items: [{ ticketTypeId, qty }], method, buyerName?, buyerEmail? }
 * Creates a pending order + payment. Free orders are confirmed immediately.
 * Returns { registration, payment, next: 'done' | 'pay' | 'redirect' | 'direct', redirectUrl?, instructions? }
 * All tickets in one order must share a currency (tiers can be priced in different currencies).
 */
router.post(
  '/',
  ah(async (req, res) => {
    const { eventId, items = [], method = 'card' } = req.body || {};
    const event = await Event.findOne({ publicId: eventId });
    if (!event) fail(404, 'Event not found');
    if (event.status !== 'published' || event.moderation !== 'approved') fail(400, 'Tickets for this event are not on sale.');
    if (event.startDate && event.endDate && new Date(event.endDate) < new Date()) fail(400, 'This event has already ended.');

    const settings = await getSettings();
    const lines = [];
    for (const it of items) {
      const qty = parseInt(it.qty, 10) || 0;
      if (qty <= 0) continue;
      const tt = event.ticketTypes.id(it.ticketTypeId);
      if (!tt || tt.active === false) fail(400, 'Selected ticket type is no longer available.');
      if (qty > tt.maxPerOrder) fail(400, `Max ${tt.maxPerOrder} "${tt.name}" tickets per order.`);
      if (tt.sold + qty > tt.quantity) fail(409, `Only ${Math.max(0, tt.quantity - tt.sold)} "${tt.name}" tickets left.`);
      lines.push({ ticketTypeId: tt._id, name: tt.name, price: tt.price, currency: tt.currency || event.currency || settings.currency, qty });
    }
    if (!lines.length) fail(400, 'Select at least one ticket.');
    const currency = lines[0].currency;
    if (lines.some((l) => l.currency !== currency)) fail(400, 'Tickets priced in different currencies have to be bought in separate orders.');

    const subtotal = round(lines.reduce((s, l) => s + l.price * l.qty, 0));
    const { platformFee, buyerFee } = computeFees(subtotal, settings, event.checkout?.feeMode, currency);
    const total = round(subtotal + buyerFee);
    const isFree = total === 0;

    const organizer = await User.findById(event.createdBy).select('receiving');
    const receiving = organizer?.receiving?.toObject ? organizer.receiving.toObject() : organizer?.receiving || {};
    if (!isFree && !eventMethods(event, settings, { currency, receiving }).includes(method)) {
      fail(400, method === 'upi' && currency !== 'INR' ? 'UPI payments are only available for tickets priced in INR.' : 'This payment method is not available for this order.');
    }
    const direct = !isFree && DIRECT_METHODS.includes(method);

    const phone = String(req.body.buyerPhone || '').trim().slice(0, 30);
    if (event.checkout?.collectPhone && !/^[+\d][\d\s()-]{6,}$/.test(phone)) fail(400, 'Please enter a valid phone number.');

    // Abandon any earlier pending order for the same event by this user
    await Registration.updateMany({ user: req.user._id, event: event._id, status: 'pending' }, { status: 'cancelled' });

    const reg = await Registration.create({
      orderNumber: `ORD-${new Date().getFullYear()}-${randomCode(6)}`,
      event: event._id,
      eventPublicId: event.publicId,
      organizer: event.createdBy,
      user: req.user._id,
      buyerName: (req.body.buyerName || req.user.name).trim(),
      buyerEmail: (req.body.buyerEmail || req.user.email).trim().toLowerCase(),
      buyerPhone: phone || undefined,
      items: lines,
      quantity: lines.reduce((s, l) => s + l.qty, 0),
      subtotal,
      fees: buyerFee,
      total,
      currency,
    });

    const payment = await Payment.create({
      reference: `PAY-${randomCode(10)}`,
      registration: reg._id,
      event: event._id,
      user: req.user._id,
      organizer: event.createdBy,
      amount: total,
      platformFee: isFree ? 0 : platformFee,
      organizerNet: isFree ? 0 : round(total - platformFee),
      currency: reg.currency,
      method: isFree ? 'free' : method,
      provider: isFree ? 'none' : direct ? 'manual' : method === 'card' && stripeEnabled() ? 'stripe' : 'simulated',
      settlement: direct ? 'direct' : 'platform',
    });
    reg.payment = payment._id;
    await reg.save();

    if (isFree) {
      const confirmed = await confirmOrder(reg._id);
      return res.status(201).json({ success: true, data: { registration: confirmed, payment, next: 'done' } });
    }

    if (payment.provider === 'stripe') {
      const session = await createStripeCheckout({ payment, registration: reg, event });
      payment.providerRef = session.id;
      payment.checkoutUrl = session.url;
      await payment.save();
      return res.status(201).json({ success: true, data: { registration: reg, payment, next: 'redirect', redirectUrl: session.url } });
    }

    if (direct) {
      return res.status(201).json({ success: true, data: { registration: reg, payment, next: 'direct', instructions: paymentInstructions(payment, reg, receiving) } });
    }

    res.status(201).json({ success: true, data: { registration: reg, payment, next: 'pay' } });
  })
);

/** POST /api/checkout/:paymentId/pay — simulated gateway authorisation */
router.post(
  '/:paymentId/pay',
  ah(async (req, res) => {
    const payment = await Payment.findOne({ _id: req.params.paymentId, user: req.user._id });
    if (!payment) fail(404, 'Payment not found');
    if (payment.status === 'paid') {
      const reg = await Registration.findById(payment.registration);
      return res.json({ success: true, data: { registration: reg, payment } });
    }
    if (payment.provider !== 'simulated') fail(400, 'This payment is handled by an external gateway.');

    const result = simulateCharge(payment.method, req.body?.card);
    if (!result.ok) {
      // keep the payment pending so the buyer can retry with another card
      payment.failureReason = result.reason;
      await payment.save();
      fail(402, result.reason);
    }
    const reg = await confirmOrder(payment.registration, {
      cardBrand: result.brand,
      cardLast4: result.last4,
      providerRef: `sim_${Date.now()}`,
    });
    const fresh = await Payment.findById(payment._id);
    res.json({ success: true, data: { registration: reg, payment: fresh } });
  })
);

/** GET /api/checkout/:paymentId/instructions — UPI / bank details again (e.g. to finish paying from My tickets) */
router.get(
  '/:paymentId/instructions',
  ah(async (req, res) => {
    const payment = await Payment.findOne({ _id: req.params.paymentId, user: req.user._id });
    if (!payment || payment.settlement !== 'direct') fail(404, 'Payment not found');
    const reg = await Registration.findById(payment.registration).populate('event');
    const organizer = await User.findById(payment.organizer).select('receiving');
    res.json({ success: true, data: { registration: reg, payment, instructions: paymentInstructions(payment, reg, organizer?.receiving?.toObject?.() || {}) } });
  })
);

/**
 * POST /api/checkout/:paymentId/proof — buyer paid by UPI / bank transfer
 * Body: { reference, payerName?, screenshot? (data URL ≤ 600 KB) }
 * Moves the order to "verifying" and asks the organizer to confirm the money arrived.
 */
router.post(
  '/:paymentId/proof',
  ah(async (req, res) => {
    const payment = await Payment.findOne({ _id: req.params.paymentId, user: req.user._id });
    if (!payment) fail(404, 'Payment not found');
    if (payment.settlement !== 'direct') fail(400, 'This order is not paid by UPI or bank transfer.');
    if (!['pending', 'submitted', 'failed'].includes(payment.status)) fail(400, `Payment is already ${payment.status}.`);
    const reference = String(req.body?.reference || '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{6,40}$/.test(reference)) fail(400, payment.method === 'upi' ? 'Enter the 12-digit UPI transaction ID (UTR) from your payment app.' : 'Enter the transaction reference from your bank.');
    if (payment.method === 'upi' && !/^\d{12}$/.test(reference)) fail(400, 'A UPI transaction ID (UTR) is 12 digits — you can find it in the payment details of your UPI app.');
    const dupe = await Payment.findOne({ _id: { $ne: payment._id }, organizer: payment.organizer, 'proof.reference': reference, status: { $in: ['submitted', 'paid'] } });
    if (dupe) fail(409, 'This transaction reference was already used for another order.');
    const shot = String(req.body?.screenshot || '');
    if (shot && (!/^data:image\/(png|jpe?g|webp);base64,/.test(shot) || shot.length > 800_000)) fail(400, 'Screenshot must be a PNG, JPG or WEBP image under 600 KB.');

    const reg = await Registration.findById(payment.registration).populate('event', 'title publicId');
    if (!reg || !['pending', 'verifying'].includes(reg.status)) fail(400, 'This order can no longer be paid.');
    payment.status = 'submitted';
    payment.failureReason = undefined;
    payment.proof = { reference, payerName: String(req.body?.payerName || reg.buyerName).trim().slice(0, 80), screenshot: shot || undefined, submittedAt: new Date() };
    await payment.save();
    reg.status = 'verifying';
    await reg.save();

    await notify(payment.organizer, {
      type: 'payment',
      title: `Payment to verify · ${reg.event?.title}`,
      message: `${reg.buyerName} paid ${payment.currency} ${payment.amount.toFixed(2)} by ${payment.method === 'upi' ? 'UPI' : 'bank transfer'} (ref ${reference}). Confirm it to issue the tickets.`,
      link: '/organizer/payments?tab=verify',
    });
    res.json({ success: true, message: 'Payment submitted for confirmation.', data: { registration: reg, payment } });
  })
);

/** POST /api/checkout/:paymentId/verify — after returning from Stripe Checkout */
router.post(
  '/:paymentId/verify',
  ah(async (req, res) => {
    const payment = await Payment.findOne({ _id: req.params.paymentId, user: req.user._id });
    if (!payment) fail(404, 'Payment not found');
    if (payment.status !== 'paid') {
      if (payment.provider !== 'stripe' || !payment.providerRef) fail(400, 'Nothing to verify.');
      const { paid, intent } = await verifyStripeSession(payment.providerRef);
      if (!paid) fail(402, 'Payment not completed yet.');
      await confirmOrder(payment.registration, { providerRef: intent || payment.providerRef, cardBrand: 'Stripe' });
    }
    const reg = await Registration.findById(payment.registration).populate('event');
    res.json({ success: true, data: { registration: reg, payment: await Payment.findById(payment._id) } });
  })
);

export default router;