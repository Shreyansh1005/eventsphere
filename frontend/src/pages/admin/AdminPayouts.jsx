import React, { useState } from 'react';
import { Wallet, Check, X, Send } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Panel, EmptyState, StatusBadge, useAsync, Skeleton, Segmented, Avatar, KpiGrid, StatCard } from '../../portal/ui';
import { money, fmtDate } from '../../lib/format';

export default function AdminPayouts() {
  const { showToast } = useToast();
  const [status, setStatus] = useState('');
  const { data, loading, setData } = useAsync(() => api.get(`/admin/payouts${status ? `?status=${status}` : ''}`), [status]);
  const update = async (p, next) => {
    try {
      const res = await api.patch(`/admin/payouts/${p.id}`, { status: next });
      setData((d) => d.map((x) => (x.id === p.id ? { ...x, ...res.data, organizer: x.organizer } : x)));
      showToast(`Payout ${next} — organizer notified`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
  const all = data || [];
  const sum = (s) => all.filter((p) => p.status === s).reduce((t, p) => t + p.amount, 0);
  return (
    <>
      <PageHeader eyebrow="Money" title="Payout requests" subtitle="Approve organizer withdrawals, then mark them paid once the transfer is sent." actions={<Segmented value={status} onChange={setStatus} options={[{ value: '', label: 'All' }, { value: 'requested', label: 'Requested' }, { value: 'approved', label: 'Approved' }, { value: 'paid', label: 'Paid' }, { value: 'rejected', label: 'Rejected' }]} />} />
      {!status && (
        <KpiGrid>
          <StatCard icon={Wallet} label="Awaiting review" value={money(sum('requested'))} loading={!data} />
          <StatCard icon={Check} label="Approved, not sent" value={money(sum('approved'))} loading={!data} />
          <StatCard icon={Send} label="Paid out" value={money(sum('paid'))} loading={!data} />
          <StatCard icon={X} label="Rejected" value={money(sum('rejected'))} loading={!data} />
        </KpiGrid>
      )}
      <Panel className="mt-5">
        {loading && !data ? <Skeleton className="h-60" /> : !all.length ? <EmptyState icon={Wallet} title="No payout requests" /> : (
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead><tr><th>Organizer</th><th>Requested</th><th>Destination</th><th>Status</th><th className="ps-num">Amount</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {all.map((p) => (
                  <tr key={p.id}>
                    <td><div className="flex items-center gap-3"><Avatar src={p.organizer?.avatar} name={p.organizer?.name} /><div><div className="strong">{p.organizer?.company || p.organizer?.name}</div><div className="ps-muted text-[11px]">{p.organizer?.email}</div></div></div></td>
                    <td>{fmtDate(p.createdAt)}</td>
                    <td>{p.accountDetails || '—'}{p.note && <div className="ps-muted text-[11px]">{p.note}</div>}</td>
                    <td><StatusBadge status={p.status} />{p.processedAt && <div className="ps-muted text-[10.5px] mt-1">{fmtDate(p.processedAt)}</div>}</td>
                    <td className="ps-num strong">{money(p.amount, p.currency, { cents: true })}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        {p.status === 'requested' && <><button className="ps-btn ps-btn-sm ps-btn-gold" onClick={() => update(p, 'approved')}><Check /> Approve</button><button className="ps-btn ps-btn-sm ps-btn-danger" onClick={() => update(p, 'rejected')}><X /> Reject</button></>}
                        {p.status === 'approved' && <button className="ps-btn ps-btn-sm ps-btn-gold" onClick={() => update(p, 'paid')}><Send /> Mark paid</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
