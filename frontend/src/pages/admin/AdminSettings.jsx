import React, { useEffect, useState } from 'react';
import { Save, CreditCard, Percent, ShieldCheck } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useMeta } from '../../context/MetaContext';
import { PageHeader, Panel, Field, Toggle, Skeleton } from '../../portal/ui';
import { money, METHOD_LABELS } from '../../lib/format';

const CURRENCIES = ['USD', 'SAR', 'AED', 'EUR', 'GBP', 'INR', 'QAR', 'KWD'];

export default function AdminSettings() {
  const { showToast } = useToast();
  const { meta, reloadMeta } = useMeta();
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api.get('/admin/settings').then(setS).catch((e) => showToast(e.message, 'error'));
  }, [showToast]);
  if (!s) return <Skeleton className="h-[60vh]" />;
  const set = (k) => (v) => setS((x) => ({ ...x, [k]: v?.target ? (v.target.type === 'number' ? Number(v.target.value) : v.target.value) : v }));
  const save = async () => {
    setBusy(true);
    try {
      await api.put('/admin/settings', s);
      await reloadMeta();
      showToast('Platform settings saved');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const example = 100;
  const fee = Math.round((example * s.platformFeePercent / 100 + s.platformFeeFixed) * 100) / 100;
  return (
    <>
      <PageHeader eyebrow="System" title="Platform settings" subtitle="Fees, payment options and marketplace rules. Changes apply to new orders immediately." actions={<button className="ps-btn ps-btn-gold" onClick={save} disabled={busy}><Save /> {busy ? 'Saving…' : 'Save settings'}</button>} />
      <div className="grid xl:grid-cols-2 gap-5">
        <Panel title="Fees & currency" subtitle="How the platform earns on every paid ticket">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Platform name"><input className="ps-input" value={s.platformName} onChange={set('platformName')} /></Field>
            <Field label="Default currency"><select className="ps-select" value={s.currency} onChange={set('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Fee %" hint="Of the ticket subtotal"><input type="number" min="0" max="50" step="0.1" className="ps-input" value={s.platformFeePercent} onChange={set('platformFeePercent')} /></Field>
            <Field label="Fixed fee per order"><input type="number" min="0" step="0.05" className="ps-input" value={s.platformFeeFixed} onChange={set('platformFeeFixed')} /></Field>
            <Field label="Minimum payout"><input type="number" min="0" className="ps-input" value={s.payoutMinimum} onChange={set('payoutMinimum')} /></Field>
            <Field label="Support email"><input className="ps-input" value={s.supportEmail} onChange={set('supportEmail')} /></Field>
          </div>
          <Toggle label="Pass fees on to buyers" hint="Adds the platform fee at checkout instead of deducting it from the organizer" checked={s.passFeesToBuyer} onChange={set('passFeesToBuyer')} />
          <div className="mt-3 rounded-2xl p-4 text-[13px]" style={{ background: 'rgba(224,165,63,.07)', border: '1px solid var(--ps-line)' }}>
            <div className="flex items-center gap-2 font-bold mb-1"><Percent className="w-4 h-4" style={{ color: 'var(--ps-gold-hi)' }} /> Example on a {money(example, s.currency)} order</div>
            <div className="ps-soft">Platform keeps <b>{money(fee, s.currency, { cents: true })}</b>. {s.passFeesToBuyer ? `Buyer pays ${money(example + fee, s.currency, { cents: true })}, organizer receives ${money(example, s.currency)}.` : `Buyer pays ${money(example, s.currency)}, organizer receives ${money(example - fee, s.currency, { cents: true })}.`}</div>
          </div>
        </Panel>
        <Panel title="Payment methods" subtitle={meta.stripe ? 'Card payments run through Stripe Checkout (STRIPE_SECRET_KEY set).' : 'Running the built-in simulated gateway. Add STRIPE_SECRET_KEY on the server for live card payments.'}>
          <div className="space-y-1">
            {Object.keys(s.paymentMethods).map((k) => (
              <Toggle key={k} label={METHOD_LABELS[k] || k} hint={k === 'card' ? 'Visa, Mastercard, Amex' : k === 'mada' ? 'Saudi debit network' : k === 'stc_pay' ? 'Saudi mobile wallet' : k === 'bank_transfer' ? 'Paid to the organizer’s bank · organizer confirms' : k === 'upi' ? 'GPay, PhonePe, Paytm · INR · paid to the organizer’s UPI ID' : 'Wallet checkout'} checked={s.paymentMethods[k]} onChange={(v) => setS((x) => ({ ...x, paymentMethods: { ...x.paymentMethods, [k]: v } }))} />
            ))}
          </div>
          <div className="ps-hint mt-3 flex items-center gap-1.5"><CreditCard className="w-3.5 h-3.5" /> Simulator test cards: 4242 4242 4242 4242 approves · 4000 0000 0000 0002 declines</div>
        </Panel>
        <Panel title="Marketplace rules">
          <Toggle label="Review events before they go live" hint="New published events wait in Events → Awaiting review" checked={s.requireEventApproval} onChange={set('requireEventApproval')} />
          <Toggle label="Open organizer sign-ups" hint="When off, only admins can grant organizer access" checked={s.allowOrganizerSignup} onChange={set('allowOrganizerSignup')} />
          <div className="ps-hint mt-3 flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" /> Admin self-registration always requires the server's ADMIN_SECRET.</div>
        </Panel>
      </div>
    </>
  );
}