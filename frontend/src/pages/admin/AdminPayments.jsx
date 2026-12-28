import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, DollarSign, Landmark, RotateCcw, Receipt } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Panel, EmptyState, StatusBadge, useAsync, Skeleton, KpiGrid, StatCard, Segmented, Confirm } from '../../portal/ui';
import { money, fmtDateTime, METHOD_LABELS } from '../../lib/format';

export default function AdminPayments() {
  const { showToast } = useToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [refund, setRefund] = useState(null);
  const { data, loading, reload } = useAsync(() => api.get(`/admin/payments?page=${page}&limit=50${status ? `&status=${status}` : ''}`), [status, page]);
  const t = data?.totals;

  const doRefund = async () => {
    try {
      const res = await api.post(`/organizer/orders/${refund.registration.id || refund.registration._id}/refund`, { reason: 'Refunded by platform admin' });
      showToast(res.message);
      reload(true);
    } catch (err) {
      showToast(err.message, 'error');
    }
    setRefund(null);
  };

  return (
    <>
      <PageHeader eyebrow="Money" title="Payments" subtitle="All transactions processed on EventSphere, with the platform fee taken on each." actions={<Link to="/admin/settings" className="ps-btn"><Landmark /> Fees & methods</Link>} />
      <KpiGrid>
        <StatCard icon={DollarSign} label="Gross processed" value={money(t?.gross)} loading={!t} />
        <StatCard icon={Landmark} label="Platform fees earned" value={money(t?.fees)} loading={!t} />
        <StatCard icon={Receipt} label="Owed to organizers" value={money(t?.net)} loading={!t} />
        <StatCard icon={RotateCcw} label="Refunded" value={money(t?.refunded)} hint={t ? `${t.refunds} refunds` : ''} loading={!t} />
      </KpiGrid>
      <Panel className="mt-5" title="Transactions" actions={<Segmented value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: '', label: 'All' }, { value: 'paid', label: 'Paid' }, { value: 'refunded', label: 'Refunded' }, { value: 'pending', label: 'Pending' }]} />}>
        {loading && !data ? <Skeleton className="h-72" /> : !data?.items.length ? <EmptyState icon={CreditCard} title="No transactions" /> : (
          <>
            <div className="ps-table-wrap">
              <table className="ps-table">
                <thead><tr><th>Date</th><th>Reference</th><th>Buyer</th><th>Event / organizer</th><th>Method</th><th>Status</th><th className="ps-num">Amount</th><th className="ps-num">Fee</th><th></th></tr></thead>
                <tbody>
                  {data.items.map((p) => (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap">{fmtDateTime(p.paidAt || p.createdAt)}</td>
                      <td className="font-mono text-[11.5px]">{p.reference}<div className="ps-muted">{p.provider}</div></td>
                      <td><div className="strong">{p.user?.name}</div><div className="ps-muted text-[11px]">{p.user?.email}</div></td>
                      <td><div className="strong truncate max-w-[220px]">{p.event?.title || '—'}</div><div className="ps-muted text-[11px]">{p.organizer?.company || p.organizer?.name}</div></td>
                      <td>{METHOD_LABELS[p.method] || p.method}{p.cardLast4 ? ` •••• ${p.cardLast4}` : ''}</td>
                      <td><StatusBadge status={p.status} /></td>
                      <td className="ps-num strong">{money(p.amount, p.currency, { cents: true })}</td>
                      <td className="ps-num">{money(p.platformFee, p.currency, { cents: true })}</td>
                      <td className="text-right">{p.status === 'paid' && p.amount > 0 && p.registration && <button className="ps-btn ps-btn-ghost ps-btn-sm" onClick={() => setRefund(p)}><RotateCcw /> Refund</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between mt-4 text-[12px] ps-muted">
              <span>Page {data.page} · {data.total} transactions</span>
              <div className="flex gap-2">
                <button className="ps-btn ps-btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                <button className="ps-btn ps-btn-sm" disabled={page * data.limit >= data.total} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          </>
        )}
      </Panel>
      <Confirm open={!!refund} onClose={() => setRefund(null)} danger title={`Refund ${money(refund?.amount, refund?.currency, { cents: true })}?`} confirmLabel="Issue refund" onConfirm={doRefund} message={`${refund?.user?.name}'s order for ${refund?.event?.title} is voided, seats are released and both buyer and organizer are notified.`} />
    </>
  );
}
