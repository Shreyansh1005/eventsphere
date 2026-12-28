import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, Plus, Sparkles, LogOut, LayoutDashboard, LogIn, Menu, X } from 'lucide-react';
import { useEventContext } from '../context/EventContext';
import { useAuth, homeFor } from '../context/AuthContext';

const LINKS = [
  { href: '/#discover', label: 'Discover' },
  { href: '/#features', label: 'Features' },
  { href: '/#event-grid-section', label: 'Events' },
];

export const Header = ({ solid = false }) => {
  const { rsvps } = useEventContext();
  const { user, isAuthenticated, isOrganizer, logout } = useAuth();
  const [scrolled, setScrolled] = useState(solid);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    if (solid) return undefined;
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [solid]);

  const ink = scrolled ? 'text-[var(--stage-ink)]' : 'text-[#f4eedd]';
  const soft = scrolled ? 'text-[var(--stage-ink-soft)]' : 'text-[#b7ac93]';
  const pill = scrolled ? 'border-[var(--stage-glass-border)] text-[var(--stage-ink)] hover:border-[var(--gold-1)]' : 'border-[rgba(212,175,106,0.25)] text-[#f4eedd] hover:border-[rgba(212,175,106,0.5)]';

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled || mobile ? 'marquee-nav' : 'bg-transparent border-b border-transparent'}`}>
      <div className="flex justify-between items-center w-full px-4 sm:px-margin-desktop h-[4.25rem] max-w-container-max mx-auto">
        <div className="flex items-center gap-6 md:gap-10">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-full flex items-center justify-center group-hover:scale-105 transition-transform" style={{ background: 'var(--gold-gradient)', boxShadow: '0 4px 20px var(--stage-glow)' }}>
              <span className="text-[#1b1710] text-sm font-black">◆</span>
            </div>
            <div className="flex flex-col leading-none">
              <span className={`text-[16px] font-bold tracking-tight transition-colors ${ink}`}>EventSphere</span>
              <span className={`text-[9px] font-medium tracking-[0.14em] uppercase mt-0.5 hidden sm:block ${soft}`}>Every event, onstage</span>
            </div>
          </Link>
          <nav className="hidden md:flex items-center gap-0.5">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className={`px-3.5 py-2 rounded-full text-[13px] font-semibold transition-all ${soft} hover:text-[#f4eedd] hover:bg-white/5`}>{l.label}</a>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <Link to="/me/tickets" className={`relative hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-full text-[13px] font-semibold border transition-all ${pill}`}>
                <Ticket className="w-3.5 h-3.5" style={{ color: 'var(--gold-1)' }} />
                Tickets
                {rsvps.length > 0 && <span className="bg-[var(--garnet)] text-white text-[10px] font-bold min-w-[1.15rem] h-[1.15rem] px-1 rounded-full flex items-center justify-center">{rsvps.length}</span>}
              </Link>
              <Link to={homeFor(user.role)} className={`hidden sm:flex items-center gap-2 px-2 py-1.5 pr-3 rounded-full text-[12.5px] font-semibold border transition-all ${pill}`} title={user.email}>
                <img src={user.avatar} alt="" className="w-6 h-6 rounded-full object-cover" />
                <LayoutDashboard className="w-3.5 h-3.5" style={{ color: 'var(--gold-1)' }} />
                <span className="max-w-[90px] truncate">{user.role === 'admin' ? 'Admin' : user.role === 'organizer' ? 'Studio' : 'My space'}</span>
              </Link>
              {isOrganizer && (
                <Link to="/organizer/events/new" className="btn-gold text-[13px] px-4 sm:px-5 py-2">
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Create</span>
                  <Sparkles className="w-3 h-3 opacity-70 hidden sm:block" />
                </Link>
              )}
              <button onClick={logout} className={`p-2.5 rounded-full transition-colors hidden sm:block ${soft} hover:bg-white/5`} title="Sign out" aria-label="Sign out"><LogOut className="w-[18px] h-[18px]" /></button>
            </>
          ) : (
            <>
              <Link to="/login" className={`hidden sm:flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-semibold border transition-all ${pill}`}><LogIn className="w-3.5 h-3.5" style={{ color: 'var(--gold-1)' }} /> Sign in</Link>
              <Link to="/signup?portal=organizer" className="btn-gold text-[13px] px-4 sm:px-5 py-2"><Sparkles className="w-3.5 h-3.5" /> Host an event</Link>
            </>
          )}
          <button className={`md:hidden p-2.5 rounded-full ${soft}`} onClick={() => setMobile((m) => !m)} aria-label="Menu">{mobile ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}</button>
        </div>
      </div>
      {mobile && (
        <div className="md:hidden px-4 pb-4 flex flex-col gap-1">
          {LINKS.map((l) => <a key={l.href} href={l.href} onClick={() => setMobile(false)} className="px-3 py-2.5 rounded-xl text-[14px] font-semibold text-[#f4eedd] hover:bg-white/5">{l.label}</a>)}
          {isAuthenticated ? (
            <>
              <Link to="/me/tickets" className="px-3 py-2.5 rounded-xl text-[14px] font-semibold text-[#f4eedd] hover:bg-white/5">My tickets</Link>
              <Link to={homeFor(user.role)} className="px-3 py-2.5 rounded-xl text-[14px] font-semibold text-[#f4eedd] hover:bg-white/5">Dashboard</Link>
              <button onClick={logout} className="text-left px-3 py-2.5 rounded-xl text-[14px] font-semibold text-[#ffb4b0] hover:bg-white/5">Sign out</button>
            </>
          ) : (
            <Link to="/login" className="px-3 py-2.5 rounded-xl text-[14px] font-semibold text-[#f4eedd] hover:bg-white/5">Sign in</Link>
          )}
        </div>
      )}
    </header>
  );
};
