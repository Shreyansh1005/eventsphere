import React from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Receipt } from 'lucide-react';
import { api } from '../../api/client';
import { PageHeader, Panel, EmptyState, StatusBadge, useAsync, Skeleton, KpiGrid, StatCard } from '../../portal/ui';
import { money, fmtDateTime, METHOD_LABELS } from '../../lib/format';

export default function Payments() {
  const { data, loading } = useAsync(() => api.get('/me/payments'), []);
  const paid = (data || []).filter((p) => p.status === 'paid');
  const refunded = (data || []).filter((p) => p.status === 'refunded');
  return (
    <>
      <PageHeader eyebrow="Billing" title="Payments" subtitle="Every charge and refund on your account." />
      <KpiGrid>
        <StatCard icon={CreditCard} label="Total paid" value={money(paid.reduce((s, p) => s + p.amount, 0))} loading={loading && !data} />
        <StatCard icon={Receipt} label="Orders" value={paid.length} loading={loading && !data} />
        <StatCard icon={Receipt} label="Refunded" value={money(refunded.reduce((s, p) => s + p.amount, 0))} loading={loading && !data} />
        <StatCard icon={CreditCard} label="Free registrations" value={paid.filter((p) => p.amount === 0).length} loading={loading && !data} />
      </KpiGrid>
      <Panel className="mt-5" title="Transaction history">
        {loading && !data ? (
          <Skeleton className="h-48" />
        ) : !data?.length ? (
          <EmptyState icon={CreditCard} title="No payments yet" />
        ) : (
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr><th>Date</th><th>Event</th><th>Reference</th><th>Method</th><th>Status</th><th className="ps-num">Amount</th></tr>
              </thead>
              <tbody>
                {data.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap">{fmtDateTime(p.paidAt || p.createdAt)}</td>
                    <td className="strong">{p.event ? <Link to={`/events/${p.event.publicId}`} className="hover:underline">{p.event.title}</Link> : '—'}<div className="ps-muted text-[11px]">{p.registration?.orderNumber} · {p.registration?.quantity} ticket(s)</div></td>
                    <td className="font-mono text-[12px]">{p.reference}</td>
                    <td>{METHOD_LABELS[p.method] || p.method}{p.cardLast4 ? ` •••• ${p.cardLast4}` : ''}</td>
                    <td><StatusBadge status={p.status} /></td>
                    <td className="ps-num strong">{p.amount ? money(p.amount, p.currency, { cents: true }) : 'Free'}</td>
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
