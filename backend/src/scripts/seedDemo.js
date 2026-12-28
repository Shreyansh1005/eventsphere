/**
 * Demo data: admin, organizers, attendees, events with ticket types, ~60 days of orders and payments,
 * notifications and a pending payout — so every dashboard has something to show.
 *
 *   npm run seed:demo            → seeds the database in MONGODB_URI (wipes demo collections first!)
 *   npm run dev:demo             → in-memory DB + auto seed, nothing to install
 *
 * Demo logins (all portals):
 *   admin@eventsphere.app     / Admin@123456
 *   organizer@eventsphere.app / Organizer@123
 *   attendee@eventsphere.app  / Attendee@123
 */
import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { Payment } from '../models/Payment.js';
import { Payout } from '../models/Payout.js';
import { Notification, Announcement } from '../models/Notification.js';
import { getSettings } from '../models/Setting.js';
import { randomCode } from '../utils/http.js';
import { computeFees } from '../services/payments.js';

const U = (id, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;
const AV = (id) => U(id, 160);

const FIRST = ['Aisha', 'Omar', 'Lina', 'Yusuf', 'Sara', 'Khalid', 'Maya', 'Daniel', 'Priya', 'Noah', 'Hana', 'Leo', 'Zara', 'Ethan', 'Nora', 'Adam', 'Layla', 'Ryan', 'Mariam', 'Lucas', 'Fatima', 'Ali', 'Chloe', 'Sami', 'Iris', 'Tariq', 'Elena', 'Jonas', 'Reem', 'Mateo'];
const LAST = ['Rahman', 'Haddad', 'Chen', 'Patel', 'Garcia', 'Al-Sayed', 'Kim', 'Novak', 'Ibrahim', 'Rossi', 'Khan', 'Silva', 'Mahmoud', 'Weber', 'Costa'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const at = (daysFromNow, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, 0, 0, 0);
  return d;
};

const EVENTS = [
  { title: 'Global AI Summit 2026', category: 'Technology', tagline: 'Shaping the future of artificial intelligence & autonomous systems', image: U('photo-1540575467063-178a50c2df87'), start: 18, len: 2, time: '09:00 AM - 05:00 PM', location: 'San Francisco, CA', venue: 'Moscone Center, 747 Howard St', featured: true, org: 0,
    tickets: [['Early Bird', 199, 400, 'Limited first-release pricing'], ['General Admission', 299, 1800, 'All keynotes, expo & networking'], ['VIP All-Access', 699, 200, 'Front rows, VIP lounge, speaker dinner']],
    speakers: [['Dr. Elena Rostova', 'Chief AI Scientist, NeuralLab', AV('photo-1573496359142-b8d87734a5a2')], ['Marcus Vance', 'VP Robotics, Future Mobility', AV('photo-1500648767791-00dcc994a43e')], ['Sophia Chen', 'AI Ethics Lead & Author', AV('photo-1580489944761-15a19d654956')]],
    agenda: [['09:00 AM', 'Opening Keynote: Next-Gen Autonomous Architectures'], ['11:30 AM', 'Panel: AI Governance in the Enterprise'], ['02:00 PM', 'Workshop: Building Agentic Systems'], ['04:30 PM', 'Startup Pitch Competition']],
    description: 'Join 2,500+ AI leaders, researchers and builders for two days of keynotes, hands-on workshops and live demos of the systems defining the next decade.' },
  { title: 'Neon Horizon Music & Arts Festival', category: 'Music', tagline: 'An immersive 48-hour electronic & visual spectacle', image: U('photo-1470225620780-dba8ba36b745'), start: 33, len: 2, time: '06:00 PM - 02:00 AM', location: 'San Francisco, CA', venue: 'Pier 70 Waterfront Arena', featured: true, org: 1,
    tickets: [['Weekend Pass', 145, 3500, 'Both nights, all stages'], ['Night Pass', 85, 1200, 'Single night entry'], ['Backstage VIP', 390, 150, 'Artist lounge & fast-lane entry']],
    speakers: [['K3Lvin', 'Headlining Producer', AV('photo-1501196354995-cbb51c65aaea')], ['Aria Nova', 'Visual Light Sculptor', AV('photo-1534528741775-53994a69daeb')]],
    agenda: [['06:00 PM', 'Gates open & sunset ambient session'], ['08:30 PM', 'Main stage laser symphony'], ['11:00 PM', 'Headline set by K3Lvin']],
    description: 'Electronic soundscapes, 3D laser projection and interactive art installations across three stages on the waterfront.' },
  { title: 'Venture Builder & Founder Summit', category: 'Business', tagline: 'Scale your startup from seed to Series B and beyond', image: U('photo-1515187029135-18ee286d815b'), start: 9, len: 1, time: '08:30 AM - 06:00 PM', location: 'New York, NY', venue: 'Spring Studios, Tribeca', org: 0,
    tickets: [['Founder Pass', 199, 700, 'Sessions, office hours & mixer'], ['Investor Pass', 349, 150, 'Curated deal-flow lounge']],
    speakers: [['David Sterling', 'Managing Partner, Beacon Ventures', AV('photo-1560250097-0b93528c311a')], ['Rachel Adams', 'Founder & CEO, FinFlow', AV('photo-1573497019940-1c28c88b4f3e')]],
    agenda: [['08:30 AM', 'Founder breakfast'], ['10:00 AM', 'Masterclass: Raising in 2026'], ['01:30 PM', '1:1 VC office hours'], ['04:30 PM', 'Closing keynote & mixer']],
    description: 'A one-day summit connecting VCs, angels and ambitious founders — speed networking, pitch reviews and growth masterclasses.' },
  { title: 'Web Architecture & UX Design Expo', category: 'Workshops', tagline: 'Designing next-gen interfaces & responsive systems', image: U('photo-1531403009284-440f080d1e12'), start: 5, len: 2, time: '10:00 AM - 04:00 PM', location: 'Online', venue: 'Live stream & Discord lab', mode: 'online', org: 2,
    tickets: [['Free Live Pass', 0, 5000, 'Watch every session live'], ['Pro Workshop Seat', 49, 300, 'Hands-on labs + recordings']],
    speakers: [["Liam O'Connor", 'Design System Architect', AV('photo-1519085360753-af0119f7cbe7')], ['Maya Patel', 'Head of Product Design', AV('photo-1573496359142-b8d87734a5a2')]],
    agenda: [['10:00 AM', 'Modern design systems'], ['12:00 PM', 'Figma-to-code handoff'], ['02:30 PM', 'Motion & 3D in React']],
    description: 'Frontend design systems, micro-interactions, accessibility and motion — with live labs for Pro seats.' },
  { title: 'Artisan Culinary & Wine Tasting Gala', category: 'Food & Drink', tagline: 'Fine gastronomy & sommelier pairings', image: U('photo-1510812431401-41d2bd2722f3'), start: 24, len: 1, time: '07:00 PM - 11:00 PM', location: 'New York, NY', venue: 'The Glasshouse NYC', org: 1,
    tickets: [['Gala Seat', 185, 320, '6-course dinner & pairings'], ['Chef’s Table', 420, 40, 'Kitchen-side seating with the chefs']],
    speakers: [['Chef Jean-Luc Dubois', '3-Star Michelin Executive Chef', AV('photo-1577219491135-ce391730fb2c')], ['Isabella Rossi', 'Master Sommelier', AV('photo-1580489944761-15a19d654956')]],
    agenda: [['07:00 PM', 'Champagne reception'], ['08:00 PM', '6-course dinner & tasting'], ['10:00 PM', 'Live jazz & desserts']],
    description: 'A six-course tasting menu by Michelin-starred chefs with rare vintage pairings and live jazz.' },
  { title: 'Contemporary Digital Art Showcase', category: 'Art & Culture', tagline: 'Generative art, 3D sculpture & the digital canvas', image: U('photo-1561214115-f2f134cc4912'), start: 41, len: 3, time: '11:00 AM - 08:00 PM', location: 'San Francisco, CA', venue: 'SF MoMA Modern Wing', org: 2,
    tickets: [['Gallery Entry', 45, 1500, 'Timed entry, all galleries'], ['Night at the Museum', 95, 300, 'After-hours projection party']],
    speakers: [['Xavier Thorne', 'Generative Artist', AV('photo-1507003211169-0a1dd7228f2d')], ['Chloe Bennett', 'AR Curator', AV('photo-1517841905240-472988babdf9')]],
    agenda: [['11:00 AM', 'AR walkthrough'], ['02:00 PM', 'Artist panel: code as art'], ['06:00 PM', 'Projection mapping night']],
    description: 'Ultra-resolution LED canvases, AR projections and generative works from leading digital artists.' },
  { title: 'Riyadh Digital Transformation Forum', category: 'Business', tagline: 'Cloud, AI and automation for the region’s enterprises', image: U('photo-1505373877841-8d25f7d46678'), start: 14, len: 1, time: '09:00 AM - 05:00 PM', location: 'Riyadh, KSA', venue: 'Riyadh Front Exhibition Centre', featured: true, org: 0,
    tickets: [['Delegate', 120, 900, 'Conference & expo'], ['Executive', 450, 120, 'Executive roundtables & lunch']],
    speakers: [['Hana Al-Mutairi', 'CIO, Gulf Logistics', AV('photo-1494790108377-be9c29b29330')], ['Omar Haddad', 'Partner, Digital Practice', AV('photo-1472099645785-5658abf4ff4e')]],
    agenda: [['09:00 AM', 'Vision 2030 & the digital enterprise'], ['11:00 AM', 'Panel: AI in operations'], ['02:00 PM', 'Workshops & demos']],
    description: 'Enterprise leaders share playbooks for cloud, data, AI and automation programmes across the Gulf.' },
  { title: 'Product Leadership Workshop', category: 'Workshops', tagline: 'From roadmap to outcomes — a hands-on intensive', image: U('photo-1552664730-d307ca884978'), start: -12, len: 1, time: '10:00 AM - 04:00 PM', location: 'London, UK', venue: 'The Hoxton, Shoreditch', org: 2, status: 'completed',
    tickets: [['Workshop Seat', 220, 60, 'Full-day intensive']],
    speakers: [['Nora Weber', 'VP Product, Loop', AV('photo-1544005313-94ddf0286df2')]],
    agenda: [['10:00 AM', 'Outcome-based roadmaps'], ['01:00 PM', 'Discovery sprints']],
    description: 'A small-group intensive for product leaders on outcome-driven roadmaps and discovery.' },
  { title: 'Startup Pitch Night', category: 'Business', tagline: 'Ten founders. Five minutes each. One winner.', image: U('photo-1475721027785-f74eccf877e2'), start: 52, len: 1, time: '06:30 PM - 09:30 PM', location: 'Dubai, UAE', venue: 'Area 2071, Emirates Towers', org: 0, status: 'draft',
    tickets: [['Audience', 0, 250, 'Free entry'], ['Investor Table', 150, 20, 'Reserved table & deal sheet']],
    agenda: [['06:30 PM', 'Doors & networking'], ['07:15 PM', 'Pitches'], ['09:00 PM', 'Winner announced']],
    description: 'Ten early-stage founders pitch to a panel of regional investors.' },
  { title: 'Jazz Under the Stars', category: 'Music', tagline: 'An open-air evening of modern jazz', image: U('photo-1415201364774-f6f0bb35f28f'), start: 27, len: 1, time: '07:30 PM - 11:00 PM', location: 'Lisbon, PT', venue: 'Jardim da Estrela', org: 1, moderation: 'pending',
    tickets: [['Lawn', 35, 600, 'Bring a blanket'], ['Terrace Table', 120, 40, 'Table for two with wine']],
    description: 'Modern jazz quartets under the open sky in one of Lisbon’s most beautiful gardens.' },
];

export async function seedDemo({ onlyIfEmpty = false } = {}) {
  if (onlyIfEmpty && (await User.countDocuments()) > 0) return;
  console.log('Seeding demo data…');
  await Promise.all([User, Event, Registration, Payment, Payout, Notification, Announcement].map((m) => m.deleteMany({})));
  const settings = await getSettings();

  const admin = await User.create({ name: 'Platform Admin', email: 'admin@eventsphere.app', password: 'Admin@123456', role: 'admin', avatar: AV('photo-1560250097-0b93528c311a') });
  const organizers = await User.create([
    { name: 'Alex Rivera', email: 'organizer@eventsphere.app', password: 'Organizer@123', role: 'organizer', company: 'TechSphere Foundation', avatar: AV('photo-1534528741775-53994a69daeb'), bio: 'We run technology and business summits across three continents.' },
    { name: 'Sonia Vibe', email: 'sonic@eventsphere.app', password: 'Organizer@123', role: 'organizer', company: 'Sonic Vibe Collective', avatar: AV('photo-1507003211169-0a1dd7228f2d') },
    { name: 'Grace Lin', email: 'design@eventsphere.app', password: 'Organizer@123', role: 'organizer', company: 'Design Guild Global', avatar: AV('photo-1494790108377-be9c29b29330') },
  ]);
  const demoAttendee = await User.create({ name: 'Jordan Blake', email: 'attendee@eventsphere.app', password: 'Attendee@123', role: 'attendee', avatar: AV('photo-1500648767791-00dcc994a43e') });
  const hash = await bcrypt.hash('Attendee@123', 10);
  const attendeeDocs = [];
  for (let i = 0; i < 46; i++) {
    const name = `${pick(FIRST)} ${pick(LAST)}`;
    const created = new Date(Date.now() - rnd(0, 75) * 864e5);
    attendeeDocs.push({ name, email: `${name.toLowerCase().replace(/[^a-z]/g, '.')}.${i}@example.com`, password: hash, role: 'attendee', createdAt: created, updatedAt: created });
  }
  // insertMany skips the save hook, so passwords are pre-hashed above
  const attendees = [demoAttendee, ...(await User.insertMany(attendeeDocs, { timestamps: false }))];

  // A few events ship with an organizer-built website + custom ticket design
  const DESIGNS = {
    'Global AI Summit 2026': {
      site: { enabled: true, slug: 'ai-summit-2026', template: 'conference', mode: 'dark', accent: '#5b8cff', font: 'sans', ctaLabel: 'Book your pass',
        faqs: [{ q: 'Is there a livestream?', a: 'Keynotes are streamed for pass holders. Workshops are in person only.' }, { q: 'Can I transfer my ticket?', a: 'Yes — email us up to 48 hours before the event.' }],
        sections: ['about', 'tickets', 'speakers', 'agenda', 'venue', 'faq', 'organizer'].map((key) => ({ key, enabled: true })) },
      ticketDesign: { layout: 'pass', theme: 'dark', accent: '#5b8cff', accent2: '#a46bff', pattern: 'grid', logoText: 'AI·26', show: { orderNumber: true } },
      checkout: { feeMode: 'pass', collectPhone: true, refundPolicy: 'Full refund up to 14 days before the event. 50% after that.', confirmationMessage: 'See you in San Francisco! Bring a photo ID to collect your badge.' },
      tiers: ['#5b8cff', '#a46bff', '#f7c65f'],
    },
    'Neon Horizon Music & Arts Festival': {
      site: { enabled: true, slug: 'neon-horizon', template: 'festival', mode: 'dark', accent: '#ff3ea5', font: 'display', ctaLabel: 'Grab wristbands',
        gallery: ['https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=900&q=80', 'https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=900&q=80', 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=900&q=80'],
        sections: ['tickets', 'about', 'gallery', 'speakers', 'agenda', 'venue', 'faq', 'organizer'].map((key) => ({ key, enabled: !['faq'].includes(key) })) },
      ticketDesign: { layout: 'festival', theme: 'dark', accent: '#ff3ea5', accent2: '#00e5ff', pattern: 'rays', logoText: 'NEON', footerNote: 'Wristband exchange at Gate A from 4 PM' },
      checkout: { feeMode: 'absorb', refundPolicy: 'Festival passes are non-refundable but can be resold.' },
      tiers: ['#00e5ff', '#ff3ea5', '#ffe14d'],
    },
    'Riyadh Digital Transformation Forum': {
      site: { enabled: true, slug: 'riyadh-dx-forum', template: 'minimal', mode: 'light', accent: '#0f8a5f', font: 'serif', ctaLabel: 'Register now' },
      ticketDesign: { layout: 'minimal', theme: 'light', accent: '#0f8a5f', accent2: '#c9a227', pattern: 'waves', logoText: 'RDTF' },
      checkout: { methods: ['card', 'mada', 'apple_pay'], collectPhone: true },
      tiers: ['#0f8a5f', '#c9a227'],
    },
  };

  const events = [];
  for (const e of EVENTS) {
    const design = DESIGNS[e.title] || {};
    const org = organizers[e.org];
    const first = e.time.split('-')[0];
    const startDate = at(e.start, (parseInt(first, 10) % 12) + (first.includes('PM') ? 12 : 0));
    const endDate = new Date(startDate.getTime() + (e.len > 1 ? (e.len - 1) * 24 + 8 : 4) * 3600e3);
    events.push(
      await Event.create({
        title: e.title, category: e.category, tagline: e.tagline, description: e.description, image: e.image,
        startDate, endDate, time: e.time, location: e.location, venue: e.venue, mode: e.mode || 'in_person',
        currency: settings.currency, isFeatured: !!e.featured, isTrending: !!e.featured,
        status: e.status || 'published', moderation: e.moderation || 'approved',
        views: rnd(800, 9000),
        createdBy: org._id,
        organizer: { name: org.company, avatar: org.avatar, role: 'Organizer' },
        ticketTypes: e.tickets.map(([name, price, quantity, description], i) => ({ name, price, quantity: Math.max(20, Math.round(quantity / 8)), description, maxPerOrder: 10, color: design.tiers?.[i] || '' })),
        ...(design.site ? { site: design.site, ticketDesign: design.ticketDesign, checkout: design.checkout } : {}),
        speakers: (e.speakers || []).map(([name, title, avatar]) => ({ name, title, avatar })),
        agenda: (e.agenda || []).map(([time, title]) => ({ time, title })),
        createdAt: at(-rnd(40, 70)),
      })
    );
  }

  // Orders spread over the past 60 days
  const sellable = events.filter((e) => e.status !== 'draft' && e.moderation === 'approved');
  const methods = ['card', 'card', 'card', 'apple_pay', 'google_pay', 'card'];
  const regs = [];
  const pays = [];
  for (const ev of sellable) {
    const orders = rnd(40, 75);
    for (let i = 0; i < orders; i++) {
      const buyer = i === 0 && ['Global AI Summit 2026', 'Web Architecture & UX Design Expo', 'Product Leadership Workshop', 'Artisan Culinary & Wine Tasting Gala'].includes(ev.title) ? demoAttendee : pick(attendees);
      const tt = ev.ticketTypes[Math.random() < 0.65 ? 0 : rnd(0, ev.ticketTypes.length - 1)];
      const qty = Math.random() < 0.7 ? 1 : rnd(2, 4);
      if (tt.sold + qty > tt.quantity) continue;
      tt.sold += qty;
      // simulate a few hundred extra historical sales so dashboards feel real
      const daysBack = ev.title === 'Product Leadership Workshop' ? rnd(14, 60) : Math.floor(Math.pow(Math.random(), 1.6) * 60);
      const when = new Date(Date.now() - daysBack * 864e5 - rnd(0, 86_000) * 1000);
      const subtotal = tt.price * qty;
      const { platformFee } = computeFees(subtotal, settings);
      const status = Math.random() < 0.04 && subtotal > 0 ? 'refunded' : 'confirmed';
      if (status === 'refunded') tt.sold -= qty;
      const reg = new Registration({
        orderNumber: `ORD-2026-${randomCode(6)}`,
        event: ev._id, eventPublicId: ev.publicId, organizer: ev.createdBy, user: buyer._id,
        buyerName: buyer.name, buyerEmail: buyer.email,
        items: [{ ticketTypeId: tt._id, name: tt.name, price: tt.price, qty }],
        tickets: Array.from({ length: qty }, (_, k) => ({
          code: `ES-${randomCode(4)}-${randomCode(4)}`, ticketTypeId: tt._id, ticketTypeName: tt.name, price: tt.price,
          holderName: k === 0 ? buyer.name : `${pick(FIRST)} ${pick(LAST)}`, holderEmail: buyer.email,
          checkedIn: ev.status === 'completed' ? Math.random() < 0.86 : false,
          checkedInAt: ev.status === 'completed' ? ev.startDate : undefined,
        })),
        quantity: qty, subtotal, fees: 0, total: subtotal, currency: ev.currency, status, confirmedAt: when,
        createdAt: when, updatedAt: when,
      });
      const pay = new Payment({
        reference: `PAY-${randomCode(10)}`, registration: reg._id, event: ev._id, user: buyer._id, organizer: ev.createdBy,
        amount: subtotal, platformFee: subtotal ? platformFee : 0, organizerNet: subtotal ? Math.round((subtotal - platformFee) * 100) / 100 : 0,
        currency: ev.currency, method: subtotal ? pick(methods) : 'free', provider: subtotal ? 'simulated' : 'none',
        cardBrand: subtotal ? pick(['Visa', 'Mastercard', 'Amex']) : undefined, cardLast4: subtotal ? String(rnd(1000, 9999)) : undefined,
        status: status === 'refunded' ? 'refunded' : 'paid', paidAt: when, refundedAt: status === 'refunded' ? new Date(when.getTime() + 2 * 864e5) : undefined,
        createdAt: when, updatedAt: when,
      });
      reg.payment = pay._id;
      regs.push(reg);
      pays.push(pay);
    }
    ev.syncSummary();
    await ev.save();
  }
  await Registration.insertMany(regs, { timestamps: false });
  await Payment.insertMany(pays, { timestamps: false });

  demoAttendee.bookmarks = [events[1].publicId, events[5].publicId];
  await demoAttendee.save();

  await Payout.create([
    { organizer: organizers[0]._id, amount: 2500, currency: settings.currency, status: 'paid', processedBy: admin._id, processedAt: at(-10), accountDetails: 'IBAN •••• 4421' },
    { organizer: organizers[0]._id, amount: 1800, currency: settings.currency, status: 'requested', accountDetails: 'IBAN •••• 4421' },
    { organizer: organizers[1]._id, amount: 1200, currency: settings.currency, status: 'requested', accountDetails: 'IBAN •••• 9012' },
  ]);

  const note = (user, type, title, message, link, daysBack = 0, read = false) => ({ user, type, title, message, link, read, createdAt: at(-daysBack, 9 + rnd(0, 8)) });
  await Notification.insertMany([
    note(demoAttendee._id, 'reminder', `Coming up: ${events[3].title}`, 'Your live pass is ready. Join from your tickets page.', '/me/tickets', 0),
    note(demoAttendee._id, 'registration', `You're going to ${events[0].title}!`, 'Your tickets are confirmed.', '/me/tickets', 3),
    note(demoAttendee._id, 'broadcast', 'New: Riyadh Digital Transformation Forum', 'Executive passes are now on sale.', `/events/${events[6].publicId}`, 5, true),
    note(organizers[0]._id, 'sale', `New registration · ${events[0].title}`, 'Aisha Rahman booked 2 ticket(s).', `/organizer/events/${events[0].publicId}?tab=orders`, 0),
    note(organizers[0]._id, 'payout', 'Payout paid', `${settings.currency} 2,500.00 has been sent to your bank.`, '/organizer/payouts', 10, true),
    note(organizers[0]._id, 'system', 'Tip: add a VIP tier', 'Events with 3+ ticket types earn 22% more on average.', '/organizer/events', 6, true),
    note(admin._id, 'payout', 'Payout requested', `${organizers[1].name} requested ${settings.currency} 1,200.00.`, '/admin/payouts', 1),
    note(admin._id, 'moderation', 'Event awaiting approval', `${events[9].title} by ${organizers[1].company}`, '/admin/events?moderation=pending', 2),
  ]);
  await Announcement.create({ title: 'Welcome to EventSphere 2.0', message: 'Dashboards, wallet tickets and instant notifications are live.', audience: 'all', recipients: attendees.length + organizers.length, sentBy: admin._id, sentByRole: 'admin' });

  console.log(`Seeded ${attendees.length + organizers.length + 1} users, ${events.length} events, ${regs.length} orders.`);
  console.log('Demo logins → admin@eventsphere.app / Admin@123456 · organizer@eventsphere.app / Organizer@123 · attendee@eventsphere.app / Attendee@123');
}

// Run directly: npm run seed:demo
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { connectDB, disconnectDB } = await import('../config/db.js');
  await connectDB(process.env.MONGODB_URI);
  await seedDemo();
  await disconnectDB();
  process.exit(0);
}