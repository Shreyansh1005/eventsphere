import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Calendar, Clock, MapPin, Ticket, Check, Share2, Bookmark, Info, ListChecks, UserCheck, Maximize2, Users } from 'lucide-react';
import { useEventContext } from '../context/EventContext';
import { money } from '../lib/format';

export const EventDetailsModal = () => {
  const { activeModalEvent: ev, setActiveModalEvent, rsvps, bookmarks, openCheckout, toggleBookmark, showToast } = useEventContext();
  const [tab, setTab] = useState('overview');

  useEffect(() => {
    if (!ev) return undefined;
    setTab('overview');
    const onKey = (e) => e.key === 'Escape' && setActiveModalEvent(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ev, setActiveModalEvent]);

  if (!ev) return null;
  const going = rsvps.includes(ev.id);
  const saved = bookmarks.includes(ev.id);
  const tiers = ev.ticketTypes?.filter((t) => t.active !== false) || [{ name: 'General Admission', price: ev.price, description: 'Full access' }];
  const fill = ev.maxCapacity ? Math.min(100, (ev.attendeesCount / ev.maxCapacity) * 100) : 0;
  const share = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/events/${ev.id}`);
    showToast('Event link copied', 'info');
  };

  return (
    <div className="ps-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setActiveModalEvent(null)}>
      <div className="ps-modal flex flex-col" style={{ maxWidth: 780 }} role="dialog" aria-modal="true" aria-label={ev.title}>
        <div className="h-60 sm:h-72 w-full bg-cover bg-center relative flex-shrink-0" style={{ backgroundImage: `url('${ev.image}')` }}>
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d0a06] via-black/40 to-black/20" />
          <div className="absolute top-4 right-4 flex gap-2">
            <Link to={`/events/${ev.id}`} onClick={() => setActiveModalEvent(null)} className="ps-icon-btn !bg-black/50 backdrop-blur-md" title="Open full page"><Maximize2 className="w-4 h-4" /></Link>
            <button onClick={() => setActiveModalEvent(null)} className="ps-icon-btn !bg-black/50 backdrop-blur-md" aria-label="Close"><X className="w-4 h-4" /></button>
          </div>
          <div className="absolute bottom-5 left-6 right-6">
            <div className="flex items-center gap-2 mb-2">
              <span className="ps-badge gold">{ev.category}</span>
              {ev.isLive && <span className="ps-badge ok">Live now</span>}
              {ev.status === 'cancelled' && <span className="ps-badge bad">Cancelled</span>}
            </div>
            <h2 className="ps-title text-[1.7rem] sm:text-[2.1rem] drop-shadow-lg">{ev.title}</h2>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[12.5px] text-[#e9dfc7]">
              <span className="flex items-center gap-1.5"><Calendar className="w-4 h-4" style={{ color: 'var(--ps-gold-hi)' }} />{ev.displayDate}</span>
              <span className="flex items-center gap-1.5"><Clock className="w-4 h-4" style={{ color: 'var(--ps-gold-hi)' }} />{ev.time}</span>
              <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" style={{ color: 'var(--ps-gold-hi)' }} />{ev.location}</span>
            </div>
          </div>
        </div>

        <div className="ps-tabs px-6 !mb-0">
          {[
            { id: 'overview', label: 'Overview', icon: Info },
            { id: 'agenda', label: 'Agenda', icon: ListChecks },
            { id: 'speakers', label: `Speakers (${ev.speakers?.length || 0})`, icon: UserCheck },
          ].map((t) => (
            <button key={t.id} className={`ps-tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}><t.icon />{t.label}</button>
          ))}
        </div>

        <div className="p-6 space-y-6 flex-1">
          {tab === 'overview' && (
            <>
              <div className="flex items-center gap-3.5 p-4 rounded-2xl" style={{ border: '1px solid var(--ps-line)', background: 'rgba(224,165,63,.05)' }}>
                <img src={ev.organizer?.avatar} alt="" className="w-11 h-11 rounded-full object-cover" style={{ border: '2px solid var(--ps-gold)' }} />
                <div className="flex-1 min-w-0">
                  <span className="ps-label block !text-[10px]">Hosted by</span>
                  <span className="font-bold text-[14px]">{ev.organizer?.name}</span>
                </div>
                <div className="text-right hidden sm:block min-w-[140px]">
                  <div className="text-[11.5px] ps-muted flex items-center justify-end gap-1"><Users className="w-3.5 h-3.5" />{ev.attendeesCount?.toLocaleString()} going</div>
                  <div className="ps-progress mt-1.5"><span style={{ width: `${fill}%` }} /></div>
                </div>
              </div>
              <div>
                <h4 className="ps-label mb-2">About</h4>
                <p className="text-[14px] leading-relaxed ps-soft whitespace-pre-line">{ev.description || ev.tagline}</p>
              </div>
              <div>
                <h4 className="ps-label mb-3">Tickets</h4>
                <div className="grid sm:grid-cols-2 gap-3">
                  {tiers.map((t) => {
                    const left = t.quantity !== undefined ? t.quantity - (t.sold || 0) : null;
                    return (
                      <div key={t._id || t.name} className="p-4 rounded-2xl" style={{ border: '1px solid var(--ps-line)', background: 'rgba(0,0,0,.25)' }}>
                        <div className="flex justify-between items-center gap-2">
                          <span className="font-bold text-[14px]">{t.name}</span>
                          <span className="font-extrabold" style={{ color: 'var(--ps-gold-hi)' }}>{t.price ? money(t.price, t.currency || ev.currency) : 'Free'}</span>
                        </div>
                        {t.description && <p className="text-[12px] ps-muted mt-1">{t.description}</p>}
                        {left !== null && left <= 25 && <p className="text-[11px] mt-1.5 font-bold" style={{ color: left <= 0 ? 'var(--ps-bad)' : 'var(--ps-warn)' }}>{left <= 0 ? 'Sold out' : `Only ${left} left`}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="p-4 rounded-2xl flex items-start gap-3" style={{ border: '1px solid var(--ps-line)' }}>
                <MapPin className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: 'var(--ps-gold)' }} />
                <div><h5 className="font-bold text-[14px]">Venue</h5><p className="text-[12.5px] ps-muted">{ev.venue}, {ev.location}</p></div>
              </div>
            </>
          )}
          {tab === 'agenda' && (
            <div className="space-y-3 relative before:absolute before:left-3.5 before:top-3 before:bottom-3 before:w-px before:bg-[rgba(224,165,63,.3)]">
              {ev.agenda?.length ? ev.agenda.map((a, i) => (
                <div key={i} className="flex gap-4 relative pl-8">
                  <div className="absolute left-2 top-2 w-3 h-3 rounded-full" style={{ background: 'var(--ps-gold-hi)', boxShadow: '0 0 0 4px rgba(224,165,63,.18)' }} />
                  <div className="p-3.5 rounded-xl flex-1" style={{ border: '1px solid var(--ps-line)' }}>
                    <span className="text-[11.5px] font-bold block" style={{ color: 'var(--ps-gold)' }}>{a.time}</span>
                    <span className="font-semibold text-[14px]">{a.title}</span>
                  </div>
                </div>
              )) : <p className="ps-muted text-[13px]">Agenda coming soon.</p>}
            </div>
          )}
          {tab === 'speakers' && (
            <div className="grid sm:grid-cols-2 gap-3">
              {ev.speakers?.length ? ev.speakers.map((s, i) => (
                <div key={i} className="flex items-center gap-3.5 p-3.5 rounded-2xl" style={{ border: '1px solid var(--ps-line)' }}>
                  <img src={s.avatar} alt="" className="w-12 h-12 rounded-full object-cover" style={{ border: '1px solid var(--ps-line-strong)' }} />
                  <div><h5 className="font-bold text-[14px]">{s.name}</h5><p className="text-[12px] ps-muted">{s.title}</p></div>
                </div>
              )) : <p className="ps-muted text-[13px]">Speakers will be announced soon.</p>}
            </div>
          )}
        </div>

        <div className="p-4 sm:px-6 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--ps-line)' }}>
          <div className="flex items-center gap-2">
            <button onClick={() => toggleBookmark(ev.id)} className={`ps-btn ps-btn-icon !w-11 !h-11 ${saved ? '!text-[var(--ps-gold-hi)] !border-[var(--ps-gold)]' : ''}`} aria-label={saved ? 'Remove from saved' : 'Save event'}><Bookmark className={saved ? 'fill-current' : ''} /></button>
            <button onClick={share} className="ps-btn ps-btn-icon !w-11 !h-11" aria-label="Copy link"><Share2 /></button>
          </div>
          {going ? (
            <Link to="/me/tickets" className="ps-btn !h-12 !px-6" style={{ color: 'var(--ps-ok)', borderColor: 'rgba(95,208,138,.4)' }} onClick={() => setActiveModalEvent(null)}><Check /> You're going · view tickets</Link>
          ) : (
            <button disabled={ev.status === 'cancelled' || ev.status === 'completed'} onClick={() => openCheckout(ev)} className="ps-btn ps-btn-gold !h-12 !px-7 !text-[14px]">
              <Ticket /> {ev.status === 'completed' ? 'Event ended' : ev.isFree ? 'Register free' : `Get tickets · from ${money(ev.price, ev.priceCurrency || ev.currency)}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};