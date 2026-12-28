import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu, Bell, LogOut, ExternalLink, ChevronDown, Search, CheckCheck, Ticket, CreditCard, CalendarClock,
  Megaphone, ShieldCheck, Wallet, Sparkles, UserCircle, Repeat,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { timeAgo } from '../lib/format';
import { Avatar } from './ui';
import { GoldField } from '../three/GoldField';
import EsMark, { PoweredBy } from '../components/EsMark';

const TYPE_ICONS = {
  registration: Ticket, sale: Sparkles, payment: CreditCard, reminder: CalendarClock, broadcast: Megaphone,
  moderation: ShieldCheck, payout: Wallet, event_update: CalendarClock, system: Bell,
};

/** Polls unread notifications so badges stay live across the portal */
export function useNotifications(pollMs = 30000) {
  const [state, setState] = useState({ items: [], unread: 0 });
  const load = useCallback(() => api.get('/notifications?limit=12').then(setState).catch(() => {}), []);
  useEffect(() => {
    load();
    const id = setInterval(load, pollMs);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    window.addEventListener('es:notifications', onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('es:notifications', onFocus);
    };
  }, [load, pollMs]);
  const markAll = async () => {
    await api.post('/notifications/read-all');
    setState((s) => ({ items: s.items.map((n) => ({ ...n, read: true })), unread: 0 }));
  };
  const markOne = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    setState((s) => ({ items: s.items.map((n) => (n.id === id ? { ...n, read: true } : n)), unread: Math.max(0, s.unread - (s.items.find((n) => n.id === id && !n.read) ? 1 : 0)) }));
  };
  return { ...state, reload: load, markAll, markOne };
}

function useClickAway(ref, onAway) {
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && onAway();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, onAway]);
}

function NotificationBell({ notif, basePath }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  useClickAway(ref, () => setOpen(false));
  return (
    <div className="relative" ref={ref}>
      <button className="ps-icon-btn" onClick={() => setOpen((o) => !o)} aria-label={`Notifications (${notif.unread} unread)`}>
        <Bell className="w-[18px] h-[18px]" />
        {notif.unread > 0 && <span className="ps-dot">{notif.unread > 9 ? '9+' : notif.unread}</span>}
      </button>
      {open && (
        <div className="ps-popover">
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: 'var(--ps-line)' }}>
            <div>
              <div className="font-bold text-[14px]">Notifications</div>
              <div className="ps-muted text-[11.5px]">{notif.unread} unread</div>
            </div>
            <button className="ps-btn ps-btn-ghost ps-btn-sm" onClick={notif.markAll} disabled={!notif.unread}>
              <CheckCheck /> Mark all read
            </button>
          </div>
          <div className="max-h-[380px] overflow-y-auto px-2">
            {notif.items.length === 0 && <div className="ps-muted text-[13px] text-center py-10">You're all caught up.</div>}
            {notif.items.map((n) => {
              const Icon = TYPE_ICONS[n.type] || Bell;
              return (
                <button
                  key={n.id}
                  className="w-full text-left flex gap-3 p-2.5 rounded-xl transition-colors hover:bg-[rgba(224,165,63,.06)]"
                  onClick={() => {
                    notif.markOne(n.id);
                    setOpen(false);
                    if (n.link) navigate(n.link);
                  }}
                >
                  <span className="ps-feed-icon">
                    <Icon />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold truncate" style={{ color: n.read ? 'var(--ps-ink-2)' : 'var(--ps-ink)' }}>{n.title}</span>
                      {!n.read && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--ps-gold-hi)' }} />}
                    </span>
                    <span className="block ps-muted text-[12px] line-clamp-2 mt-0.5">{n.message}</span>
                    <span className="block ps-muted text-[10.5px] mt-1">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <Link to={`${basePath}/notifications`} onClick={() => setOpen(false)} className="block text-center text-[12px] font-bold py-3 border-t" style={{ borderColor: 'var(--ps-line)', color: 'var(--ps-gold-hi)' }}>
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}

function UserMenu({ user, basePath, portals }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { logout } = useAuth();
  const navigate = useNavigate();
  useClickAway(ref, () => setOpen(false));
  return (
    <div className="relative" ref={ref}>
      <button className="flex items-center gap-2.5 pl-1 pr-2 h-10 rounded-xl hover:bg-[rgba(224,165,63,.06)] transition-colors" onClick={() => setOpen((o) => !o)}>
        <Avatar src={user.avatar} name={user.name} size={32} />
        <span className="hidden md:block text-left leading-tight">
          <span className="block text-[13px] font-bold max-w-[140px] truncate">{user.name}</span>
          <span className="block text-[10.5px] uppercase tracking-[0.12em] font-bold" style={{ color: 'var(--ps-gold)' }}>{user.role}</span>
        </span>
        <ChevronDown className="w-4 h-4 ps-muted hidden md:block" />
      </button>
      {open && (
        <div className="ps-popover" style={{ width: 260 }}>
          <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--ps-line)' }}>
            <div className="font-bold text-[14px] truncate">{user.name}</div>
            <div className="ps-muted text-[12px] truncate">{user.email}</div>
          </div>
          <div className="p-2">
            <MenuLink to={`${basePath}/profile`} icon={UserCircle} onClick={() => setOpen(false)}>Profile & security</MenuLink>
            {portals.length > 1 && <div className="ps-nav-label !pt-2">Switch portal</div>}
            {portals.map((p) => (
              <MenuLink key={p.to} to={p.to} icon={Repeat} onClick={() => setOpen(false)}>{p.label}</MenuLink>
            ))}
            <MenuLink to="/" icon={ExternalLink} onClick={() => setOpen(false)}>Public site</MenuLink>
            <button
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold hover:bg-[rgba(239,111,108,.08)]"
              style={{ color: '#ffb4b0' }}
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuLink({ to, icon: Icon, children, onClick }) {
  return (
    <Link to={to} onClick={onClick} className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold ps-soft hover:bg-[rgba(224,165,63,.06)] hover:text-[var(--ps-ink)]">
      <Icon className="w-4 h-4" /> {children}
    </Link>
  );
}

/**
 * Shared portal chrome. `nav` = [{ section, items: [{ to, label, icon, end?, badge? }] }]
 */
export function DashboardLayout({ portal, basePath, nav, cta, searchPlaceholder, onSearch }) {
  const { user, role } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const notif = useNotifications();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const portals = [
    role === 'admin' && basePath !== '/admin' && { to: '/admin', label: 'Admin console' },
    (role === 'organizer' || role === 'admin') && basePath !== '/organizer' && { to: '/organizer', label: 'Organizer studio' },
    basePath !== '/me' && { to: '/me', label: 'My tickets & wallet' },
  ].filter(Boolean);

  return (
    <div className="ps-shell">
      <div className="ps-backdrop">
        <GoldField density={0.7} />
      </div>
      <div className="ps-grain" />

      {open && <div className="ps-scrim lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`ps-sidebar ${open ? 'is-open' : ''}`}>
        <Link to="/" className="ps-brand">
          <EsMark size={40} />
          <span>
            <span className="ps-brand-name block">EventSphere</span>
            <span className="ps-brand-sub block">{portal}</span>
          </span>
        </Link>
        {cta && <div className="px-1 pb-1">{cta}</div>}
        <nav className="flex-1 overflow-y-auto -mx-1 px-1">
          {nav.map((group) => (
            <div key={group.section}>
              <div className="ps-nav-label">{group.section}</div>
              <div className="space-y-0.5">
                {group.items.map((it) => (
                  <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => `ps-nav-link ${isActive ? 'active' : ''}`}>
                    <it.icon />
                    {it.label}
                    {it.badge === 'notifications' && notif.unread > 0 && <span className="ps-nav-badge">{notif.unread}</span>}
                    {typeof it.badge === 'number' && it.badge > 0 && <span className="ps-nav-badge">{it.badge}</span>}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="ps-portal-card mt-4">
          <div className="flex items-center gap-2.5">
            <Avatar src={user?.avatar} name={user?.name} size={36} />
            <div className="min-w-0">
              <div className="text-[13px] font-bold truncate">{user?.company || user?.name}</div>
              <div className="ps-muted text-[11px] truncate">{user?.email}</div>
            </div>
          </div>
          {portals[0] && (
            <Link to={portals[0].to} className="ps-btn ps-btn-sm w-full mt-3">
              <Repeat /> {portals[0].label}
            </Link>
          )}
        </div>
        <div className="text-center mt-3"><PoweredBy style={{ fontSize: 11 }} /></div>
      </aside>

      <div className="ps-main">
        <header className="ps-topbar">
          <button className="ps-icon-btn lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="w-5 h-5" />
          </button>
          {onSearch ? (
            <form
              className="ps-search hidden sm:flex"
              onSubmit={(e) => {
                e.preventDefault();
                onSearch(new FormData(e.currentTarget).get('q'));
              }}
            >
              <Search className="w-4 h-4 flex-shrink-0" />
              <input name="q" placeholder={searchPlaceholder || 'Search…'} />
            </form>
          ) : (
            <div className="flex-1" />
          )}
          <div className="flex-1" />
          <Link to="/" className="ps-btn ps-btn-ghost ps-btn-sm hidden md:inline-flex">
            <ExternalLink /> View site
          </Link>
          <NotificationBell notif={notif} basePath={basePath} />
          {user && <UserMenu user={user} basePath={basePath} portals={portals} />}
        </header>
        <main className="ps-content">
          <Outlet context={{ notif }} />
        </main>
      </div>
    </div>
  );
}