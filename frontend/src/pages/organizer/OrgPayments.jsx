import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Receipt, DollarSign, RotateCcw, Percent, Search, ShieldCheck, Check, X, Copy, Image as ImageIcon, QrCode, Landmark } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Panel, EmptyState, StatusBadge, useAsync, Skeleton, KpiGrid, StatCard, Segmented, Modal, Field } from '../../portal/ui';
import { Donut } from '../../portal/charts';
import { money, fmtDateTime, METHOD_LABELS } from '../../lib/format';

/** Totals per currency, e.g. "SAR 1,200 + ₹998" */
function perCurrency(rows, key) {
  const m = {};
  for (const p of rows) m[p.currency || 'USD'] = (m[p.currency || 'USD'] || 0) + (p[key] || 0);
  const parts = Object.entries(m).filter(([, v]) => v);
  return parts.length ? parts.map(([c, v]) => money(v, c)).join(' + ') : money(0);
}

/** UPI / bank payments buyers have reported — the organizer checks their account and confirms */
function VerifyQueue() {
  const { showToast } = useToast();
  const [status, setStatus] = useState('submitted');
  const { data, loading, reload } = useAsync(() => api.get(`/organizer/payment-reviews?status=${status}`), [status]);
  const [busy, setBusy] = useState(null);
  const [reject, setReject] = useState(null);
  const [reason, setReason] = useState('');
  const [shot, setShot] = useState(null);
  const items = data?.items || [];

  const approve = async (p) => {
    setBusy(p._id);
    try {
      const res = await api.post(`/organizer/payments/${p._id}/approve`);
      showToast(res.message);
      reload(true);
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };
  const doReject = async () => {
    setBusy(reject._id);
    try {
      const res = await api.post(`/organizer/payments/${reject._id}/reject`, { reason });
      showToast(res.message, 'info');
      setReject(null);
      setReason('');
      reload(true);
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Panel
      title={<span className="flex items-center gap-2"><ShieldCheck className="w-4 h-4" style={{ color: 'var(--ps-gold-hi)' }} /> UPI & bank payments to verify {data?.pending > 0 && <span className="ps-badge warn">{data.pending}</span>}</span>}
      subtitle="Check that each amount reached your UPI app or bank account with this transaction ID, then confirm — the buyer's tickets are issued instantly. Reject if you can't find it; the buyer can resend the right ID."
      actions={<Segmented value={status} onChange={setStatus} options={[{ value: 'submitted', label: 'To verify' }, { value: 'paid', label: 'Confirmed' }, { value: 'failed', label: 'Rejected' }]} />}
    >
      {loading && !data ? <Skeleton className="h-32" /> : items.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={status === 'submitted' ? 'Nothing to verify' : 'Nothing here yet'}>{status === 'submitted' ? 'When a buyer pays you by UPI or bank transfer, it shows up here for you to confirm.' : ''}</EmptyState>
      ) : (
        <div className="space-y-3">
          {items.map((p) => (
            <div key={p._id} className="rounded-2xl p-4 grid md:grid-cols-[minmax(0,1fr)_auto] gap-4 items-center" style={{ border: '1px solid var(--ps-line)', background: 'rgba(0,0,0,.2)' }}>
              <div className="min-w-0 grid sm:grid-cols-[auto_minmax(0,1fr)] gap-4 items-start">
                <div className="w-11 h-11 rounded-xl grid place-items-center" style={{ background: 'rgba(224,165,63,.12)', color: 'var(--ps-gold-hi)' }}>{p.method === 'upi' ? <QrCode className="w-5 h-5" /> : <Landmark className="w-5 h-5" />}</div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-[18px] font-extrabold" style={{ color: 'var(--ps-gold-hi)' }}>{money(p.amount, p.currency, { cents: true })}</span>
                    <span className="font-bold text-[13.5px]">{p.registration?.buyerName}</span>
                    <span className="ps-muted text-[12px]">{p.registration?.buyerEmail}{p.registration?.buyerPhone ? ` · ${p.registration.buyerPhone}` : ''}</span>
                  </div>
                  <div className="ps-muted text-[12px] mt-1 truncate">{p.event?.title} · {p.registration?.orderNumber} · {p.registration?.quantity} ticket(s) · {METHOD_LABELS[p.method]}</div>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="ps-label !text-[10px]">{p.method === 'upi' ? 'UTR' : 'Ref'}</span>
                    <span className="font-mono font-bold text-[14px] tracking-wide">{p.proof?.reference}</span>
                    <button className="ps-btn ps-btn-ghost ps-btn-icon !w-7 !h-7" onClick={() => { navigator.clipboard?.writeText(p.proof?.reference || ''); showToast('Copied', 'info'); }} aria-label="Copy reference"><Copy /></button>
                    {p.proof?.payerName && <span className="ps-muted text-[12px]">from {p.proof.payerName}</span>}
                    <span className="ps-muted text-[12px]">· {fmtDateTime(p.proof?.submittedAt)}</span>
                    {p.proof?.screenshot && <button className="ps-btn ps-btn-sm" onClick={() => setShot(p.proof.screenshot)}><ImageIcon /> Screenshot</button>}
                  </div>
                  {p.status === 'failed' && p.failureReason && <div className="text-[12px] mt-1.5" style={{ color: 'var(--ps-bad)' }}>Rejected: {p.failureReason}</div>}
                </div>
              </div>
              {status === 'submitted' ? (
                <div className="flex gap-2 md:flex-col">
                  <button className="ps-btn ps-btn-gold" disabled={busy === p._id} onClick={() => approve(p)}><Check /> Confirm received</button>
                  <button className="ps-btn" disabled={busy === p._id} onClick={() => setReject(p)}><X /> Not received</button>
                </div>
              ) : <StatusBadge status={p.status} />}
            </div>
          ))}
        </div>
      )}

      <Modal open={!!reject} onClose={() => setReject(null)} title="Payment not received?" subtitle="The buyer is told why and can send the correct transaction ID." footer={<><button className="ps-btn" onClick={() => setReject(null)}>Cancel</button><button className="ps-btn ps-btn-gold" disabled={!!busy} onClick={doReject}>Reject payment</button></>}>
        <Field label="Reason shown to the buyer"><textarea className="ps-textarea" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="No payment with this UTR reached our account." /></Field>
      </Modal>
      <Modal open={!!shot} onClose={() => setShot(null)} title="Payment screenshot" width={520}>
        {shot && <img src={shot} alt="Payment screenshot" className="w-full rounded-xl" />}
      </Modal>
    </Panel>
  );
}

export default function OrgPayments() {
  const [params] = useSearchParams();
  const { data, loading } = useAsync(() => api.get('/organizer/payments'), []);
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const list = data || [];
  const paid = list.filter((p) => p.status === 'paid');
  const methods = useMemo(() => {
    const m = {};
    for (const p of paid) if (p.amount > 0) m[p.method] = (m[p.method] || 0) + p.amount;
    return Object.entries(m).map(([k, v]) => ({ name: METHOD_LABELS[k] || k, value: Math.round(v) }));
  }, [paid]);
  const rows = list.filter((p) => (status === 'all' || p.status === status) && (!q || [p.user?.name, p.user?.email, p.reference, p.event?.title].some((v) => v?.toLowerCase().includes(q.toLowerCase()))));

  return (
    <>
      <PageHeader eyebrow="Money" title="Orders & payments" subtitle="Every transaction across your events, with fees and your net earnings." actions={<Link to="/organizer/payouts" className="ps-btn ps-btn-gold"><DollarSign /> Payouts</Link>} />
      <KpiGrid>
        <StatCard icon={DollarSign} label="Gross collected" value={perCurrency(paid, 'amount')} loading={loading && !data} />
        <StatCard icon={DollarSign} label="Your net" value={perCurrency(paid, 'organizerNet')} loading={loading && !data} />
        <StatCard icon={Percent} label="Platform fees" value={perCurrency(paid, 'platformFee')} loading={loading && !data} />
        <StatCard icon={RotateCcw} label="Refunded" value={perCurrency(list.filter((p) => p.status === 'refunded'), 'amount')} loading={loading && !data} />
      </KpiGrid>
      <div className="mt-5" id="verify" ref={(el) => params.get('tab') === 'verify' && el?.scrollIntoView({ block: 'start' })}><VerifyQueue /></div>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-5 mt-5 items-start">
        <Panel title="Transactions" actions={<Segmented value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'paid', label: 'Paid' }, { value: 'submitted', label: 'Verifying' }, { value: 'refunded', label: 'Refunded' }]} />}>
          <div className="ps-search !max-w-none mb-3"><Search className="w-4 h-4" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search buyer, reference or event" /></div>
          {loading && !data ? <Skeleton className="h-64" /> : rows.length === 0 ? <EmptyState icon={Receipt} title="No transactions" /> : (
            <div className="ps-table-wrap">
              <table className="ps-table">
                <thead><tr><th>Date</th><th>Buyer</th><th>Event</th><th>Method</th><th>Status</th><th className="ps-num">Amount</th><th className="ps-num">Fee</th><th className="ps-num">Net</th></tr></thead>
                <tbody>
                  {rows.slice(0, 200).map((p) => (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap">{fmtDateTime(p.paidAt || p.createdAt)}</td>
                      <td><div className="strong">{p.user?.name}</div><div className="ps-muted text-[11px]">{p.registration?.orderNumber}</div></td>
                      <td>{p.event ? <Link className="hover:underline" to={`/organizer/events/${p.event.publicId}?tab=orders`}>{p.event.title}</Link> : '—'}</td>
                      <td>{METHOD_LABELS[p.method] || p.method}</td>
                      <td><StatusBadge status={p.status} /></td>
                      <td className="ps-num strong">{money(p.amount, p.currency, { cents: true })}</td>
                      <td className="ps-num">{money(p.platformFee, p.currency, { cents: true })}</td>
                      <td className="ps-num">{money(p.organizerNet, p.currency, { cents: true })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel title="Payment methods">{methods.length ? <Donut data={methods} format={(v) => money(v)} centerLabel="Collected" /> : <EmptyState title="No paid orders yet" />}</Panel>
      </div>
    </>
  );
}