import { CATEGORIES, CURRENCIES, TICKET_LAYOUTS, TICKET_PATTERNS, SITE_TEMPLATES, SITE_SECTIONS } from '../models/Event.js';
import { PAYMENT_METHODS } from '../models/Payment.js';

const str = (v, max = 500) => (v === undefined || v === null ? undefined : String(v).trim().slice(0, max));
const hex = (v, fallback) => (/^#[0-9a-f]{6}$/i.test(String(v || '').trim()) ? String(v).trim().toLowerCase() : fallback);
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const bool = (v, fallback) => (v === undefined ? fallback : Boolean(v));
const url = (v) => {
  const s = str(v, 1000) || '';
  return !s || /^https?:\/\//i.test(s) ? s : '';
};

/** Slug for the event website: lowercase letters, numbers and dashes */
export const RESERVED_SLUGS = ['admin', 'api', 'app', 'login', 'signup', 'me', 'organizer', 'events', 'checkout', 'new', 'edit'];
export function cleanSlug(v) {
  return String(v || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function ticketDesignFrom(b = {}, prev = {}) {
  const show = b.show || {};
  const ps = prev.show || {};
  return {
    layout: oneOf(b.layout, TICKET_LAYOUTS, prev.layout || 'classic'),
    theme: oneOf(b.theme, ['dark', 'light'], prev.theme || 'dark'),
    accent: hex(b.accent, prev.accent || '#e0a53f'),
    accent2: hex(b.accent2, prev.accent2 || '#ff9d2e'),
    background: oneOf(b.background, ['gradient', 'solid', 'image'], prev.background || 'gradient'),
    backgroundImage: b.backgroundImage !== undefined ? url(b.backgroundImage) : prev.backgroundImage || '',
    pattern: oneOf(b.pattern, TICKET_PATTERNS, prev.pattern || 'none'),
    corners: oneOf(b.corners, ['rounded', 'sharp'], prev.corners || 'rounded'),
    logoText: str(b.logoText, 24) ?? prev.logoText ?? '',
    headline: str(b.headline, 80) ?? prev.headline ?? '',
    footerNote: str(b.footerNote, 140) ?? prev.footerNote ?? '',
    show: {
      date: bool(show.date, ps.date ?? true),
      venue: bool(show.venue, ps.venue ?? true),
      price: bool(show.price, ps.price ?? true),
      holder: bool(show.holder, ps.holder ?? true),
      organizer: bool(show.organizer, ps.organizer ?? false),
      orderNumber: bool(show.orderNumber, ps.orderNumber ?? false),
    },
  };
}

function siteFrom(b = {}, prev = {}) {
  const seen = new Set();
  let sections = Array.isArray(b.sections)
    ? b.sections.filter((x) => SITE_SECTIONS.includes(x?.key) && !seen.has(x.key) && seen.add(x.key)).map((x) => ({ key: x.key, enabled: x.enabled !== false }))
    : prev.sections || [];
  // any section missing from the list is appended (disabled)
  for (const key of SITE_SECTIONS) if (!sections.some((x) => x.key === key)) sections = [...sections, { key, enabled: false }];
  const so = b.socials || {};
  const pso = prev.socials || {};
  return {
    enabled: bool(b.enabled, prev.enabled ?? false),
    slug: b.slug !== undefined ? cleanSlug(b.slug) : prev.slug || '',
    template: oneOf(b.template, SITE_TEMPLATES, prev.template || 'cinematic'),
    mode: oneOf(b.mode, ['dark', 'light'], prev.mode || 'dark'),
    accent: hex(b.accent, prev.accent || '#e0a53f'),
    font: oneOf(b.font, ['serif', 'sans', 'display', 'mono'], prev.font || 'serif'),
    headline: str(b.headline, 140) ?? prev.headline ?? '',
    subheadline: str(b.subheadline, 300) ?? prev.subheadline ?? '',
    ctaLabel: str(b.ctaLabel, 40) || prev.ctaLabel || 'Get tickets',
    heroImage: b.heroImage !== undefined ? url(b.heroImage) : prev.heroImage || '',
    showCountdown: bool(b.showCountdown, prev.showCountdown ?? true),
    sections,
    faqs: Array.isArray(b.faqs)
      ? b.faqs.filter((f) => f?.q?.trim()).slice(0, 20).map((f) => ({ q: f.q.trim().slice(0, 200), a: String(f.a || '').trim().slice(0, 1500) }))
      : prev.faqs || [],
    gallery: Array.isArray(b.gallery) ? b.gallery.map(url).filter(Boolean).slice(0, 12) : prev.gallery || [],
    contactEmail: b.contactEmail !== undefined ? (/^\S+@\S+\.\S+$/.test(String(b.contactEmail).trim()) ? String(b.contactEmail).trim().toLowerCase() : '') : prev.contactEmail || '',
    socials: {
      website: so.website !== undefined ? url(so.website) : pso.website || '',
      instagram: so.instagram !== undefined ? url(so.instagram) : pso.instagram || '',
      x: so.x !== undefined ? url(so.x) : pso.x || '',
      linkedin: so.linkedin !== undefined ? url(so.linkedin) : pso.linkedin || '',
    },
  };
}

function checkoutFrom(b = {}, prev = {}) {
  return {
    methods: Array.isArray(b.methods) ? [...new Set(b.methods.filter((m) => PAYMENT_METHODS.includes(m) && m !== 'free'))] : prev.methods || [],
    feeMode: oneOf(b.feeMode, ['platform', 'absorb', 'pass'], prev.feeMode || 'platform'),
    collectPhone: bool(b.collectPhone, prev.collectPhone ?? false),
    refundPolicy: str(b.refundPolicy, 1000) ?? prev.refundPolicy ?? '',
    terms: str(b.terms, 2000) ?? prev.terms ?? '',
    confirmationMessage: str(b.confirmationMessage, 500) ?? prev.confirmationMessage ?? '',
  };
}

/** Whitelists and normalises event fields coming from the organizer editor */
export function eventFieldsFromBody(body = {}, existing = null) {
  const out = {};
  const set = (k, v) => { if (v !== undefined) out[k] = v; };

  set('title', str(body.title, 200));
  if (body.category !== undefined) set('category', CATEGORIES.includes(body.category) ? body.category : 'Technology');
  set('tagline', str(body.tagline, 300));
  set('description', str(body.description, 5000));
  set('time', str(body.time, 80));
  set('timezone', str(body.timezone, 60));
  if (body.mode !== undefined) set('mode', ['in_person', 'online', 'hybrid'].includes(body.mode) ? body.mode : 'in_person');
  set('location', str(body.location, 160));
  set('venue', str(body.venue, 200));
  set('onlineUrl', str(body.onlineUrl, 400));
  set('image', str(body.image, 1000));
  if (body.currency !== undefined) set('currency', oneOf(String(body.currency).toUpperCase(), CURRENCIES, existing?.currency || 'USD'));

  if (body.startDate || body.date) {
    const d = new Date(body.startDate || body.date);
    if (!Number.isNaN(d.getTime())) out.startDate = d;
  }
  if (body.endDate) {
    const d = new Date(body.endDate);
    if (!Number.isNaN(d.getTime())) out.endDate = d;
  }

  if (Array.isArray(body.ticketTypes)) {
    const prior = existing?.ticketTypes || [];
    out.ticketTypes = body.ticketTypes
      .filter((t) => t && String(t.name || '').trim())
      .slice(0, 12)
      .map((t) => {
        const prev = t._id ? prior.find((p) => String(p._id) === String(t._id)) : null;
        const sold = prev?.sold || 0;
        return {
          ...(prev ? { _id: prev._id } : {}),
          name: String(t.name).trim().slice(0, 60),
          description: str(t.description, 240) || '',
          price: Math.max(0, Number(t.price) || 0),
          quantity: Math.max(sold, Math.max(1, parseInt(t.quantity, 10) || 1)),
          sold,
          maxPerOrder: Math.min(50, Math.max(1, parseInt(t.maxPerOrder, 10) || 10)),
          active: t.active !== false,
          color: hex(t.color, ''),
          // a tier keeps its currency once it has sales, so existing orders stay consistent
          currency: sold > 0 && prev ? prev.currency || existing?.currency || '' : oneOf(String(t.currency || '').toUpperCase(), CURRENCIES, ''),
        };
      });
    // keep ticket types that already have sales even if the editor removed them (deactivate instead)
    for (const p of prior) {
      if (p.sold > 0 && !out.ticketTypes.some((t) => String(t._id) === String(p._id))) {
        out.ticketTypes.push({ ...p.toObject(), active: false });
      }
    }
    if (!out.ticketTypes.length) out.ticketTypes = [{ name: 'General Admission', price: 0, quantity: 100 }];
  } else if (!existing && (body.price !== undefined || body.maxCapacity !== undefined)) {
    // v1 shape: single price + capacity
    out.ticketTypes = [{ name: 'General Admission', price: Math.max(0, Number(body.price) || 0), quantity: Math.max(1, parseInt(body.maxCapacity, 10) || 500) }];
  }

  if (Array.isArray(body.speakers)) {
    out.speakers = body.speakers
      .filter((s) => s?.name?.trim())
      .slice(0, 30)
      .map((s) => ({ name: s.name.trim(), title: str(s.title, 120) || '', avatar: str(s.avatar, 1000) || undefined }));
  }
  if (Array.isArray(body.agenda)) {
    out.agenda = body.agenda
      .filter((a) => a?.title?.trim())
      .slice(0, 50)
      .map((a) => ({ time: str(a.time, 40) || 'TBA', title: a.title.trim().slice(0, 200) }));
  }
  if (Array.isArray(body.tags)) out.tags = body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10);

  const plain = (doc) => (doc?.toObject ? doc.toObject() : doc || {});
  if (body.ticketDesign && typeof body.ticketDesign === 'object') out.ticketDesign = ticketDesignFrom(body.ticketDesign, plain(existing?.ticketDesign));
  if (body.site && typeof body.site === 'object') out.site = siteFrom(body.site, plain(existing?.site));
  if (body.checkout && typeof body.checkout === 'object') out.checkout = checkoutFrom(body.checkout, plain(existing?.checkout));
  return out;
}