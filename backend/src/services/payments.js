/**
 * Payment gateway adapter.
 *
 * - Default provider is "simulated": the frontend collects card details in a themed checkout
 *   and the server approves/declines using Stripe-style test numbers (4000 0000 0000 0002 declines).
 *   No real money moves — ideal for demos and staging.
 * - If STRIPE_SECRET_KEY is set, card payments create a hosted Stripe Checkout Session and the
 *   payment is verified against Stripe when the buyer returns.
 *
 * - UPI and bank transfer are "direct" methods: the buyer pays the organizer's own UPI ID / bank account,
 *   submits the transaction reference, and the organizer confirms it before tickets are issued.
 *
 * Other gateways (Moyasar, Tap, HyperPay, Razorpay…) can be added by implementing createCheckout/verify.
 */

const STRIPE_API = 'https://api.stripe.com/v1';

export const stripeEnabled = () => Boolean(process.env.STRIPE_SECRET_KEY);

/**
 * Platform fee for an order. feeMode is the event's own setting:
 *  'platform' → follow the admin setting (passFeesToBuyer) · 'pass' → buyer pays it · 'absorb' → organizer pays it
 */
export function computeFees(subtotal, settings, feeMode = 'platform', currency = settings.currency) {
  if (!subtotal) return { platformFee: 0, buyerFee: 0 };
  // the fixed part of the fee is set in the platform currency, so it only applies to orders in that currency
  const fixed = !currency || currency === settings.currency ? settings.platformFeeFixed : 0;
  const fee = Math.round((subtotal * (settings.platformFeePercent / 100) + fixed) * 100) / 100;
  const buyerPays = feeMode === 'pass' || (feeMode !== 'absorb' && settings.passFeesToBuyer);
  return { platformFee: fee, buyerFee: buyerPays ? fee : 0 };
}

/**
 * Payment methods a buyer can use for this event: the organizer's picks, limited to what the platform allows.
 * Pass `currency` and the organizer's `receiving` accounts to also drop methods that can't take this order:
 * UPI only works in INR and needs a UPI ID; bank transfer needs account details or a bank QR.
 */
export function eventMethods(event, settings, { currency, receiving } = {}) {
  const pm = settings.paymentMethods?.toObject ? settings.paymentMethods.toObject() : settings.paymentMethods || {};
  const platform = Object.entries(pm).filter(([, on]) => on).map(([k]) => k);
  const picked = event.checkout?.methods || [];
  let allowed = picked.length ? platform.filter((m) => picked.includes(m)) : platform;
  if (!allowed.length) allowed = platform;
  if (receiving !== undefined) {
    const r = receiving || {};
    allowed = allowed.filter((m) => {
      if (m === 'upi') return Boolean(r.upiId) && (!currency || currency === 'INR');
      if (m === 'bank_transfer') return Boolean(r.accountNumber || r.iban || r.qrImage);
      return true;
    });
  }
  return allowed;
}

/** UPI deep link understood by GPay, PhonePe, Paytm, BHIM and every UPI bank app */
export function upiLink({ upiId, upiName, amount, note, ref }) {
  const q = new URLSearchParams({ pa: upiId, pn: upiName || 'EventSphere', am: Number(amount).toFixed(2), cu: 'INR', tn: note.slice(0, 50) });
  if (ref) q.set('tr', ref);
  return `upi://pay?${q.toString().replace(/\+/g, '%20').replace(/%40/g, '@')}`;
}

/** What the buyer needs to pay a direct (UPI / bank) order */
export function paymentInstructions(payment, registration, receiving = {}) {
  if (payment.method === 'upi') {
    return {
      type: 'upi',
      upiId: receiving.upiId,
      payeeName: receiving.upiName || receiving.accountName || '',
      amount: payment.amount,
      currency: payment.currency,
      note: registration.orderNumber,
      // no `tr` param: several UPI apps refuse merchant-style references on personal UPI IDs
      link: upiLink({ upiId: receiving.upiId, upiName: receiving.upiName, amount: payment.amount, note: registration.orderNumber }),
      instructions: receiving.instructions || '',
    };
  }
  if (payment.method === 'bank_transfer') {
    return {
      type: 'bank',
      bankName: receiving.bankName,
      accountName: receiving.accountName,
      accountNumber: receiving.accountNumber,
      iban: receiving.iban,
      ifsc: receiving.ifsc,
      qrImage: receiving.qrImage,
      amount: payment.amount,
      currency: payment.currency,
      note: registration.orderNumber,
      instructions: receiving.instructions || '',
    };
  }
  return null;
}

function luhn(num) {
  let sum = 0;
  let dbl = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = Number(num[i]);
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

function cardBrand(num) {
  if (/^4/.test(num)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(num)) return 'Mastercard';
  if (/^3[47]/.test(num)) return 'Amex';
  if (/^(4406|5297|5888|9682|4847|5043|4093|5855)/.test(num)) return 'mada';
  return 'Card';
}

/** Simulated authorisation. Returns { ok, reason, brand, last4 } */
export function simulateCharge(method, details = {}) {
  if (method !== 'card' && method !== 'mada') {
    // wallets / bank transfer are approved instantly in simulation
    return { ok: true, brand: method.replace('_', ' '), last4: '' };
  }
  const number = String(details.number || '').replace(/\D/g, '');
  if (number.length < 13 || !luhn(number)) return { ok: false, reason: 'Card number is invalid.' };
  const [mm, yy] = String(details.expiry || '').split('/').map((s) => parseInt(s, 10));
  const now = new Date();
  const exp = new Date(2000 + (yy || 0), mm || 0, 0, 23, 59);
  if (!mm || mm > 12 || exp < now) return { ok: false, reason: 'Card has expired.' };
  if (!/^\d{3,4}$/.test(String(details.cvc || ''))) return { ok: false, reason: 'Security code is invalid.' };
  if (number.endsWith('0002')) return { ok: false, reason: 'Your card was declined.' };
  if (number.endsWith('9995')) return { ok: false, reason: 'Insufficient funds.' };
  return { ok: true, brand: cardBrand(number), last4: number.slice(-4) };
}

async function stripeRequest(path, params, method = 'POST') {
  const body = params ? new URLSearchParams(params).toString() : undefined;
  const res = await fetch(`${STRIPE_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || 'Stripe request failed');
  return json;
}

/** Creates a Stripe Checkout Session for a pending payment. */
export async function createStripeCheckout({ payment, registration, event }) {
  const appUrl = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');
  const params = {
    mode: 'payment',
    success_url: `${appUrl}/checkout/return?payment=${payment._id}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/events/${event.publicId}?checkout=cancelled`,
    customer_email: registration.buyerEmail,
    client_reference_id: payment.reference,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': payment.currency.toLowerCase(),
    'line_items[0][price_data][unit_amount]': String(Math.round(payment.amount * 100)),
    'line_items[0][price_data][product_data][name]': `${event.title} — ${registration.quantity} ticket(s)`,
    'metadata[payment_id]': String(payment._id),
  };
  const session = await stripeRequest('/checkout/sessions', params);
  return { id: session.id, url: session.url };
}

export async function verifyStripeSession(sessionId) {
  const session = await stripeRequest(`/checkout/sessions/${sessionId}`, null, 'GET');
  return { paid: session.payment_status === 'paid', intent: session.payment_intent };
}

export async function refundStripe(paymentIntent) {
  if (!paymentIntent || !stripeEnabled()) return;
  await stripeRequest('/refunds', { payment_intent: paymentIntent });
}