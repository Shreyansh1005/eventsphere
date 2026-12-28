import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, Star, Check, X, Trash2, ExternalLink, BarChart3, Search, EyeOff } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Panel, EmptyState, StatusBadge, Badge, useAsync, Skeleton, Confirm, Field, Progress } from '../../portal/ui';
import { money, fmtDate } from '../../lib/format';

export default function AdminEvents() {
  const [params, setParams] = useSearchParams();
  const { showToast } = useToast();
  const [q, setQ] = useState(params.get('q') || '');
  const [reject, setReject] = useState(null);
  const [note, setNote] = useState('');
  const [del, setDel] = useState(null);
  const qs = params.toString();
  const { data, loading, reload, setData } = useAsync(() => api.get(`/admin/events?${qs}`), [qs]);

  const setFilter = (k, v) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p);
  };
  const patch = async (e, body, msg) => {
    try {
      const res = await api.patch(`/admin/events/${e.id}`, body);
      setData((d) => ({ ...d, items: d.items.map((x) => (x.id === e.id ? { ...x, ...res.data } : x)) }));
      showToast(msg);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      <PageHeader eyebrow="Moderation" title="All events" subtitle="Every event hosted on the platform. Approve, feature, unpublish or remove." />
      <Panel>
        <div className="flex flex-wrap gap-3 mb-4 items-center">
          <select className="ps-select !w-auto" value={params.get('moderation') || ''} onChange={(e) => setFilter('moderation', e.target.value)}>
            <option value="">Any review state</option><option value="pending">Awaiting review</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
          </select>
          <select className="ps-select !w-auto" value={params.get('status') || ''} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="">Any status</option><option value="published">Published</option><option value="draft">Draft</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
          </select>
          <button className={`ps-btn ps-btn-sm ${params.get('featured') ? 'ps-btn-gold' : ''}`} onClick={() => setFilter('featured', params.get('featured') ? '' : 'true')}><Star /> Featured</button>
          <form className="ps-search !max-w-xs ml-auto" onSubmit={(e) => { e.preventDefault(); setFilter('q', q); }}>
            <Search className="w-4 h-4" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, host or city" />
          </form>
        </div>
        {loading && !data ? <Skeleton className="h-72" /> : !data?.items.length ? <EmptyState icon={CalendarDays} title="No events match these filters" /> : (
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead><tr><th>Event</th><th>Host</th><th>Date</th><th>State</th><th>Sold</th><th className="ps-num">GMV</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.items.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <div className="flex items-center gap-3 min-w-[230px]">
                        <img src={e.image} alt="" className="ps-thumb" />
                        <div className="min-w-0"><div className="strong truncate max-w-[260px]">{e.title}</div><div className="ps-muted text-[11.5px]">{e.category} · {e.location}</div></div>
                      </div>
                    </td>
                    <td><div className="strong">{e.organizer?.name}</div><div className="ps-muted text-[11px]">{e.owner?.email}</div></td>
                    <td className="whitespace-nowrap">{fmtDate(e.startDate)}</td>
                    <td><div className="flex flex-col items-start gap-1"><StatusBadge status={e.status} />{e.moderation !== 'approved' && <Badge tone={e.moderation === 'pending' ? 'warn' : 'bad'}>{e.moderation}</Badge>}{e.isFeatured && <Badge tone="gold">Featured</Badge>}</div></td>
                    <td className="min-w-[120px]"><div className="text-[12px] mb-1 tabular-nums">{e.attendeesCount}/{e.maxCapacity}</div><Progress value={(e.attendeesCount / e.maxCapacity) * 100} /></td>
                    <td className="ps-num strong">{money(e.revenue, e.currency)}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        {e.moderation !== 'approved' && <button className="ps-btn ps-btn-sm ps-btn-gold" onClick={() => patch(e, { moderation: 'approved' }, 'Event approved — organizer notified')}><Check /> Approve</button>}
                        {e.moderation === 'pending' && <button className="ps-btn ps-btn-sm ps-btn-danger" onClick={() => { setReject(e); setNote(''); }}><X /> Reject</button>}
                        <button className={`ps-btn ps-btn-ghost ps-btn-icon ${e.isFeatured ? '!text-[var(--ps-gold-hi)]' : ''}`} title={e.isFeatured ? 'Unfeature' : 'Feature on homepage'} onClick={() => patch(e, { isFeatured: !e.isFeatured }, e.isFeatured ? 'Removed from featured' : 'Featured on the homepage')}><Star className={e.isFeatured ? 'fill-current' : ''} /></button>
                        {e.status === 'published' && <button className="ps-btn ps-btn-ghost ps-btn-icon" title="Unpublish (back to draft)" onClick={() => patch(e, { status: 'draft' }, 'Event unpublished')}><EyeOff /></button>}
                        <Link className="ps-btn ps-btn-ghost ps-btn-icon" to={`/organizer/events/${e.id}`} title="Open workspace"><BarChart3 /></Link>
                        <a className="ps-btn ps-btn-ghost ps-btn-icon" href={`/events/${e.id}`} target="_blank" rel="noreferrer" title="Public page"><ExternalLink /></a>
                        <button className="ps-btn ps-btn-ghost ps-btn-icon" title="Delete" onClick={() => setDel(e)}><Trash2 /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <div className="ps-muted text-[12px] mt-3">{data.total} event{data.total === 1 ? '' : 's'}</div>}
      </Panel>
      <Confirm open={!!reject} onClose={() => setReject(null)} danger title="Reject this event?" confirmLabel="Reject & notify" onConfirm={async () => { await patch(reject, { moderation: 'rejected', moderationNote: note }, 'Event rejected — organizer notified'); setReject(null); }} message="The organizer is notified with your note and can edit and resubmit.">
        <Field label="Note to organizer" className="mt-4"><textarea className="ps-textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please add a venue address and a clearer description." /></Field>
      </Confirm>
      <Confirm open={!!del} onClose={() => setDel(null)} danger title="Delete event permanently?" confirmLabel="Delete" message={`"${del?.title}" will be removed. Existing orders stay in payment records.`} onConfirm={async () => { try { await api.del(`/admin/events/${del.id}`); showToast('Event deleted', 'info'); reload(true); } catch (err) { showToast(err.message, 'error'); } setDel(null); }} />
    </>
  );
}
