let currency = 'USD';
export const setCurrency = (c) => {
  if (c) currency = c;
};
export const getCurrency = () => currency;

export function money(n, cur = currency, opts = {}) {
  const v = Number(n) || 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: cur || 'USD',
      maximumFractionDigits: v % 1 === 0 && !opts.cents ? 0 : 2,
      minimumFractionDigits: opts.cents ? 2 : 0,
    }).format(v);
  } catch {
    return `${cur} ${v.toFixed(2)}`;
  }
}

export function compact(n) {
  const v = Number(n) || 0;
  return new Intl.NumberFormat('en-US', { notation: v >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(v);
}

export function compactMoney(n, cur = currency) {
  const v = Number(n) || 0;
  if (v < 10000) return money(v, cur);
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, notation: 'compact', maximumFractionDigits: 1 }).format(v);
  } catch {
    return money(v, cur);
  }
}

export const fmtDate = (d, opts = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  d ? new Date(d).toLocaleDateString('en-US', opts) : '—';

export const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';

export function timeAgo(d) {
  if (!d) return '';
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days}d ago`;
  return fmtDate(d);
}

export function daysUntil(d) {
  if (!d) return null;
  return Math.ceil((new Date(d).getTime() - Date.now()) / 864e5);
}

export const METHOD_LABELS = {
  card: 'Card',
  apple_pay: 'Apple Pay',
  google_pay: 'Google Pay',
  mada: 'mada',
  stc_pay: 'STC Pay',
  upi: 'UPI',
  bank_transfer: 'Bank transfer',
  free: 'Free',
};

export const toInputDateTime = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  const off = dt.getTimezoneOffset();
  return new Date(dt.getTime() - off * 60000).toISOString().slice(0, 16);
};