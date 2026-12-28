import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarPlus, CalendarDays, Copy, Pencil, Trash2, ExternalLink, BarChart3, Search } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Panel, EmptyState, Segmented, StatusBadge, useAsync, Skeleton, Progress, Confirm, Badge } from '../../portal/ui';
import { money, fmtDate } from '../../lib/format';

export default function OrgEvents() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState(params.get('q') || '');
  const [del, setDel] = useState(null);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { data, loading, reload } = useAsync(() => api.get(`/organizer/events?${status !== 'all' ? `status=${status}&` : ''}q=${encodeURIComponent(params.get('q') || '')}`), [status, params]);

  const duplicate = async (id) => {
    try {
      const res = await api.post(`/organizer/events/${id}/duplicate`);
      showToast('Duplicated as draft');
      navigate(`/organizer/events/${res.data.id}/edit`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
  const remove = async () => {
    try {
      await api.del(`/organizer/events/${del.id}`);
      showToast('Event deleted', 'info');
      setDel(null);
      reload(true);
    } catch (err) {
      showToast(err.message, 'error');
      setDel(null);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Studio" title="Your events" subtitle="Create, publish and manage every event you host." actions={<Link to="/organizer/events/new" className="ps-btn ps-btn-gold"><CalendarPlus /> Create event</Link>} />
      <Panel>
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <Segmented value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Drafts' }, { value: 'completed', label: 'Completed' }, { value: 'cancelled', label: 'Cancelled' }]} />
          <form className="ps-search !max-w-xs ml-auto" onSubmit={(e) => { e.preventDefault(); setParams(q ? { q } : {}); }}>
            <Search className="w-4 h-4" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title" />
          </form>
        </div>
        {loading && !data ? (
          <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : !data?.length ? (
          <EmptyState icon={CalendarDays} title="No events found" action={<Link to="/organizer/events/new" className="ps-btn ps-btn-gold"><CalendarPlus /> Create event</Link>}>Your published events, drafts and past events show up here.</EmptyState>
        ) : (
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead><tr><th>Event</th><th>Date</th><th>Status</th><th>Tickets sold</th><th className="ps-num">Revenue</th><th></th></tr></thead>
              <tbody>
                {data.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <Link to={`/organizer/events/${e.id}`} className="flex items-center gap-3 min-w-[240px]">
                        <img src={e.image} alt="" className="ps-thumb" />
                        <span className="min-w-0">
                          <span className="strong block truncate max-w-[280px]">{e.title}</span>
                          <span className="ps-muted text-[11.5px]">{e.category} · {e.location}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="whitespace-nowrap">{fmtDate(e.startDate)}<div className="ps-muted text-[11px]">{e.time}</div></td>
                    <td><div className="flex flex-col gap-1 items-start"><StatusBadge status={e.status} />{e.moderation !== 'approved' && <Badge tone={e.moderation === 'pending' ? 'warn' : 'bad'}>{e.moderation === 'pending' ? 'In review' : 'Rejected'}</Badge>}{e.isFeatured && <Badge tone="gold">Featured</Badge>}</div></td>
                    <td className="min-w-[150px]"><div className="text-[12px] mb-1 tabular-nums">{e.attendeesCount} / {e.maxCapacity}</div><Progress value={(e.attendeesCount / e.maxCapacity) * 100} /></td>
                    <td className="ps-num strong">{money(e.revenue, e.currency)}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Link className="ps-btn ps-btn-ghost ps-btn-icon" to={`/organizer/events/${e.id}`} title="Manage"><BarChart3 /></Link>
                        <Link className="ps-btn ps-btn-ghost ps-btn-icon" to={`/organizer/events/${e.id}/edit`} title="Edit"><Pencil /></Link>
                        <button className="ps-btn ps-btn-ghost ps-btn-icon" onClick={() => duplicate(e.id)} title="Duplicate"><Copy /></button>
                        <a className="ps-btn ps-btn-ghost ps-btn-icon" href={`/events/${e.id}`} target="_blank" rel="noreferrer" title="View public page"><ExternalLink /></a>
                        <button className="ps-btn ps-btn-ghost ps-btn-icon" onClick={() => setDel(e)} title="Delete"><Trash2 /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Confirm open={!!del} onClose={() => setDel(null)} danger title="Delete this event?" confirmLabel="Delete" onConfirm={remove} message={`"${del?.title}" will be removed permanently. Events with registrations can't be deleted — cancel them instead so attendees are notified.`} />
    </>
  );
}
