import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CalendarDays, Clock, MapPin, Ticket, Users, Mic2, Globe2, Mail, Link2, ChevronDown, Video, Eye, ArrowLeft, Tag } from 'lucide-react';
import { api } from '../api/client';
import { useEventContext } from '../context/EventContext';
import { useAuth } from '../context/AuthContext';
import { money } from '../lib/format';
import { mergeSite, SITE_SECTIONS, cheapestTier, tierCurrency } from '../tickets/designDefaults';
import { TicketArt } from '../tickets/TicketArt';
import './eventsite.css';

/* ── helpers ─────────────────────────────────────────── */

function useCountdown(target, live) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!live || !target) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [target, live]);
  if (!target) return null;
  const ms = new Date(target).getTime() - now;
  if (ms <= 0) return null;
  return { d: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, m: Math.floor(ms / 6e4) % 60, s: Math.floor(ms / 1000) % 60 };
}

function Countdown({ date, live }) {
  const c = useCountdown(date, live);
  if (!c) return null;
  return (
    <div className="es-cd" aria-label="Time until the event">
      {[['d', 'Days'], ['h', 'Hours'], ['m', 'Min'], ['s', 'Sec']].map(([k, l]) => (
        <div key={k}><b>{String(c[k]).padStart(2, '0')}</b><span>{l}</span></div>
      ))}
    </div>
  );
}

/** Readable text colour for buttons on the organizer's accent colour */
function onAccent(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#0b0b0f';
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.38 ? '#0b0b0f' : '#ffffff';
}

const placeOf = (ev) => (ev.mode === 'online' ? 'Online' : [ev.venue, ev.location].filter(Boolean).join(', '));
const fromPrice = (ev, tiers) => {
  const t = cheapestTier(ev, tiers);
  return t && Number(t.price) ? `From ${money(t.price, tierCurrency(t, ev))}` : 'Free entry';
};

/* ── the page (pure render — also used for the editor's live preview) ── */

export function SitePage({ event, embedded = false, preview = false, onBuy = () => {} }) {
  const s = mergeSite(event.site);
  const tiers = (event.ticketTypes || []).filter((t) => t.active !== false);
  const sections = s.sections.filter((x) => x.enabled && SITE_SECTIONS[x.key]);
  const hero = s.heroImage || event.image;
  const headline = s.headline || event.title || 'Your event';
  const sub = s.subheadline || event.tagline || '';
  const brand = event.ticketDesign?.logoText || event.organizer?.name || 'EventSphere';
  const ended = event.status === 'completed' || (event.endDate && new Date(event.endDate) < new Date());
  const cancelled = event.status === 'cancelled';
  const canBuy = !ended && !cancelled;

  const vars = { '--s-accent': s.accent, '--s-on-accent': onAccent(s.accent), '--s-hero': `url("${hero}")` };
  const cta = (
    <button type="button" className="es-s-btn" disabled={!canBuy} onClick={() => onBuy()}>
      <Ticket /> {cancelled ? 'Event cancelled' : ended ? 'Event ended' : s.ctaLabel || 'Get tickets'}
    </button>
  );

  const Section = {
    about: () => (
      <section id="about" className="es-s-sec">
        <div className="es-s-head"><span className="es-s-kicker">About</span><h2>What to expect</h2></div>
        <div className="es-s-about">
          <div className="es-s-prose">
            {(event.description || 'The organizer has not added a description yet.').split(/\n+/).map((p, i) => <p key={i}>{p}</p>)}
            {!!event.tags?.length && <div className="es-s-tags">{event.tags.map((t) => <span key={t}><Tag />{t}</span>)}</div>}
          </div>
          <ul className="es-s-facts">
            <li><CalendarDays /><div><b>{event.displayDate || 'Date TBA'}</b><span>{event.time}</span></div></li>
            <li>{event.mode === 'online' ? <Video /> : <MapPin />}<div><b>{event.mode === 'online' ? 'Online event' : event.venue || 'Venue TBA'}</b><span>{event.mode === 'online' ? 'Link sent to ticket holders' : event.location}</span></div></li>
            <li><Users /><div><b>{event.maxCapacity ? `${Math.max(0, event.maxCapacity - (event.attendeesCount || 0))} spots left` : 'Limited spots'}</b><span>{event.category}</span></div></li>
          </ul>
        </div>
      </section>
    ),
    tickets: () => (
      <section id="tickets" className="es-s-sec">
        <div className="es-s-head"><span className="es-s-kicker">Tickets</span><h2>Choose your ticket</h2></div>
        {tiers.length === 0 ? <p className="es-s-muted">Tickets are not on sale yet.</p> : (
          <div className="es-s-tiers">
            {tiers.map((t) => {
              const left = (t.quantity || 0) - (t.sold || 0);
              return (
                <article key={t._id || t.name} className="es-s-tier">
                  <div className="es-s-tier-art"><TicketArt event={event} tier={t} size="sm" holderName="Your name" /></div>
                  <div className="es-s-tier-body">
                    <div className="es-s-tier-top"><h3>{t.name}</h3><b>{t.price ? money(t.price, t.currency || event.currency) : 'Free'}</b></div>
                    {t.description && <p>{t.description}</p>}
                    <div className="es-s-tier-foot">
                      <span className={left <= 0 ? 'bad' : left <= 20 ? 'warn' : ''}>{left <= 0 ? 'Sold out' : left <= 20 ? `Only ${left} left` : 'Available'}</span>
                      <button type="button" className="es-s-btn es-s-btn-sm" disabled={!canBuy || left <= 0} onClick={() => onBuy(t)}>{left <= 0 ? 'Sold out' : 'Select'}</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {event.checkout?.refundPolicy && <p className="es-s-policy"><b>Refund policy:</b> {event.checkout.refundPolicy}</p>}
      </section>
    ),
    speakers: () => (event.speakers?.length ? (
      <section id="speakers" className="es-s-sec">
        <div className="es-s-head"><span className="es-s-kicker">Line-up</span><h2>Speakers & performers</h2></div>
        <div className="es-s-speakers">
          {event.speakers.map((p, i) => (
            <div key={i} className="es-s-speaker">
              {p.avatar ? <img src={p.avatar} alt="" loading="lazy" /> : <div className="es-s-ph"><Mic2 /></div>}
              <b>{p.name}</b><span>{p.title}</span>
            </div>
          ))}
        </div>
      </section>
    ) : null),
    agenda: () => (event.agenda?.length ? (
      <section id="agenda" className="es-s-sec">
        <div className="es-s-head"><span className="es-s-kicker">Schedule</span><h2>Agenda</h2></div>
        <ol className="es-s-agenda">
          {event.agenda.map((a, i) => <li key={i}><time>{a.time}</time><span>{a.title}</span></li>)}
        </ol>
      </section>
    ) : null),
    venue: () => (
      <section id="venue" className="es-s-sec">
        <div className="es-s-head"><span className="es-s-kicker">Getting there</span><h2>{event.mode === 'online' ? 'Join online' : 'Venue'}</h2></div>
        {event.mode === 'online' ? (
          <div className="es-s-card es-s-venue-online"><Video /><div><b>This is an online event</b><p className="es-s-muted">Ticket holders get the stream link in their EventSphere wallet and by email.</p></div></div>
        ) : (
          <div className="es-s-venue">
            <div className="es-s-card"><MapPin /><div><b>{event.venue || 'Venue TBA'}</b><p className="es-s-muted">{event.location}</p>{event.mode === 'hybrid' && <p className="es-s-muted">Also streamed online for remote ticket holders.</p>}</div></div>
            {embedded ? <div className="es-s-map es-s-map-ph"><MapPin /></div> : (
              <iframe className="es-s-map" title="Map" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${encodeURIComponent(placeOf(event))}&output=embed`} />
            )}
          </div>
        )}
      </section>
    ),
    gallery: () => (s.gallery?.length ? (
      <section id="gallery" className="es-s-sec">
        <div className="es-s-head"><span className="es-s-kicker">Moments</span><h2>Gallery</h2></div>
        <div className="es-s-gallery">{s.gallery.map((src, i) => <img key={i} src={src} alt="" loading="lazy" />)}</div>
      </section>
    ) : null),
    faq: () => (s.faqs?.length ? (
      <section id="faq" className="es-s-sec">
        <div className="es-s-head"><span className="es-s-kicker">Good to know</span><h2>FAQ</h2></div>
        <div className="es-s-faq">
          {s.faqs.map((f, i) => (
            <details key={i} open={i === 0}><summary>{f.q}<ChevronDown /></summary><p>{f.a}</p></details>
          ))}
        </div>
      </section>
    ) : null),
    organizer: () => (
      <section id="organizer" className="es-s-sec">
        <div className="es-s-head"><span className="es-s-kicker">Hosted by</span><h2>Organizer</h2></div>
        <div className="es-s-card es-s-org">
          {event.organizer?.avatar && <img src={event.organizer.avatar} alt="" />}
          <div className="min-w-0">
            <b>{event.organizer?.name || 'Event host'}</b>
            <span className="es-s-muted">{event.organizer?.role || 'Organizer'}</span>
            <div className="es-s-links">
              {s.contactEmail && <a href={`mailto:${s.contactEmail}`}><Mail />{s.contactEmail}</a>}
              {s.socials.website && <a href={s.socials.website} target="_blank" rel="noreferrer"><Globe2 />Website</a>}
              {s.socials.instagram && <a href={s.socials.instagram} target="_blank" rel="noreferrer"><Link2 />Instagram</a>}
              {s.socials.x && <a href={s.socials.x} target="_blank" rel="noreferrer"><Link2 />X</a>}
              {s.socials.linkedin && <a href={s.socials.linkedin} target="_blank" rel="noreferrer"><Link2 />LinkedIn</a>}
            </div>
          </div>
        </div>
      </section>
    ),
  };

  const facts = (
    <div className="es-s-chips">
      <span><CalendarDays />{event.displayDate || 'Date TBA'}</span>
      <span><Clock />{event.time}</span>
      <span>{event.mode === 'online' ? <Video /> : <MapPin />}{placeOf(event) || 'Venue TBA'}</span>
    </div>
  );

  let heroBlock;
  if (s.template === 'minimal') {
    heroBlock = (
      <header className="es-s-hero">
        <div className="es-s-hero-text">
          <span className="es-s-kicker">{event.category}</span>
          <h1>{headline}</h1>
          {sub && <p className="es-s-sub">{sub}</p>}
          {facts}
          <div className="es-s-hero-cta">{cta}<span className="es-s-from">{fromPrice(event, tiers)}</span></div>
          {s.showCountdown && <Countdown date={event.startDate} live={!embedded} />}
        </div>
        <div className="es-s-hero-img" />
      </header>
    );
  } else if (s.template === 'festival') {
    heroBlock = (
      <header className="es-s-hero">
        <div className="es-s-hero-text">
          <span className="es-s-kicker">{event.displayDate} · {event.location || placeOf(event)}</span>
          <h1>{headline}</h1>
          {sub && <p className="es-s-sub">{sub}</p>}
          <div className="es-s-hero-cta">{cta}<span className="es-s-from">{fromPrice(event, tiers)}</span></div>
          {s.showCountdown && <Countdown date={event.startDate} live={!embedded} />}
        </div>
        <div className="es-s-marquee" aria-hidden="true">
          <div>{Array.from({ length: 6 }).map((_, i) => <span key={i}>{event.title} ✦ {event.displayDate} ✦ {placeOf(event)} ✦ </span>)}</div>
        </div>
      </header>
    );
  } else if (s.template === 'conference') {
    heroBlock = (
      <header className="es-s-hero">
        <div className="es-s-hero-text">
          <span className="es-s-kicker">{event.category} · {event.mode === 'online' ? 'Online' : event.mode === 'hybrid' ? 'Hybrid' : 'In person'}</span>
          <h1>{headline}</h1>
          {sub && <p className="es-s-sub">{sub}</p>}
          {facts}
          <div className="es-s-hero-cta">{cta}<span className="es-s-from">{fromPrice(event, tiers)}</span></div>
          <div className="es-s-stats">
            <div><b>{event.speakers?.length || 0}</b><span>Speakers</span></div>
            <div><b>{event.agenda?.length || 0}</b><span>Sessions</span></div>
            <div><b>{event.maxCapacity || '—'}</b><span>Seats</span></div>
            {s.showCountdown && <Countdown date={event.startDate} live={!embedded} />}
          </div>
        </div>
      </header>
    );
  } else {
    heroBlock = (
      <header className="es-s-hero">
        <div className="es-s-hero-text">
          <span className="es-s-kicker">{event.category}</span>
          <h1>{headline}</h1>
          {sub && <p className="es-s-sub">{sub}</p>}
          {facts}
          <div className="es-s-hero-cta">{cta}<span className="es-s-from">{fromPrice(event, tiers)}</span></div>
          {s.showCountdown && <Countdown date={event.startDate} live={!embedded} />}
        </div>
      </header>
    );
  }

  return (
    <div className={`es-site es-site--${s.template} es-site--${s.mode} es-font--${s.font} ${embedded ? 'is-embedded' : ''}`} style={vars} data-es-true-color="">
      {preview && <div className="es-s-preview"><Eye /> Preview — only you can see this until the website is switched on and the event is published.</div>}
      <nav className="es-s-nav">
        <a className="es-s-brand" href="#top">{brand}</a>
        <div className="es-s-navlinks">
          {sections.map((x) => <a key={x.key} href={`#${x.key}`}>{SITE_SECTIONS[x.key].replace(' & map', '').replace(' & contact', '')}</a>)}
        </div>
        {cta}
      </nav>
      <div id="top">{heroBlock}</div>
      <main className="es-s-body">
        {sections.map((x) => <React.Fragment key={x.key}>{Section[x.key]?.()}</React.Fragment>)}
      </main>
      <footer className="es-s-footer">
        <span>© {new Date().getFullYear()} {event.organizer?.name || 'Event host'}</span>
        <span>Tickets by <Link to={embedded ? '#' : `/events/${event.id}`}>EventSphere</Link></span>
      </footer>
    </div>
  );
}

/* ── route: /e/:slug ─────────────────────────────────── */

export default function EventSite() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const { openCheckout, showToast } = useEventContext();
  const { isAuthenticated } = useAuth();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    setEvent(null);
    api.get(`/events/site/${slug}`).then((e) => {
      setEvent(e);
      document.title = `${e.site?.headline || e.title} · Tickets`;
      api.post(`/events/${e.id}/view`).catch(() => {});
    }).catch(setError);
  }, [slug]);

  const buy = useMemo(() => () => event && openCheckout(event, { returnTo: `/e/${slug}?checkout=1` }), [event, openCheckout, slug]);

  // back from sign-in with ?checkout=1 → open checkout straight away
  useEffect(() => {
    if (event && params.get('checkout') === '1' && isAuthenticated) {
      buy();
      setParams({}, { replace: true });
    }
    if (params.get('checkout') === 'cancelled') {
      showToast('Payment cancelled — your tickets were not booked.', 'info');
      setParams({}, { replace: true });
    }
  }, [event, params, isAuthenticated, buy, setParams, showToast]);

  if (error) {
    return (
      <div className="es-site es-site--minimal es-site--dark es-s-404" data-es-true-color="">
        <h1>Event website not found</h1>
        <p className="es-s-muted">The link may be wrong, or the organizer hasn't published this page yet.</p>
        <Link className="es-s-btn" to="/"><ArrowLeft /> Browse events</Link>
      </div>
    );
  }
  if (!event) return <div className="es-site es-site--dark es-s-loading" data-es-true-color=""><div className="es-s-spinner" /></div>;
  return <SitePage event={event} preview={event.preview} onBuy={buy} />;
}