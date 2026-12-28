import React, { useState } from 'react';
import { Wallet, Landmark, Clock, CheckCircle2, ArrowDownToLine } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Panel, EmptyState, StatusBadge, useAsync, KpiGrid, StatCard, Modal, Field, LoadingGrid } from '../../portal/ui';
import { money, fmtDate } from '../../lib/format';

export default function OrgPayouts() {
  const { showToast } = useToast();
  const { data, loading, reload } = useAsync(() => api.get('/organizer/payouts'), []);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ amount: '', accountDetails: '', note: '' });
  if (loading && !data) return <LoadingGrid />;
  const { balance, payouts, minimum, currency } = data;

  const request = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/organizer/payouts', { ...form, amount: Number(form.amount) || balance.available });
      showToast(res.message);
      setOpen(false);
      reload(true);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      <PageHeader eyebrow="Money" title="Payouts" subtitle={`Request a transfer of your available earnings. Minimum payout ${money(minimum, currency)}. Admins review and send payouts.`} actions={<button className="ps-btn ps-btn-gold" disabled={balance.available < minimum} onClick={() => { setForm({ amount: String(balance.available), accountDetails: '', note: '' }); setOpen(true); }}><ArrowDownToLine /> Request payout</button>} />
      <KpiGrid>
        <StatCard icon={Wallet} label="Available to withdraw" value={money(balance.available, currency)} />
        <StatCard icon={Clock} label="In review" value={money(balance.pending, currency)} />
        <StatCard icon={CheckCircle2} label="Paid out" value={money(balance.paidOut, currency)} />
        <StatCard icon={Landmark} label="Lifetime net earnings" value={money(balance.earned, currency)} hint={`${money(balance.gross, currency)} gross − ${money(balance.fees, currency)} fees`} />
      </KpiGrid>
      <Panel className="mt-5" title="Payout history">
        {!payouts.length ? <EmptyState icon={Wallet} title="No payouts yet">Once you've sold tickets, request your first payout here.</EmptyState> : (
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead><tr><th>Requested</th><th>Destination</th><th>Status</th><th>Processed</th><th className="ps-num">Amount</th></tr></thead>
              <tbody>
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td>{fmtDate(p.createdAt)}</td>
                    <td>{p.accountDetails || p.method.replace('_', ' ')}{p.note && <div className="ps-muted text-[11px]">{p.note}</div>}</td>
                    <td><StatusBadge status={p.status} /></td>
                    <td>{p.processedAt ? fmtDate(p.processedAt) : '—'}</td>
                    <td className="ps-num strong">{money(p.amount, p.currency, { cents: true })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Modal open={open} onClose={() => setOpen(false)} title="Request payout" subtitle={`Available: ${money(balance.available, currency, { cents: true })}`}>
        <form onSubmit={request} className="space-y-4">
          <Field label={`Amount (${currency})`}><input type="number" step="0.01" min={minimum} max={balance.available} className="ps-input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></Field>
          <Field label="Bank account / IBAN" hint="Shown to admins only"><input className="ps-input" value={form.accountDetails} onChange={(e) => setForm({ ...form, accountDetails: e.target.value })} placeholder="SA03 8000 0000 6080 1016 7519" required /></Field>
          <Field label="Note (optional)"><input className="ps-input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          <button className="ps-btn ps-btn-gold w-full"><ArrowDownToLine /> Submit request</button>
        </form>
      </Modal>
    </>
  );
}
