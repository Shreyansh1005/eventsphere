/** Defaults for the organizer-designed ticket, event website and checkout (mirror backend/src/models/Event.js) */

export const TICKET_LAYOUTS = [
  { id: 'classic', name: 'Classic', hint: 'Ticket with a tear-off QR stub' },
  { id: 'stub', name: 'Concert stub', hint: 'Bold side strip with the tier' },
  { id: 'pass', name: 'Conference pass', hint: 'Vertical lanyard badge' },
  { id: 'minimal', name: 'Minimal', hint: 'Clean, typographic card' },
  { id: 'festival', name: 'Festival band', hint: 'Wristband-style neon strip' },
];

export const TICKET_PATTERNS = [
  { id: 'none', name: 'None' },
  { id: 'dots', name: 'Dots' },
  { id: 'grid', name: 'Grid' },
  { id: 'waves', name: 'Waves' },
  { id: 'rays', name: 'Rays' },
];

export const COLOR_PRESETS = ['#e0a53f', '#ff9d2e', '#ff3ea5', '#a46bff', '#5b8cff', '#00e5ff', '#19c37d', '#0f8a5f', '#ffe14d', '#ef4444', '#111827', '#ffffff'];

export const DEFAULT_DESIGN = {
  layout: 'classic',
  theme: 'dark',
  accent: '#e0a53f',
  accent2: '#ff9d2e',
  background: 'gradient',
  backgroundImage: '',
  pattern: 'none',
  corners: 'rounded',
  logoText: '',
  headline: '',
  footerNote: '',
  show: { date: true, venue: true, price: true, holder: true, organizer: false, orderNumber: false },
};

export const SITE_TEMPLATES = [
  { id: 'cinematic', name: 'Cinematic', hint: 'Full-bleed cover, big serif headline' },
  { id: 'minimal', name: 'Minimal', hint: 'Calm split layout, lots of white space' },
  { id: 'festival', name: 'Festival', hint: 'Loud display type, gradient & marquee' },
  { id: 'conference', name: 'Conference', hint: 'Info-first: chips, stats, agenda' },
];

export const SITE_SECTIONS = {
  about: 'About',
  tickets: 'Tickets',
  speakers: 'Speakers',
  agenda: 'Agenda',
  venue: 'Venue & map',
  gallery: 'Gallery',
  faq: 'FAQ',
  organizer: 'Organizer & contact',
};

export const DEFAULT_SITE = {
  enabled: false,
  slug: '',
  template: 'cinematic',
  mode: 'dark',
  accent: '#e0a53f',
  font: 'serif',
  headline: '',
  subheadline: '',
  ctaLabel: 'Get tickets',
  heroImage: '',
  showCountdown: true,
  sections: Object.keys(SITE_SECTIONS).map((key) => ({ key, enabled: !['gallery', 'faq'].includes(key) })),
  faqs: [],
  gallery: [],
  contactEmail: '',
  socials: { website: '', instagram: '', x: '', linkedin: '' },
};

export const DEFAULT_CHECKOUT = {
  methods: [],
  feeMode: 'platform',
  collectPhone: false,
  refundPolicy: '',
  terms: '',
  confirmationMessage: '',
};

export const mergeDesign = (d = {}) => ({ ...DEFAULT_DESIGN, ...d, show: { ...DEFAULT_DESIGN.show, ...(d.show || {}) } });
export const mergeSite = (s = {}) => ({
  ...DEFAULT_SITE,
  ...s,
  sections: s.sections?.length ? s.sections : DEFAULT_SITE.sections,
  socials: { ...DEFAULT_SITE.socials, ...(s.socials || {}) },
});
export const mergeCheckout = (c = {}) => ({ ...DEFAULT_CHECKOUT, ...c });

/** Payment methods a buyer can use for this event (organizer picks ∩ platform-enabled) */
/** Currencies a ticket tier can be priced in (code, label) */
export const CURRENCIES = [
  ['SAR', 'Saudi riyal'], ['AED', 'UAE dirham'], ['QAR', 'Qatari riyal'], ['KWD', 'Kuwaiti dinar'], ['BHD', 'Bahraini dinar'], ['OMR', 'Omani rial'],
  ['INR', 'Indian rupee'], ['PKR', 'Pakistani rupee'], ['EGP', 'Egyptian pound'], ['USD', 'US dollar'], ['EUR', 'Euro'], ['GBP', 'British pound'],
];
/** Methods where the buyer pays the organizer directly (UPI / bank) and the organizer confirms */
export const DIRECT_METHODS = ['upi', 'bank_transfer'];

export const tierCurrency = (t, event, fallback = 'USD') => (t && t.currency) || event?.currency || fallback;

/** Cheapest tier, preferring the event's default currency (mirrors the server's "From" price) */
export function cheapestTier(event, tiers = event?.ticketTypes || []) {
  const active = tiers.filter((t) => t.active !== false);
  const home = active.filter((t) => tierCurrency(t, event) === (event?.currency || 'USD'));
  const pool = home.length ? home : active;
  return pool.reduce((m, t) => (!m || Number(t.price) < Number(m.price) ? t : m), null);
}

/**
 * Methods a buyer can use: the organizer's picks ∩ what the platform has switched on.
 * With `currency`, also applies the direct-payment rules: UPI is INR only, and UPI / bank transfer
 * need the organizer's receiving accounts (`direct` = list from the API, e.g. ['upi', 'bank_transfer']).
 */
export function methodsForEvent(event, platformMethods = [], { currency, direct } = {}) {
  const picked = event?.checkout?.methods || [];
  let allowed = picked.length ? platformMethods.filter((m) => picked.includes(m)) : platformMethods;
  if (!allowed.length) allowed = platformMethods;
  const ready = direct || event?.directMethods;
  if (ready) allowed = allowed.filter((m) => !DIRECT_METHODS.includes(m) || ready.includes(m));
  if (currency) allowed = allowed.filter((m) => m !== 'upi' || currency === 'INR');
  return allowed;
}

/** Buyer-facing service fee, following the event's fee setting */
export function platformFeeFor(meta, subtotal, currency = meta.currency) {
  if (!subtotal) return 0;
  // the fixed part is set in the platform currency, so it only applies to orders in that currency
  const fixed = !currency || currency === meta.currency ? meta.platformFeeFixed : 0;
  return Math.round((subtotal * (meta.platformFeePercent / 100) + fixed) * 100) / 100;
}

export function buyerFeeFor(event, meta, subtotal, currency = meta.currency) {
  if (!subtotal) return 0;
  const mode = event?.checkout?.feeMode || 'platform';
  const buyerPays = mode === 'pass' || (mode !== 'absorb' && meta.passFeesToBuyer);
  return buyerPays ? platformFeeFor(meta, subtotal, currency) : 0;
}