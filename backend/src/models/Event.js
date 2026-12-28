import mongoose from 'mongoose';

export const CATEGORIES = ['Technology', 'Music', 'Business', 'Workshops', 'Food & Drink', 'Art & Culture'];
const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1200&q=80';
const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80';

const SpeakerSchema = new mongoose.Schema(
  { name: { type: String, required: true, trim: true }, title: { type: String, default: '' }, avatar: { type: String, default: DEFAULT_AVATAR } },
  { _id: false }
);
const AgendaItemSchema = new mongoose.Schema(
  { time: { type: String, required: true, trim: true }, title: { type: String, required: true, trim: true } },
  { _id: false }
);
const OrganizerSchema = new mongoose.Schema(
  { name: { type: String, required: true }, avatar: { type: String, default: DEFAULT_AVATAR }, role: { type: String, default: 'Event Host' } },
  { _id: false }
);
const TicketTypeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  description: { type: String, default: '', maxlength: 240 },
  price: { type: Number, default: 0, min: 0 },
  quantity: { type: Number, default: 100, min: 1 },
  sold: { type: Number, default: 0, min: 0 },
  maxPerOrder: { type: Number, default: 10, min: 1 },
  active: { type: Boolean, default: true },
  color: { type: String, default: '' }, // tier colour on the printed ticket ('' = use the design accent)
  currency: { type: String, default: '' }, // '' = the event's default currency
});

/* ── Organizer-designed ticket ─────────────────────────── */
/** Currencies organizers can price tickets in */
export const CURRENCIES = ['SAR', 'AED', 'QAR', 'KWD', 'BHD', 'OMR', 'INR', 'PKR', 'EGP', 'USD', 'EUR', 'GBP'];

export const TICKET_LAYOUTS = ['classic', 'stub', 'pass', 'minimal', 'festival'];
export const TICKET_PATTERNS = ['none', 'dots', 'grid', 'waves', 'rays'];
const TicketDesignSchema = new mongoose.Schema(
  {
    layout: { type: String, enum: TICKET_LAYOUTS, default: 'classic' },
    theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
    accent: { type: String, default: '#e0a53f' },
    accent2: { type: String, default: '#ff9d2e' },
    background: { type: String, enum: ['gradient', 'solid', 'image'], default: 'gradient' },
    backgroundImage: { type: String, default: '' }, // '' = event cover image
    pattern: { type: String, enum: TICKET_PATTERNS, default: 'none' },
    corners: { type: String, enum: ['rounded', 'sharp'], default: 'rounded' },
    logoText: { type: String, default: '', maxlength: 24 },
    headline: { type: String, default: '', maxlength: 80 }, // '' = event title
    footerNote: { type: String, default: '', maxlength: 140 },
    show: {
      date: { type: Boolean, default: true },
      venue: { type: Boolean, default: true },
      price: { type: Boolean, default: true },
      holder: { type: Boolean, default: true },
      organizer: { type: Boolean, default: false },
      orderNumber: { type: Boolean, default: false },
    },
  },
  { _id: false }
);

/* ── Organizer-built event website (/e/:slug) ──────────── */
export const SITE_TEMPLATES = ['cinematic', 'minimal', 'festival', 'conference'];
export const SITE_SECTIONS = ['about', 'tickets', 'speakers', 'agenda', 'venue', 'gallery', 'faq', 'organizer'];
const SiteSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    slug: { type: String, trim: true, lowercase: true, maxlength: 60 },
    template: { type: String, enum: SITE_TEMPLATES, default: 'cinematic' },
    mode: { type: String, enum: ['dark', 'light'], default: 'dark' },
    accent: { type: String, default: '#e0a53f' },
    font: { type: String, enum: ['serif', 'sans', 'display', 'mono'], default: 'serif' },
    headline: { type: String, default: '', maxlength: 140 }, // '' = event title
    subheadline: { type: String, default: '', maxlength: 300 }, // '' = tagline
    ctaLabel: { type: String, default: 'Get tickets', maxlength: 40 },
    heroImage: { type: String, default: '' }, // '' = event cover image
    showCountdown: { type: Boolean, default: true },
    sections: {
      type: [{ _id: false, key: { type: String, enum: SITE_SECTIONS }, enabled: { type: Boolean, default: true } }],
      default: () => SITE_SECTIONS.map((key) => ({ key, enabled: !['gallery', 'faq'].includes(key) })),
    },
    faqs: { type: [{ _id: false, q: String, a: String }], default: [] },
    gallery: { type: [String], default: [] },
    contactEmail: { type: String, default: '' },
    socials: {
      website: { type: String, default: '' },
      instagram: { type: String, default: '' },
      x: { type: String, default: '' },
      linkedin: { type: String, default: '' },
    },
  },
  { _id: false }
);

/* ── Per-event payment & checkout setup ────────────────── */
const CheckoutSettingsSchema = new mongoose.Schema(
  {
    methods: { type: [String], default: [] }, // [] = every method the platform allows
    feeMode: { type: String, enum: ['platform', 'absorb', 'pass'], default: 'platform' }, // who pays the service fee
    collectPhone: { type: Boolean, default: false },
    refundPolicy: { type: String, default: '', maxlength: 1000 },
    terms: { type: String, default: '', maxlength: 2000 },
    confirmationMessage: { type: String, default: '', maxlength: 500 },
  },
  { _id: false }
);

const EventSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      unique: true,
      index: true,
      default: () => `evt-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    },
    title: { type: String, required: [true, 'Event title is required'], trim: true, maxlength: 200 },
    category: { type: String, enum: CATEGORIES, default: 'Technology' },
    tagline: { type: String, default: '', trim: true, maxlength: 300 },
    description: { type: String, default: '', maxlength: 5000 },

    // Scheduling — startDate/endDate are the source of truth; date/displayDate/time are kept for the landing UI
    startDate: { type: Date, index: true },
    endDate: Date,
    date: String,
    displayDate: String,
    time: { type: String, default: '10:00 AM - 04:00 PM' },
    timezone: { type: String, default: 'UTC' },

    mode: { type: String, enum: ['in_person', 'online', 'hybrid'], default: 'in_person' },
    location: { type: String, default: 'San Francisco, CA', trim: true },
    venue: { type: String, default: 'Main Event Center', trim: true },
    onlineUrl: { type: String, default: '' },
    image: { type: String, default: DEFAULT_IMAGE },

    currency: { type: String, default: 'USD' },
    ticketTypes: { type: [TicketTypeSchema], default: () => [{ name: 'General Admission', price: 0, quantity: 500 }] },

    // Denormalised summary fields used by the public UI
    price: { type: Number, default: 0 },
    priceCurrency: { type: String, default: '' }, // currency of `price` (the cheapest tier)
    isFree: { type: Boolean, default: true },
    attendeesCount: { type: Number, default: 0 },
    maxCapacity: { type: Number, default: 500 },

    status: { type: String, enum: ['draft', 'published', 'cancelled', 'completed'], default: 'published', index: true },
    moderation: { type: String, enum: ['approved', 'pending', 'rejected'], default: 'approved', index: true },
    moderationNote: { type: String, default: '' },
    isFeatured: { type: Boolean, default: false },
    isLive: { type: Boolean, default: false },
    isTrending: { type: Boolean, default: false },
    views: { type: Number, default: 0 },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    organizer: { type: OrganizerSchema, default: () => ({ name: 'Event Host' }) },
    speakers: { type: [SpeakerSchema], default: [] },
    agenda: { type: [AgendaItemSchema], default: [] },
    tags: { type: [String], default: [] },

    ticketDesign: { type: TicketDesignSchema, default: () => ({}) },
    site: { type: SiteSchema, default: () => ({}) },
    checkout: { type: CheckoutSettingsSchema, default: () => ({}) },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret.publicId;
        ret._id = ret._id?.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

/** Keep the summary fields in sync with ticket types and dates */
EventSchema.methods.syncSummary = function syncSummary() {
  const active = (this.ticketTypes || []).filter((t) => t.active !== false);
  // "From" price: cheapest tier in the event's default currency, else the cheapest tier overall
  const cur = (t) => t.currency || this.currency;
  const home = active.filter((t) => cur(t) === this.currency);
  const pool = home.length ? home : active;
  const cheapest = pool.reduce((m, t) => (!m || t.price < m.price ? t : m), null);
  this.price = cheapest ? cheapest.price : 0;
  this.priceCurrency = cheapest ? cur(cheapest) : this.currency;
  this.isFree = active.every((t) => !t.price);
  this.maxCapacity = active.reduce((s, t) => s + (t.quantity || 0), 0) || 1;
  this.attendeesCount = (this.ticketTypes || []).reduce((s, t) => s + (t.sold || 0), 0);

  if (!this.startDate && this.date) this.startDate = new Date(this.date);
  if (this.startDate) {
    const d = new Date(this.startDate);
    this.date = d.toISOString().split('T')[0];
    const opts = { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' };
    const start = d.toLocaleDateString('en-US', opts);
    if (this.endDate && new Date(this.endDate).toDateString() !== d.toDateString()) {
      this.displayDate = `${start.replace(/, \d{4}$/, '')} – ${new Date(this.endDate).toLocaleDateString('en-US', opts)}`;
    } else {
      this.displayDate = start;
    }
    const now = Date.now();
    const end = this.endDate ? new Date(this.endDate).getTime() : d.getTime() + 8 * 3600e3;
    this.isLive = this.status === 'published' && d.getTime() <= now && now <= end;
  }
  if (this.mode === 'online' && !this.location) this.location = 'Online';
};

EventSchema.pre('validate', function preValidate(next) {
  this.syncSummary();
  next();
});

// Event website URLs (/e/:slug) are unique across the platform
EventSchema.index({ 'site.slug': 1 }, { unique: true, partialFilterExpression: { 'site.slug': { $type: 'string', $gt: '' } } });

export const Event = mongoose.model('Event', EventSchema);