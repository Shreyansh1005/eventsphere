import React, { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Ticket, CalendarRange, ShieldCheck, MapPin, Clock, Users, Compass, CreditCard, ScanLine, Sparkles, Heart, Cpu, Music2, Briefcase, Hammer, UtensilsCrossed, Palette } from 'lucide-react';
import { useEventContext } from '../context/EventContext';
import { useAuth } from '../context/AuthContext';
import { money, compact } from '../lib/format';
import { useReveal, useTilt, useSpotlight, useCountdown, sparkBurst } from './effects';

/* ───────────── On-sale ticker: upcoming events as photo chips ───────────── */
export function Marquee({ events }) {
  const items = [...events]
    .filter((e) => e.status !== 'completed')
    .sort((a, b) => new Date(a.startDate || 0) - new Date(b.startDate || 0))
    .slice(0, 12);
  if (!items.length) return null;
  const track = (key) => (
    <div className="hm-tick-track" aria-hidden={key !== 'a'}>
      {items.map((e) => (
        <Link key={`${key}-${e.id}`} to={`/events/${e.id}`} className="hm-tick-chip" tabIndex={key === 'a' ? 0 : -1}>
          <img src={e.image} alt="" loading="lazy" />
          <span className="hm-tick-text">
            <b>{e.title}</b>
            <span>{e.displayDate}{e.location ? ` · ${(e.location || '').split(',')[0]}` : ''}</span>
          </span>
          <em>{e.isFree || !e.price ? 'Free' : `From ${money(e.price, e.priceCurrency || e.currency)}`}</em>
        </Link>
      ))}
    </div>
  );
  return (
    <section className="hm-tick" aria-label="Upcoming events on sale">
      <div className="hm-tick-label"><span className="hm-tick-dot" />On sale now</div>
      <div className="hm-tick-viewport">
        <div className="hm-tick-row">{track('a')}{track('b')}</div>
      </div>
    </section>
  );
}

/* ───────────── Platform numbers as four clean cards ───────────── */
const STAT_ICONS = [CalendarRange, Ticket, MapPin, Users];
export function StageStats({ stats, Counter }) {
  const ref = useReveal([stats.events]);
  const cards = [
    ['Live events', stats.events, 'on the calendar right now'],
    ['Tickets issued', stats.attendees, 'and counting, every day'],
    ['Cities', stats.cities, stats.cityNames?.length ? `${stats.cityNames.slice(0, 2).join(', ')}${stats.cities > 2 ? ' & more' : ''}` : 'in person and online'],
    ['Hosts', stats.hosts, 'organizers selling with us'],
  ];
  return (
    <section id="features" className="hm-numbers" ref={ref}>
      <div className="hm-numbers-grid">
        {cards.map(([label, value, note], i) => {
          const Icon = STAT_ICONS[i];
          return (
            <div key={label} className="hm-num" data-reveal style={{ '--i': i }}>
              <span className="hm-num-icon"><Icon /></span>
              <b><Counter value={value} /></b>
              <span className="hm-num-label">{label}</span>
              <span className="hm-num-note">{note}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ───────────── Headliner: next big event with a live countdown ───────────── */
function Unit({ v, l }) {
  const s = String(v).padStart(2, '0');
  return (
    <div className="hm-cd-unit">
      <span className="hm-cd-num" key={s}>{s}</span>
      <span className="hm-cd-label">{l}</span>
    </div>
  );
}

export function Headliner({ events }) {
  const { openCheckout, setActiveModalEvent } = useEventContext();
  const ev = useMemo(() => {
    const now = Date.now();
    const upcoming = events.filter((e) => e.startDate && new Date(e.startDate).getTime() > now);
    return upcoming.find((e) => e.isFeatured) || upcoming[0] || events[0];
  }, [events]);
  const t = useCountdown(ev?.startDate);
  const tilt = useTilt(8);
  const reveal = useReveal([ev?.id]);
  const btn = useRef(null);
  if (!ev) return null;
  const fill = ev.maxCapacity ? Math.min(100, Math.round((ev.attendeesCount / ev.maxCapacity) * 100)) : 0;

  return (
    <section className="hm-headliner" ref={reveal}>
      <p className="hm-kicker" data-reveal><span>06</span><i />Tonight's headliner</p>
      <div className="hm-hl-grid">
        <div className="hm-hl-poster" ref={tilt} data-reveal style={{ '--i': 1 }} onClick={() => setActiveModalEvent(ev)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setActiveModalEvent(ev)}>
          <div className="hm-hl-img" style={{ backgroundImage: `url('${ev.image}')` }} />
          <div className="hm-hl-glare" />
          <div className="hm-hl-poster-copy">
            <span className="hm-hl-badge">{ev.category}</span>
            <strong>{ev.title}</strong>
            <span>{ev.organizer?.name}</span>
          </div>
          <div className="hm-hl-holo" aria-hidden="true">ADMIT ONE · {ev.displayDate} · ADMIT ONE · {ev.displayDate} ·</div>
        </div>

        <div className="hm-hl-info">
          <h2 className="hm-title hm-title--sm" data-reveal style={{ '--i': 2 }}>{ev.title}</h2>
          <p className="hm-lead" data-reveal style={{ '--i': 3 }}>{ev.tagline}</p>
          <div className="hm-hl-meta" data-reveal style={{ '--i': 4 }}>
            <span><Clock /> {ev.displayDate} · {ev.time}</span>
            <span><MapPin /> {ev.venue}, {ev.location}</span>
            <span><Users /> {compact(ev.attendeesCount)} going · {fill}% sold</span>
          </div>
          <div className="hm-countdown" data-reveal style={{ '--i': 5 }} aria-label="Time until doors open">
            <Unit v={t.d} l="Days" /><i>:</i><Unit v={t.h} l="Hours" /><i>:</i><Unit v={t.m} l="Min" /><i>:</i><Unit v={t.s} l="Sec" />
          </div>
          <div className="hm-hl-bar" data-reveal style={{ '--i': 6 }}><span style={{ '--w': `${fill}%` }} /></div>
          <div className="hm-actions" data-reveal style={{ '--i': 7 }}>
            <button ref={btn} className="hm-btn hm-btn--gold" onClick={() => { sparkBurst(btn.current); openCheckout(ev); }}>
              <Ticket /> {ev.isFree ? 'Register free' : `Get tickets · from ${money(ev.price, ev.priceCurrency || ev.currency)}`}
            </button>
            <Link to={`/events/${ev.id}`} className="hm-btn">Full line-up <ArrowRight /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────── Browse by category: photo tiles ───────────── */
const CAT_ICONS = { Technology: Cpu, Music: Music2, Business: Briefcase, Workshops: Hammer, 'Food & Drink': UtensilsCrossed, 'Art & Culture': Palette };
export function Lineup({ events, onPick }) {
  const ref = useReveal([events.length]);
  const cats = useMemo(() => {
    const now = Date.now();
    const map = new Map();
    for (const e of events) {
      const c = map.get(e.category) || { name: e.category, count: 0, next: null, image: e.image };
      c.count += 1;
      const t = new Date(e.startDate || 0).getTime();
      const upcoming = t >= now - 6 * 3600e3;
      if (upcoming && (!c.next || t < new Date(c.next.startDate).getTime())) c.next = e;
      map.set(e.category, c);
    }
    return [...map.values()].map((c) => ({ ...c, image: c.next?.image || c.image })).sort((a, b) => b.count - a.count);
  }, [events]);
  if (!cats.length) return null;
  return (
    <section className="hm-cats" ref={ref}>
      <div className="hm-cats-head">
        <div data-reveal>
          <p className="hm-kicker"><span>07</span><i />Browse by category</p>
          <h2 className="hm-title hm-title--sm">Pick your <em>scene</em>.</h2>
        </div>
        <a href="#event-grid-section" className="hm-inline" data-reveal style={{ '--i': 1 }} onClick={() => onPick('All')}>See all events <ArrowRight /></a>
      </div>
      <ul className={`hm-cats-grid hm-cats-grid--${Math.min(cats.length, 6)}`}>
        {cats.map((c, i) => {
          const Icon = CAT_ICONS[c.name] || Sparkles;
          return (
            <li key={c.name} data-reveal style={{ '--i': i }} className={i === 0 ? 'is-feature' : ''}>
              <a href="#event-grid-section" className="hm-cat" data-es-true-color="" onClick={() => onPick(c.name)}>
                <img src={c.image} alt="" loading="lazy" />
                <span className="hm-cat-shade" />
                <span className="hm-cat-top">
                  <span className="hm-cat-icon"><Icon /></span>
                  <span className="hm-cat-count">{c.count} {c.count === 1 ? 'event' : 'events'}</span>
                </span>
                <span className="hm-cat-bottom">
                  <span className="hm-cat-name">{c.name}</span>
                  {c.next ? <span className="hm-cat-next">Next: {c.next.title} · {c.next.displayDate}</span> : <span className="hm-cat-next">See past events</span>}
                </span>
                <span className="hm-cat-go"><ArrowUpRight /></span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ───────────── The journey: how a night unfolds (line draws as you scroll) ───────────── */
const STEPS = [
  { icon: Compass, t: 'Discover', d: 'Browse a living calendar of events near you or online.' },
  { icon: CreditCard, t: 'Book', d: 'Pick a tier, pay in seconds — card, Apple Pay or Google Pay.' },
  { icon: Ticket, t: 'Hold', d: 'Your ticket lands in your wallet with a QR code.' },
  { icon: ScanLine, t: 'Arrive', d: 'One scan at the door and you are in.' },
  { icon: Heart, t: 'Relive', d: 'Updates, photos and your next invite — all in one place.' },
];
export function Journey() {
  const ref = useReveal([]);
  return (
    <section className="hm-journey" ref={ref}>
      <p className="hm-kicker hm-kicker--center" data-reveal><span>09</span><i />The night, start to finish</p>
      <h2 className="hm-title hm-title--sm hm-center" data-reveal style={{ '--i': 1 }}>From first click to <em>final encore</em>.</h2>
      <ol className="hm-steps" data-reveal style={{ '--i': 2 }}>
        {STEPS.map((s, i) => (
          <li key={s.t} style={{ '--i': i }}>
            <span className="hm-step-icon"><s.icon /></span>
            <b><small>0{i + 1}</small>{s.t}</b>
            <span>{s.d}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ───────────── Portal cards with 3D tilt and a rotating glow edge ───────────── */
function PortalCard({ p }) {
  const ref = useTilt(12);
  return (
    <Link ref={ref} to={p.to} className={`hm-portal ${p.hot ? 'is-hot' : ''}`} data-reveal style={{ '--i': p.i }}>
      <span className="hm-portal-edge" aria-hidden="true" />
      <span className="hm-portal-icon"><p.icon /></span>
      <b>{p.t}</b>
      <span>{p.d}</span>
      <em>{p.cta} <ArrowRight /></em>
    </Link>
  );
}

export function Portals() {
  const ref = useReveal([]);
  return (
    <section className="hm-portals" ref={ref}>
      <p className="hm-kicker hm-kicker--center" data-reveal><span>10</span><i />Three portals · one stage</p>
      <h2 className="hm-title hm-title--sm hm-center" data-reveal style={{ '--i': 1 }}>Pick your <em>side of the stage</em>.</h2>
      <div className="hm-portal-grid">
        {[
          { i: 2, icon: Ticket, t: 'Attendee', d: 'Wallet tickets, QR check-in, saved events and reminders.', to: '/signup', cta: 'Start attending' },
          { i: 3, icon: CalendarRange, t: 'Organizer', d: 'Create events, sell tiers, check guests in and get paid out.', to: '/signup?portal=organizer', cta: 'Start hosting', hot: true },
          { i: 4, icon: ShieldCheck, t: 'Admin', d: 'Moderate events, manage users, payments and broadcasts.', to: '/login?portal=admin', cta: 'Admin sign in' },
        ].map((p) => <PortalCard key={p.t} p={p} />)}
      </div>
    </section>
  );
}

/* ───────────── Curtain call: closing CTA under a pointer spotlight ───────────── */
export function CurtainCall() {
  const spot = useSpotlight();
  const reveal = useReveal([]);
  const btn = useRef(null);
  const { isAuthenticated } = useAuth();
  return (
    <section className="hm-curtain" ref={(el) => { spot.current = el; reveal.current = el; }}>
      <div className="hm-curtain-drape hm-curtain-drape--l" aria-hidden="true" />
      <div className="hm-curtain-drape hm-curtain-drape--r" aria-hidden="true" />
      <div className="hm-curtain-inner">
        <p className="hm-kicker hm-kicker--center" data-reveal><span>11</span><i />Curtain call</p>
        <h2 className="hm-curtain-title" data-reveal style={{ '--i': 1 }}>Your audience<br />is <em>waiting</em>.</h2>
        <div className="hm-actions hm-actions--center" data-reveal style={{ '--i': 2 }}>
          <Link ref={btn} to={isAuthenticated ? '/organizer/events/new' : '/signup?portal=organizer'} className="hm-btn hm-btn--gold hm-btn--xl" onMouseEnter={() => sparkBurst(btn.current, 10)}>
            <Sparkles /> Put your event on stage
          </Link>
          <a href="#event-grid-section" className="hm-btn hm-btn--xl">Find tickets</a>
        </div>
      </div>
    </section>
  );
}