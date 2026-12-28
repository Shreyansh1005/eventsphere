import React, { useRef } from 'react';
import { useEventContext } from '../context/EventContext';
import { Bookmark, Calendar, MapPin, Users, Ticket, Check, ArrowUpRight } from 'lucide-react';
import { money } from '../lib/format';

export const EventCard = ({ event }) => {
  const {
    rsvps, bookmarks, toggleBookmark, toggleRsvp, setActiveModalEvent
  } = useEventContext();

  const isAttending = rsvps.includes(event.id);
  const isBookmarked = bookmarks.includes(event.id);
  const cardRef = useRef(null);

  const handleMouseMove = (e) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rotateX = ((y - rect.height / 2) / (rect.height / 2)) * -6;
    const rotateY = ((x - rect.width / 2) / (rect.width / 2)) * 6;
    card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-6px)`;
  };

  const handleMouseLeave = () => {
    const card = cardRef.current;
    if (card) card.style.transform = 'perspective(1000px) rotateX(0) rotateY(0) translateY(0)';
  };

  return (
    <article
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="card-surface overflow-hidden flex flex-col group relative h-full"
      style={{ transformStyle: 'preserve-3d', transition: 'transform 0.4s cubic-bezier(0.23,1,0.32,1), box-shadow 0.35s ease' }}
    >
      {/* Image */}
      <div
        onClick={() => setActiveModalEvent(event)}
        className="h-52 w-full bg-cover bg-center relative cursor-pointer overflow-hidden"
        style={{ backgroundImage: `url('${event.image}')` }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent opacity-85 group-hover:opacity-95 transition-opacity duration-400" />
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-[radial-gradient(ellipse_at_30%_20%,rgba(224,165,63,0.32),transparent_60%)]" />

        {/* Top badges */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="bg-black/70 backdrop-blur-md text-[#f7c65f] border border-[rgba(224,165,63,0.3)] font-bold text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-lg shadow-sm">
              {event.category}
            </span>
            {event.isLive && (
              <span className="bg-emerald-500 text-white font-bold text-[10px] px-2 py-1 rounded-lg flex items-center gap-1.5 shadow-md shadow-emerald-500/30">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white" />
                </span>
                Live
              </span>
            )}
          </div>
          <span className="bg-black/60 backdrop-blur-md text-white font-semibold text-[11px] px-2.5 py-1 rounded-full border border-white/15 tabular-nums">
            {event.isFree ? 'FREE' : event.price ? `From ${money(event.price, event.priceCurrency || event.currency)}` : 'Free + paid'}
          </span>
        </div>

        {/* Bookmark */}
        <button
          onClick={(e) => { e.stopPropagation(); toggleBookmark(event.id); }}
          className={`absolute bottom-3.5 right-3.5 p-2.5 rounded-full backdrop-blur-md transition-all active:scale-90 ${
            isBookmarked
              ? 'text-[#1b1710] shadow-lg' + ' bg-[linear-gradient(135deg,#b8721f,#ff9d2e_45%,#ffe9a8)]'
              : 'bg-black/45 text-white hover:bg-black/65 border border-white/10'
          }`}
          aria-label={isBookmarked ? 'Remove bookmark' : 'Save event'}
        >
          <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
        </button>

        {/* Hover hint */}
        <div className="absolute bottom-3.5 left-3.5 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-1 group-hover:translate-y-0">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/95 bg-black/45 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10">
            View details <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex-1 flex flex-col">
        <div onClick={() => setActiveModalEvent(event)} className="cursor-pointer flex-1">
          <h3 className="font-bold text-[15px] text-[var(--text-primary)] group-hover:text-[#f7c65f] transition-colors leading-snug line-clamp-2 tracking-tight">
            {event.title}
          </h3>
          <p className="text-[12.5px] text-[var(--text-secondary)] line-clamp-2 mt-2 leading-relaxed">
            {event.tagline || event.description}
          </p>

          <div className="mt-4 space-y-1.5 text-[11.5px] text-[var(--text-secondary)] font-medium">
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[#e0a53f] flex-shrink-0" />
              <span className="truncate">{event.displayDate} · {event.time}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#e0a53f] flex-shrink-0" />
              <span className="truncate">{event.location}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-4 pt-3.5 border-t border-[var(--stage-glass-border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-secondary)] font-medium tabular-nums">
            <Users className="w-3.5 h-3.5 text-[#e0a53f]" />
            <span>{event.attendeesCount?.toLocaleString()}</span>
          </div>
          <button
            onClick={() => toggleRsvp(event.id)}
            className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold transition-all flex items-center gap-1.5 active:scale-95 ${
              isAttending
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25'
                : 'btn-gold px-3.5 py-1.5 text-[11px]'
            }`}
          >
            {isAttending ? (
              <><Check className="w-3.5 h-3.5" /><span>Going</span></>
            ) : (
              <><Ticket className="w-3.5 h-3.5" /><span>{event.isFree ? 'Register' : 'Get tickets'}</span></>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};