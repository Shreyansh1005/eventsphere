import { Payment } from '../models/Payment.js';
import { Registration } from '../models/Registration.js';
import { daysAgo } from '../utils/http.js';

const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

/** Builds a zero-filled day-by-day series for the last `days` days */
export function emptySeries(days) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = daysAgo(i);
    out.push({ date: dayKey(d), label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) });
  }
  return out;
}

/** Revenue / platform fee / orders per day from paid payments matching `match` */
export async function paymentSeries(match, days) {
  const since = daysAgo(days - 1);
  const rows = await Payment.aggregate([
    { $match: { ...match, status: { $in: ['paid', 'refunded'] }, paidAt: { $gte: since } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$paidAt' } },
        revenue: { $sum: { $cond: [{ $eq: ['$status', 'paid'] }, '$amount', 0] } },
        net: { $sum: { $cond: [{ $eq: ['$status', 'paid'] }, '$organizerNet', 0] } },
        fees: { $sum: { $cond: [{ $eq: ['$status', 'paid'] }, '$platformFee', 0] } },
        orders: { $sum: 1 },
      },
    },
  ]);
  const map = Object.fromEntries(rows.map((r) => [r._id, r]));
  return emptySeries(days).map((d) => ({
    ...d,
    revenue: round(map[d.date]?.revenue),
    net: round(map[d.date]?.net),
    fees: round(map[d.date]?.fees),
    orders: map[d.date]?.orders || 0,
  }));
}

/** Tickets sold per day from confirmed registrations matching `match` */
export async function ticketSeries(match, days) {
  const since = daysAgo(days - 1);
  const rows = await Registration.aggregate([
    { $match: { ...match, status: 'confirmed', confirmedAt: { $gte: since } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$confirmedAt' } },
        tickets: { $sum: '$quantity' },
      },
    },
  ]);
  const map = Object.fromEntries(rows.map((r) => [r._id, r.tickets]));
  return emptySeries(days).map((d) => ({ ...d, tickets: map[d.date] || 0 }));
}

export async function sumPayments(match) {
  const [row] = await Payment.aggregate([
    { $match: { ...match, status: 'paid' } },
    { $group: { _id: null, gross: { $sum: '$amount' }, net: { $sum: '$organizerNet' }, fees: { $sum: '$platformFee' }, count: { $sum: 1 } } },
  ]);
  return { gross: round(row?.gross), net: round(row?.net), fees: round(row?.fees), count: row?.count || 0 };
}

export const round = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function pctChange(curr, prev) {
  if (!prev) return curr ? 100 : 0;
  return Math.round(((curr - prev) / prev) * 1000) / 10;
}

export function splitHalves(series, key) {
  const half = Math.floor(series.length / 2);
  const prev = series.slice(0, half).reduce((s, d) => s + (d[key] || 0), 0);
  const curr = series.slice(half).reduce((s, d) => s + (d[key] || 0), 0);
  return { prev, curr, change: pctChange(curr, prev) };
}
