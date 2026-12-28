import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, Smartphone, Landmark, Upload, Loader2, Send, Trash2, Info } from 'lucide-react';
import { api } from '../api/client';
import { money } from '../lib/format';
import { imageToDataUrl } from '../lib/image';

function CopyRow({ label, value, mono = true }) {
  const [done, setDone] = useState(false);
  if (!value) return null;
  const copy = () => {
    navigator.clipboard?.writeText(value);
    setDone(true);
    setTimeout(() => setDone(false), 1400);
  };
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0" style={{ borderColor: 'var(--ps-line)' }}>
      <div className="min-w-0">
        <div className="ps-label !text-[10px]">{label}</div>
        <div className={`text-[13.5px] font-bold break-all ${mono ? 'font-mono' : ''}`}>{value}</div>
      </div>
      <button type="button" className="ps-btn ps-btn-sm ps-btn-icon flex-shrink-0" onClick={copy} aria-label={`Copy ${label}`}>{done ? <Check /> : <Copy />}</button>
    </div>
  );
}

const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

/**
 * Pay-by-UPI / bank transfer screen. Shows where to pay, then collects the transaction reference.
 * `instructions` comes from the API (POST /checkout or GET /checkout/:id/instructions).
 */
export function DirectPayPanel({ payment, instructions: ins, onSubmitted }) {
  const upi = ins?.type === 'upi';
  const [ref, setRef] = useState('');
  const [payer, setPayer] = useState('');
  const [shot, setShot] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(payment?.status === 'failed' && payment.failureReason ? `The organizer couldn't confirm your last attempt: ${payment.failureReason}` : null);
  const amount = money(ins?.amount, ins?.currency, { cents: true });

  if (!ins) return <p className="ps-muted text-[13px]">Payment details are not available — contact the organizer.</p>;

  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      setShot(await imageToDataUrl(f, 1100));
    } catch (err) {
      setError(err.message);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.post(`/checkout/${payment._id || payment.id}/proof`, { reference: ref.replace(/\s+/g, ''), payerName: payer || undefined, screenshot: shot || undefined });
      onSubmitted?.(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const refOk = upi ? /^\d{12}$/.test(ref.replace(/\s+/g, '')) : /^[A-Za-z0-9-]{6,40}$/.test(ref.replace(/\s+/g, ''));

  return (
    <div className="ps-fade-in">
      <div className="ps-label mb-2">1 · Pay {amount}</div>
      <div className="rounded-2xl p-4 grid sm:grid-cols-[auto_1fr] gap-5 items-center" style={{ border: '1px solid var(--ps-line)', background: 'rgba(0,0,0,.25)' }}>
        {upi ? (
          <div className="mx-auto">
            <div className="bg-white p-3 rounded-xl" data-es-true-color=""><QRCodeSVG value={ins.link} size={168} level="M" /></div>
            <div className="text-center text-[11px] ps-muted mt-2">Scan with any UPI app</div>
          </div>
        ) : ins.qrImage ? (
          <div className="mx-auto">
            <img src={ins.qrImage} alt="Bank payment QR" className="w-[180px] h-[180px] object-contain bg-white p-2 rounded-xl" data-es-true-color="" />
            <div className="text-center text-[11px] ps-muted mt-2">Scan with your bank app</div>
          </div>
        ) : (
          <div className="mx-auto w-16 h-16 rounded-2xl grid place-items-center" style={{ background: 'rgba(224,165,63,.12)' }}><Landmark className="w-7 h-7" style={{ color: 'var(--ps-gold-hi)' }} /></div>
        )}
        <div className="min-w-0">
          {upi ? (
            <>
              <div className="flex flex-wrap gap-1.5 mb-2">{['GPay', 'PhonePe', 'Paytm', 'BHIM'].map((a) => <span key={a} className="ps-badge !text-[10.5px]">{a}</span>)}</div>
              <CopyRow label="UPI ID" value={ins.upiId} />
              <CopyRow label="Pay to" value={ins.payeeName} mono={false} />
              <CopyRow label="Amount" value={Number(ins.amount).toFixed(2)} />
              {isMobile() && <a href={ins.link} className="ps-btn ps-btn-gold w-full mt-3"><Smartphone /> Open UPI app</a>}
            </>
          ) : (
            <>
              <CopyRow label="Bank" value={ins.bankName} mono={false} />
              <CopyRow label="Account name" value={ins.accountName} mono={false} />
              <CopyRow label="IBAN" value={ins.iban} />
              <CopyRow label="Account number" value={ins.accountNumber} />
              <CopyRow label="IFSC / SWIFT" value={ins.ifsc} />
              <CopyRow label="Amount" value={`${Number(ins.amount).toFixed(2)} ${ins.currency}`} />
            </>
          )}
          <CopyRow label="Add this in the payment note" value={ins.note} />
        </div>
      </div>
      {ins.instructions && <p className="flex gap-2 text-[12.5px] ps-soft mt-3"><Info className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: 'var(--ps-gold-hi)' }} />{ins.instructions}</p>}

      <form onSubmit={submit} className="mt-5">
        <div className="ps-label mb-2">2 · Tell the organizer you've paid</div>
        {error && <div className="mb-3 rounded-xl p-3 text-[13px]" style={{ background: 'rgba(239,111,108,.1)', border: '1px solid rgba(239,111,108,.3)', color: '#ffb4b0' }} role="alert">{error}</div>}
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="ps-field">
            <span className="ps-label">{upi ? 'UPI transaction ID (UTR)' : 'Transaction reference'}</span>
            <input className="ps-input font-mono" inputMode={upi ? 'numeric' : 'text'} value={ref} onChange={(e) => setRef(upi ? e.target.value.replace(/[^\d\s]/g, '').slice(0, 14) : e.target.value.slice(0, 40))} placeholder={upi ? '12 digits, e.g. 412345678901' : 'From your bank receipt'} required />
            <span className="ps-hint">{upi ? 'In your UPI app: open the payment → “UPI transaction ID” or “UTR”.' : 'Shown on the transfer confirmation in your bank app.'}</span>
          </label>
          <label className="ps-field">
            <span className="ps-label">Paid from (name)</span>
            <input className="ps-input" value={payer} onChange={(e) => setPayer(e.target.value)} placeholder="Name on the paying account" />
          </label>
        </div>
        <div className="flex items-center gap-3 mt-3">
          {shot ? (
            <>
              <img src={shot} alt="Payment screenshot" className="w-14 h-14 rounded-lg object-cover" />
              <button type="button" className="ps-btn ps-btn-sm ps-btn-ghost" onClick={() => setShot('')}><Trash2 /> Remove screenshot</button>
            </>
          ) : (
            <label className="ps-btn ps-btn-sm cursor-pointer"><Upload /> Add payment screenshot (optional)<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={pick} /></label>
          )}
        </div>
        <button className="ps-btn ps-btn-gold w-full mt-5 !h-12 !text-[14px]" disabled={busy || !refOk}>
          {busy ? <Loader2 className="animate-spin" /> : <Send />} {busy ? 'Sending…' : "I've paid — send for confirmation"}
        </button>
        <p className="ps-hint text-center mt-2">Your tickets are issued as soon as the organizer confirms the payment.</p>
      </form>
    </div>
  );
}

export default DirectPayPanel;