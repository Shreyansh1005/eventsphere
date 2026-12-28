import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, Ticket, Sparkles, CreditCard, CalendarClock, Megaphone, ShieldCheck, Wallet } from 'lucide-react';
import { api } from '../../api/client';
import { PageHeader, Panel, EmptyState, Segmented, useAsync, Skeleton } from '../../portal/ui';
import { timeAgo, fmtDateTime } from '../../lib/format';

const ICONS = { registration: Ticket, sale: Sparkles, payment: CreditCard, reminder: CalendarClock, broadcast: Megaphone, moderation: ShieldCheck, payout: Wallet, event_update: CalendarClock, system: Bell };

export default function NotificationsPage() {
  const [filter, setFilter] = useState('all');
  const navigate = useNavigate();
  const { data, loading, reload, setData } = useAsync(() => api.get(`/notifications?limit=100${filter === 'unread' ? '&unread=true' : ''}`), [filter]);
  const ping = () => window.dispatchEvent(new Event('es:notifications'));

  const markAll = async () => {
    await api.post('/notifications/read-all');
    setData((d) => ({ ...d, unread: 0, items: d.items.map((n) => ({ ...n, read: true })) }));
    ping();
  };
  const remove = async (id) => {
    await api.del(`/notifications/${id}`);
    setData((d) => ({ ...d, items: d.items.filter((n) => n.id !== id) }));
    ping();
  };
  const open = async (n) => {
    if (!n.read) {
      await api.patch(`/notifications/${n.id}/read`);
      ping();
    }
    if (n.link) navigate(n.link);
    else reload(true);
  };

  return (
    <>
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        subtitle="Bookings, payments, schedule changes, reminders and announcements — in one feed. Email copies are sent when your preferences allow it."
        actions={
          <>
            <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'unread', label: `Unread${data?.unread ? ` (${data.unread})` : ''}` }]} />
            <button className="ps-btn" onClick={markAll} disabled={!data?.unread}>
              <CheckCheck /> Mark all read
            </button>
          </>
        }
      />
      <Panel>
        {loading && !data ? (
          <div className="space-y-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : !data?.items.length ? (
          <EmptyState icon={Bell} title="Nothing here yet">New activity will show up here the moment it happens.</EmptyState>
        ) : (
          <div>
            {data.items.map((n) => {
              const Icon = ICONS[n.type] || Bell;
              return (
                <div key={n.id} className="ps-list-item group">
                  <span className="ps-feed-icon" style={n.read ? { opacity: 0.55 } : undefined}><Icon /></span>
                  <button className="flex-1 min-w-0 text-left" onClick={() => open(n)}>
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-semibold" style={{ color: n.read ? 'var(--ps-ink-2)' : 'var(--ps-ink)' }}>{n.title}</span>
                      {!n.read && <span className="ps-badge gold" style={{ height: 18 }}>New</span>}
                    </div>
                    {n.message && <p className="ps-muted text-[13px] mt-0.5 leading-relaxed">{n.message}</p>}
                    <div className="ps-muted text-[11px] mt-1" title={fmtDateTime(n.createdAt)}>{timeAgo(n.createdAt)} · {n.type.replace('_', ' ')}</div>
                  </button>
                  <button className="ps-btn ps-btn-ghost ps-btn-icon opacity-60 group-hover:opacity-100" onClick={() => remove(n.id)} aria-label="Delete notification">
                    <Trash2 />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </>
  );
}
