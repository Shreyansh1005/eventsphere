import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Calendar, Clock, MapPin, Ticket, Share2, Bookmark, Users, Check, ArrowLeft, Video, Globe2 } from 'lucide-react';
import { api } from '../../api/client';
import { useEventContext } from '../../context/EventContext';
import { useAuth } from '../../context/AuthContext';
import { Header } from '../../components/Header';
import { money, daysUntil } from '../../lib/format';
import { GoldOrb } from '../../three/GoldOrb';
import { EmptyState, Skeleton } from '../../portal/ui';

export default function EventPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { events, rsvps, bookmarks, toggleBookmark, openCheckout, showToast } = useEventContext();
  const { isAuthenticated } = useAuth();
  const [ev, setEv] = useState(() => events.find((e) => e.id === id) || null);
  const [error, setError] = useState(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    api.get(`/events/${id}`).then(setEv).catch((err) => !ev && setError(err));
    api.post(`/events/${id}/view`).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Return from sign-in with ?checkout=1 → open checkout straight away
  useEffect(() => {
    if (ev && params.get('checkout') === '1' && isAuthenticated) {
      openCheckout(ev);
      setParams({}, { replace: true });
    }
    if (params.get('checkout') === 'cancelled') {
      showToast('Payment cancelled — your tickets were not booked.', 'info');
      setParams({}, { replace: true });
    }
  }, [ev, params, isAuthenticated, openCheckout, setParams, showToast]);

  if (error) {
    return (
      <div className="ps-shell pt-28 px-4">
        <Header solid />
        <EmptyState title="Event not found" action={<Link to="/" className="ps-btn ps-btn-gold">Back to events</Link>}>It may have been unpublished or the link is wrong.</EmptyState>
      </div>
    );
  }
  if (!ev) return <div className="ps-shell pt-28 px-6"><Header solid /><Skeleton className="h-[60vh] max-w-6xl mx-auto" /></div>;

  const going = rsvps.includes(ev.id);
  const saved = bookmarks.includes(ev.id);
  const fill = ev.maxCapacity ? ev.attendeesCount / ev.maxCapacity : 0;
  const d = daysUntil(ev.startDate);
  const ended = ev.status === 'completed' || (ev.endDate && new Date(ev.endDate) < new Date());
  const tiers = (ev.ticketTypes || []).filter((t) => t.active !== false);

  const cta = going ? (
    <Link to="/me/tickets" className="ps-btn w-full !h-12" style={{ color: 'var(--ps-ok)', borderColor: 'rgba(95,208,138,.4)' }}><Check /> You're going · view tickets</Link>
  ) : (
    <button className="ps-btn ps-btn-gold w-full !h-12 !text-[14px]" disabled={ended || ev.status === 'cancelled'} onClick={() => openCheckout(ev)}>
      <Ticket /> {ev.status === 'cancelled' ? 'Event cancelled' : ended ? 'Event ended' : ev.isFree ? 'Register free' : 'Get tickets'}
    </button>
  );

  return (
    <div className="ps-shell">
      <Header solid />
      <section className="relative pt-[4.25rem] overflow-hidden">
        <div className="absolute inset-0 bg-cover bg-center scale-105 blur-[2px] opacity-40" style={{ backgroundImage: `url('${ev.image}')` }} />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-[#050403]/85 to-[#050403]" />
        <div className="absolute inset-y-0 right-0 w-1/2 hidden lg:block opacity-80"><GoldOrb className="w-full h-full" fill={fill} points={1400} distance={7.5} /></div>
        <div className="relative max-w-6xl mx-auto px-4 sm:px-8 pt-10 pb-12">
          <Link to="/#event-grid-section" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold ps-muted hover:text-[var(--ps-ink)] mb-6"><ArrowLeft className="w-4 h-4" /> All events</Link>
          <div className="flex flex-wrap gap-2 mb-4">
            <span className="ps-badge gold">{ev.category}</span>
            {ev.isLive && <span className="ps-badge ok">Live now</span>}
            {ev.status === 'cancelled' && <span className="ps-badge bad">Cancelled</span>}
            {!ended && d !== null && d >= 0 && <span className="ps-badge mute">{d === 0 ? 'Today' : `In ${d} days`}</span>}
          </div>
          <h1 className="ps-title text-[2.3rem] sm:text-[3.4rem] max-w-3xl">{ev.title}</h1>
          <p className="ps-soft text-[16px] mt-3 max-w-2xl">{ev.tagline}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-6 text-[14px] ps-soft">
            <span className="flex items-center gap-2"><Calendar className="w-4 h-4" style={{ color: 'var(--ps-gold-hi)' }} />{ev.displayDate}</span>
            <span className="flex items-center gap-2"><Clock className="w-4 h-4" style={{ color: 'var(--ps-gold-hi)' }} />{ev.time}</span>
            <span className="flex items-center gap-2">{ev.mode === 'online' ? <Video className="w-4 h-4" style={{ color: 'var(--ps-gold-hi)' }} /> : <MapPin className="w-4 h-4" style={{ color: 'var(--ps-gold-hi)' }} />}{ev.mode === 'online' ? 'Online' : `${ev.venue}, ${ev.location}`}</span>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-8 pb-20 grid lg:grid-cols-[minmax(0,1fr)_360px] gap-8">
        <div className="space-y-8">
          <img src={ev.image} alt="" className="w-full h-72 sm:h-96 object-cover rounded-3xl" style={{ border: '1px solid var(--ps-line)' }} />
          <section>
            <h2 className="ps-title text-[1.6rem] mb-3">About this event</h2>
            <p className="ps-soft text-[15px] leading-relaxed whitespace-pre-line">{ev.description}</p>
          </section>
          {ev.agenda?.length > 0 && (
            <section>
              <h2 className="ps-title text-[1.6rem] mb-4">Agenda</h2>
              <div className="space-y-2.5">
                {ev.agenda.map((a, i) => (
                  <div key={i} className="ps-panel p-4 flex gap-4 items-center">
                    <span className="font-mono text-[12.5px] font-bold w-20 flex-shrink-0" style={{ color: 'var(--ps-gold-hi)' }}>{a.time}</span>
                    <span className="font-semibold text-[14.5px]">{a.title}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
          {ev.speakers?.length > 0 && (
            <section>
              <h2 className="ps-title text-[1.6rem] mb-4">Speakers & performers</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {ev.speakers.map((s, i) => (
                  <div key={i} className="ps-panel p-4 flex items-center gap-4">
                    <img src={s.avatar} alt="" className="w-14 h-14 rounded-full object-cover" style={{ border: '2px solid var(--ps-gold)' }} />
                    <div><div className="font-bold">{s.name}</div><div className="ps-muted text-[13px]">{s.title}</div></div>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="ps-panel p-5 flex items-center gap-4">
            <img src={ev.organizer?.avatar} alt="" className="w-14 h-14 rounded-full object-cover" style={{ border: '2px solid var(--ps-gold)' }} />
            <div className="flex-1"><div className="ps-label !text-[10px]">Hosted by</div><div className="font-bold text-[16px]">{ev.organizer?.name}</div></div>
            <Globe2 className="w-5 h-5 ps-muted" />
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 self-start space-y-4">
          <div className="ps-panel ps-panel-glow p-5">
            <div className="ps-label mb-3">Tickets</div>
            <div className="space-y-2.5 mb-5">
              {tiers.map((t) => {
                const left = t.quantity - t.sold;
                return (
                  <div key={t._id} className="flex items-start justify-between gap-3 py-2 border-b last:border-0" style={{ borderColor: 'var(--ps-line)' }}>
                    <div className="min-w-0">
                      <div className="font-bold text-[14px]">{t.name}</div>
                      {t.description && <div className="ps-muted text-[12px]">{t.description}</div>}
                      {left <= 25 && <div className="text-[11px] font-bold mt-0.5" style={{ color: left <= 0 ? 'var(--ps-bad)' : 'var(--ps-warn)' }}>{left <= 0 ? 'Sold out' : `${left} left`}</div>}
                    </div>
                    <div className="font-extrabold whitespace-nowrap" style={{ color: 'var(--ps-gold-hi)' }}>{t.price ? money(t.price, t.currency || ev.currency) : 'Free'}</div>
                  </div>
                );
              })}
            </div>
            {cta}
            <div className="flex gap-2 mt-3">
              <button className="ps-btn flex-1" onClick={() => toggleBookmark(ev.id)}><Bookmark className={saved ? 'fill-current' : ''} /> {saved ? 'Saved' : 'Save'}</button>
              <button className="ps-btn flex-1" onClick={() => { navigator.clipboard?.writeText(window.location.href); showToast('Link copied', 'info'); }}><Share2 /> Share</button>
            </div>
          </div>
          <div className="ps-panel p-5">
            <div className="flex items-center justify-between text-[13px] mb-2"><span className="flex items-center gap-1.5 ps-soft"><Users className="w-4 h-4" /> {ev.attendeesCount.toLocaleString()} going</span><span className="ps-muted">{Math.round(fill * 100)}% full</span></div>
            <div className="ps-progress"><span style={{ width: `${fill * 100}%` }} /></div>
          </div>
        </aside>
      </div>
    </div>
  );
}