import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users, Search, Ban, CheckCircle2, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, Panel, EmptyState, StatusBadge, useAsync, Skeleton, Confirm, Avatar, Segmented } from '../../portal/ui';
import { money, fmtDate, timeAgo } from '../../lib/format';

export default function AdminUsers() {
  const [params, setParams] = useSearchParams();
  const { user: me } = useAuth();
  const { showToast } = useToast();
  const [q, setQ] = useState(params.get('q') || '');
  const [del, setDel] = useState(null);
  const qs = params.toString();
  const { data, loading, reload, setData } = useAsync(() => api.get(`/admin/users?limit=100&${qs}`), [qs]);
  const role = params.get('role') || 'all';

  const patch = async (u, body, msg) => {
    try {
      const res = await api.patch(`/admin/users/${u.id}`, body);
      setData((d) => ({ ...d, items: d.items.map((x) => (x.id === u.id ? { ...x, ...res.data } : x)) }));
      showToast(msg);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      <PageHeader eyebrow="People" title="Users" subtitle="Attendees, organizers and admins. Change roles, suspend accounts and see their activity." />
      <Panel>
        <div className="flex flex-wrap gap-3 mb-4 items-center">
          <Segmented value={role} onChange={(v) => { const p = new URLSearchParams(params); if (v === 'all') p.delete('role'); else p.set('role', v); setParams(p); }} options={[{ value: 'all', label: 'Everyone' }, { value: 'attendee', label: 'Attendees' }, { value: 'organizer', label: 'Organizers' }, { value: 'admin', label: 'Admins' }]} />
          <form className="ps-search !max-w-xs ml-auto" onSubmit={(e) => { e.preventDefault(); const p = new URLSearchParams(params); if (q) p.set('q', q); else p.delete('q'); setParams(p); }}>
            <Search className="w-4 h-4" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or company" />
          </form>
        </div>
        {loading && !data ? <Skeleton className="h-72" /> : !data?.items.length ? <EmptyState icon={Users} title="No users found" /> : (
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Activity</th><th>Joined</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.items.map((u) => (
                  <tr key={u.id}>
                    <td><div className="flex items-center gap-3 min-w-[220px]"><Avatar src={u.avatar} name={u.name} /><div className="min-w-0"><div className="strong truncate">{u.name}{u.id === me.id && <span className="ps-muted text-[11px]"> (you)</span>}</div><div className="ps-muted text-[11.5px] truncate">{u.email}{u.company && ` · ${u.company}`}</div></div></div></td>
                    <td>
                      <select className="ps-select !w-auto !py-1.5 !text-[12.5px]" value={u.role === 'user' ? 'organizer' : u.role} disabled={u.id === me.id} onChange={(e) => patch(u, { role: e.target.value }, `${u.name} is now ${e.target.value === 'admin' ? 'an admin' : `an ${e.target.value}`}`)}>
                        <option value="attendee">Attendee</option><option value="organizer">Organizer</option><option value="admin">Admin</option>
                      </select>
                    </td>
                    <td><StatusBadge status={u.status} /></td>
                    <td className="text-[12px]">{u.eventsHosted > 0 && <div>{u.eventsHosted} events hosted</div>}<div>{u.tickets} tickets · {money(u.spent)}</div></td>
                    <td className="whitespace-nowrap">{fmtDate(u.createdAt)}<div className="ps-muted text-[11px]">{u.lastLoginAt ? `seen ${timeAgo(u.lastLoginAt)}` : 'never signed in'}</div></td>
                    <td>
                      {u.id !== me.id && (
                        <div className="flex justify-end gap-1">
                          {u.status === 'active'
                            ? <button className="ps-btn ps-btn-sm ps-btn-ghost" onClick={() => patch(u, { status: 'suspended' }, `${u.name} suspended`)}><Ban /> Suspend</button>
                            : <button className="ps-btn ps-btn-sm" onClick={() => patch(u, { status: 'active' }, `${u.name} reactivated`)}><CheckCircle2 /> Reactivate</button>}
                          <button className="ps-btn ps-btn-ghost ps-btn-icon" onClick={() => setDel(u)} title="Delete"><Trash2 /></button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <div className="ps-muted text-[12px] mt-3">{data.total} user{data.total === 1 ? '' : 's'}</div>}
      </Panel>
      <Confirm open={!!del} onClose={() => setDel(null)} danger title="Delete this account?" confirmLabel="Delete account" message={`${del?.name} (${del?.email}) will lose access immediately. Their orders and events remain in records.`} onConfirm={async () => { try { await api.del(`/admin/users/${del.id}`); showToast('User deleted', 'info'); reload(true); } catch (err) { showToast(err.message, 'error'); } setDel(null); }} />
    </>
  );
}
