import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { X, Minus, Plus, CreditCard, Lock, CheckCircle2, ChevronLeft, Smartphone, Landmark, Ticket, ShieldCheck, Loader2, QrCode, Hourglass, Info } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import { money, METHOD_LABELS } from '../lib/format';
import { TicketArt } from '../tickets/TicketArt';
import { methodsForEvent, buyerFeeFor, mergeCheckout, tierCurrency, DIRECT_METHODS } from '../tickets/designDefaults';
import { DirectPayPanel } from './DirectPayPanel';

const METHOD_ICONS = { card: CreditCard, mada: CreditCard, apple_pay: Smartphone, google_pay: Smartphone, stc_pay: Smartphone, upi: QrCode, bank_transfer: Landmark };

const fmtCard = (v) => v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
const fmtExp = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

/**
 * Three-step checkout: choose tickets → pay → confirmed tickets.
 * Works with the simulated gateway (card form here) or Stripe Checkout (redirect).
 */
export function CheckoutModal({ event, onClose, onComplete }) {
  const { user } = useAuth();
  const { meta } = useMeta();
  const [step, setStep] = useState('select');
  const [qty, setQty] = useState({});
  const [buyer, setBuyer] = useState({ name: user?.name || '', email: user?.email || '' });
  const [method, setMethod] = useState(() => methodsForEvent(event, meta.paymentMethods)[0] || 'card');
  const [phone, setPhone] = useState(user?.phone || '');
  const [agreed, setAgreed] = useState(false);
  const [card, setCard] = useState({ number: '', expiry: '', cvc: '', name: user?.name || '' });
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState(event);
  const [note, setNote] = useState(null);

  // Refresh availability when the modal opens
  useEffect(() => {
    api.get(`/events/${event.id}`).then(setFresh).catch(() => {});
    api.post(`/events/${event.id}/view`).catch(() => {});
    const onKey = (e) => e.key === 'Escape' && step !== 'paying' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id]);

  const tiers = (fresh.ticketTypes || []).filter((t) => t.active !== false);
  const curOf = (t) => tierCurrency(t, fresh, meta.currency);
  const multiCurrency = new Set(tiers.map(curOf)).size > 1;
  const items = tiers.filter((t) => qty[t._id] > 0).map((t) => ({ ticketTypeId: t._id, qty: qty[t._id], price: t.price, name: t.name }));
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const co = mergeCheckout(fresh.checkout);
  const previewTier = tiers.find((t) => qty[t._id] > 0) || tiers[0];
  // one order = one currency (each tier can be priced in its own)
  const cur = previewTier ? curOf(previewTier) : fresh.currency || meta.currency;
  const methods = methodsForEvent(fresh, meta.paymentMethods, { currency: cur });
  const fee = buyerFeeFor(fresh, meta, subtotal, cur);
  const total = subtotal + fee;
  const count = items.reduce((s, i) => s + i.qty, 0);

  const bump = (t, d) => {
    const left = t.quantity - t.sold;
    const mixed = d > 0 && tiers.some((x) => qty[x._id] > 0 && curOf(x) !== curOf(t));
    if (mixed) {
      // switching currency starts a fresh selection
      setQty({ [t._id]: 1 });
      setNote(`Switched to ${curOf(t)} tickets — tickets in different currencies are bought in separate orders.`);
      return;
    }
    setNote(null);
    setQty((q) => ({ ...q, [t._id]: Math.max(0, Math.min((q[t._id] || 0) + d, t.maxPerOrder || 10, left)) }));
  };

  useEffect(() => {
    // pre-select one of the cheapest tier for convenience
    if (tiers.length && !Object.keys(qty).length) {
      const first = tiers.find((t) => t.quantity - t.sold > 0);
      if (first) setQty({ [first._id]: 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh]);

  useEffect(() => {
    if (methods.length && !methods.includes(method)) setMethod(methods[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [methods.join(), method]);

  const celebrate = () => confetti({ particleCount: 110, spread: 75, origin: { y: 0.6 }, colors: ['#f7c65f', '#e0a53f', '#ffe9a8', '#ff9d2e'] });

  const startCheckout = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await api.post('/checkout', { eventId: fresh.id, items: items.map(({ ticketTypeId, qty: q }) => ({ ticketTypeId, qty: q })), method, buyerName: buyer.name, buyerEmail: buyer.email, buyerPhone: co.collectPhone ? phone.trim() : undefined });
      const data = res.data;
      setOrder(data);
      if (data.next === 'done') {
        setStep('done');
        celebrate();
        onComplete?.(data.registration);
      } else if (data.next === 'redirect') {
        window.location.href = data.redirectUrl;
      } else if (data.next === 'direct') {
        setStep('direct');
      } else {
        setStep('pay');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const pay = async (e) => {
    e?.preventDefault();
    setError(null);
    setStep('paying');
    try {
      const res = await api.post(`/checkout/${order.payment._id || order.payment.id}/pay`, { card: { number: card.number, expiry: card.expiry, cvc: card.cvc } });
      setOrder((o) => ({ ...o, ...res.data }));
      setStep('done');
      celebrate();
      onComplete?.(res.data.registration);
    } catch (err) {
      setError(err.message);
      setStep('pay');
    }
  };

  const isCard = method === 'card' || method === 'mada';
  const phoneOk = !co.collectPhone || /^[+\d][\d\s()-]{6,}$/.test(phone.trim());
  const canContinue = count > 0 && buyer.name.trim() && /\S+@\S+\.\S+/.test(buyer.email) && phoneOk && (!co.terms || agreed);

  return (
    <div className="ps-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && step !== 'paying' && onClose()}>
      <div className="ps-modal" style={{ maxWidth: 880 }} role="dialog" aria-modal="true" aria-label={`Get tickets for ${fresh.title}`}>
        <div className="grid md:grid-cols-[minmax(0,1fr)_320px]">
          {/* Main column */}
          <div className="p-5 md:p-7 min-w-0">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2">
                {(step === 'pay' || step === 'direct') && <button className="ps-icon-btn" onClick={() => setStep('select')} aria-label="Back"><ChevronLeft className="w-4 h-4" /></button>}
                <div>
                  <div className="ps-eyebrow">{step === 'select' ? 'Step 1 of 2 · Tickets' : step === 'done' ? 'Confirmed' : step === 'submitted' ? 'Payment sent' : 'Step 2 of 2 · Payment'}</div>
                  <h3 className="ps-title text-[1.5rem] mt-1">{step === 'done' ? "You're in!" : step === 'select' ? 'Choose your tickets' : step === 'submitted' ? 'Almost there' : step === 'direct' ? (method === 'upi' ? 'Pay with UPI' : 'Pay by bank transfer') : 'Secure payment'}</h3>
                </div>
              </div>
              <button className="ps-icon-btn" onClick={onClose} disabled={step === 'paying'} aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            {error && <div className="mb-4 rounded-xl p-3 text-[13px]" style={{ background: 'rgba(239,111,108,.1)', border: '1px solid rgba(239,111,108,.3)', color: '#ffb4b0' }} role="alert">{error}</div>}

            {step === 'select' && (
              <>
                {note && <div className="mb-3 rounded-xl p-3 text-[12.5px] flex gap-2 ps-soft" style={{ border: '1px solid rgba(247,198,95,.35)', background: 'rgba(224,165,63,.08)' }}><Info className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: 'var(--ps-gold-hi)' }} />{note}</div>}
                <div className="space-y-2.5">
                  {tiers.map((t) => {
                    const left = t.quantity - t.sold;
                    const n = qty[t._id] || 0;
                    return (
                      <div key={t._id} className="rounded-2xl p-4 flex items-center gap-4 transition-all" style={{ border: `1px solid ${n ? 'rgba(247,198,95,.55)' : 'var(--ps-line)'}`, background: n ? 'rgba(224,165,63,.08)' : 'rgba(0,0,0,.25)', opacity: left <= 0 ? 0.5 : 1 }}>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[14.5px]">{t.name}</span>
                            {left <= 0 ? <span className="ps-badge bad">Sold out</span> : left <= 20 && <span className="ps-badge warn">{left} left</span>}
                          </div>
                          {t.description && <div className="ps-muted text-[12.5px] mt-0.5">{t.description}</div>}
                          <div className="font-extrabold text-[15px] mt-1.5 flex items-center gap-2" style={{ color: 'var(--ps-gold-hi)' }}>{t.price ? money(t.price, curOf(t)) : 'Free'}{multiCurrency && t.price > 0 && <span className="ps-badge !text-[10px]">{curOf(t)}</span>}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button className="ps-btn ps-btn-icon" onClick={() => bump(t, -1)} disabled={!n} aria-label={`Fewer ${t.name}`}><Minus /></button>
                          <span className="w-7 text-center font-extrabold tabular-nums">{n}</span>
                          <button className="ps-btn ps-btn-icon" onClick={() => bump(t, 1)} disabled={left <= 0 || n >= Math.min(t.maxPerOrder || 10, left)} aria-label={`More ${t.name}`}><Plus /></button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="grid sm:grid-cols-2 gap-3 mt-5">
                  <label className="ps-field"><span className="ps-label">Ticket holder</span><input className="ps-input" value={buyer.name} onChange={(e) => setBuyer({ ...buyer, name: e.target.value })} /></label>
                  <label className="ps-field"><span className="ps-label">Send tickets to</span><input type="email" className="ps-input" value={buyer.email} onChange={(e) => setBuyer({ ...buyer, email: e.target.value })} /></label>
                  {co.collectPhone && <label className="ps-field sm:col-span-2"><span className="ps-label">Mobile number</span><input type="tel" className="ps-input" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+966 5x xxx xxxx" />{phone && !phoneOk && <span className="ps-hint" style={{ color: 'var(--ps-bad)' }}>Enter a valid phone number</span>}</label>}
                </div>
                {total > 0 && (
                  <div className="mt-5">
                    <div className="ps-label mb-2">Pay with</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {methods.map((m) => {
                        const Icon = METHOD_ICONS[m] || CreditCard;
                        return (
                          <button key={m} type="button" onClick={() => setMethod(m)} className="rounded-xl px-3 py-2.5 flex items-center gap-2 text-[13px] font-bold transition-all" style={{ border: `1px solid ${method === m ? 'var(--ps-gold)' : 'var(--ps-line)'}`, background: method === m ? 'rgba(224,165,63,.12)' : 'transparent', color: method === m ? '#ffe3a3' : 'var(--ps-ink-2)' }}>
                            <Icon className="w-4 h-4" /> {METHOD_LABELS[m]}{m === 'upi' && <span className="text-[10.5px] font-semibold ps-muted">GPay · PhonePe</span>}
                          </button>
                        );
                      })}
                    </div>
                    {!methods.length && <p className="text-[12.5px] mt-2" style={{ color: 'var(--ps-bad)' }}>No payment method is available for {cur} tickets yet — please contact the organizer.</p>}
                    {DIRECT_METHODS.includes(method) && <p className="ps-hint mt-2">You'll pay the organizer directly{method === 'upi' ? ' with any UPI app' : ''}, then enter the transaction ID. Tickets are issued once the organizer confirms.</p>}
                  </div>
                )}
                {co.refundPolicy && <div className="mt-5 rounded-xl p-3 text-[12.5px] ps-soft" style={{ border: '1px solid var(--ps-line)' }}><b className="block text-[11px] uppercase tracking-wider ps-muted mb-1">Refund policy</b>{co.refundPolicy}</div>}
                {co.terms && (
                  <label className="mt-3 flex items-start gap-2.5 text-[12.5px] ps-soft cursor-pointer">
                    <input type="checkbox" className="mt-0.5" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                    <span>I agree to the organizer's terms.<details className="mt-1"><summary className="cursor-pointer ps-muted">Read terms</summary><div className="mt-1 whitespace-pre-line max-h-32 overflow-auto">{co.terms}</div></details></span>
                  </label>
                )}
                <button className="ps-btn ps-btn-gold w-full mt-6 !h-12 !text-[14px]" disabled={!canContinue || busy || (total > 0 && !methods.length)} onClick={startCheckout}>
                  {busy ? <Loader2 className="animate-spin" /> : total > 0 ? <Lock /> : <Ticket />}
                  {busy ? 'Reserving…' : total > 0 ? `Continue to payment · ${money(total, cur, { cents: true })}` : count ? 'Register for free' : 'Select a ticket'}
                </button>
              </>
            )}

            {(step === 'pay' || step === 'paying') && (
              <form onSubmit={pay}>
                {isCard ? (
                  <>
                    <div className="rounded-2xl p-5 mb-5 relative overflow-hidden" style={{ background: 'linear-gradient(135deg,#2a1f0f,#0d0a06)', border: '1px solid var(--ps-line-strong)', minHeight: 150 }}>
                      <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full" style={{ background: 'radial-gradient(circle, rgba(247,198,95,.35), transparent 70%)' }} />
                      <div className="flex justify-between items-start"><span className="ps-brand-mark !w-8 !h-8 !text-[11px]">◆</span><span className="text-[11px] font-bold tracking-widest ps-muted">{METHOD_LABELS[method].toUpperCase()}</span></div>
                      <div className="font-mono text-[18px] tracking-[0.12em] mt-6">{card.number || '•••• •••• •••• ••••'}</div>
                      <div className="flex justify-between mt-3 text-[12px] ps-soft"><span className="uppercase">{card.name || 'Card holder'}</span><span>{card.expiry || 'MM/YY'}</span></div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="ps-field col-span-2"><span className="ps-label">Card number</span><input className="ps-input font-mono" inputMode="numeric" autoComplete="cc-number" value={card.number} onChange={(e) => setCard({ ...card, number: fmtCard(e.target.value) })} placeholder="4242 4242 4242 4242" required /></label>
                      <label className="ps-field col-span-2"><span className="ps-label">Name on card</span><input className="ps-input" autoComplete="cc-name" value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} required /></label>
                      <label className="ps-field"><span className="ps-label">Expiry</span><input className="ps-input font-mono" inputMode="numeric" autoComplete="cc-exp" value={card.expiry} onChange={(e) => setCard({ ...card, expiry: fmtExp(e.target.value) })} placeholder="MM/YY" required /></label>
                      <label className="ps-field"><span className="ps-label">CVC</span><input className="ps-input font-mono" inputMode="numeric" autoComplete="cc-csc" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="123" required /></label>
                    </div>
                    <div className="ps-hint mt-3">Demo gateway — use 4242 4242 4242 4242 with any future date. 4000 0000 0000 0002 simulates a decline.</div>
                  </>
                ) : (
                  <div className="rounded-2xl p-6 text-center" style={{ border: '1px solid var(--ps-line)', background: 'rgba(0,0,0,.25)' }}>
                    <Smartphone className="w-8 h-8 mx-auto" style={{ color: 'var(--ps-gold-hi)' }} />
                    <div className="font-bold mt-3">{METHOD_LABELS[method]}</div>
                    <p className="ps-muted text-[13px] mt-1">You'll confirm {money(total, cur, { cents: true })} in your {METHOD_LABELS[method]} wallet.</p>
                  </div>
                )}
                <button className="ps-btn ps-btn-gold w-full mt-6 !h-12 !text-[14px]" disabled={step === 'paying'}>
                  {step === 'paying' ? <Loader2 className="animate-spin" /> : <Lock />} {step === 'paying' ? 'Authorising payment…' : `Pay ${money(total, cur, { cents: true })}`}
                </button>
                <div className="flex items-center justify-center gap-1.5 mt-3 ps-muted text-[11.5px]"><ShieldCheck className="w-3.5 h-3.5" /> Encrypted checkout · card details are never stored</div>
              </form>
            )}

            {step === 'direct' && order && (
              <DirectPayPanel payment={order.payment} instructions={order.instructions} onSubmitted={(d) => { setOrder((o) => ({ ...o, ...d })); setStep('submitted'); onComplete?.(d.registration); }} />
            )}

            {step === 'submitted' && order?.registration && (
              <div className="ps-fade-in">
                <div className="flex items-start gap-3 rounded-2xl p-4 mb-4" style={{ background: 'rgba(224,165,63,.08)', border: '1px solid rgba(247,198,95,.3)' }}>
                  <Hourglass className="w-6 h-6 flex-shrink-0" style={{ color: 'var(--ps-gold-hi)' }} />
                  <div className="text-[13.5px]"><b>Order {order.registration.orderNumber}</b> is waiting for the organizer to confirm your payment (ref <span className="font-mono">{order.payment?.proof?.reference}</span>). You'll get a notification and email the moment your tickets are issued.</div>
                </div>
                <div className="flex flex-wrap gap-2 mt-6">
                  <Link to="/me/tickets" className="ps-btn ps-btn-gold" onClick={onClose}><Ticket /> Go to my tickets</Link>
                  <button className="ps-btn" onClick={onClose}>Keep browsing</button>
                </div>
              </div>
            )}

            {step === 'done' && order?.registration && (
              <div className="ps-fade-in">
                <div className="flex items-center gap-3 rounded-2xl p-4 mb-4" style={{ background: 'rgba(95,208,138,.08)', border: '1px solid rgba(95,208,138,.25)' }}>
                  <CheckCircle2 className="w-6 h-6 flex-shrink-0" style={{ color: 'var(--ps-ok)' }} />
                  <div className="text-[13.5px]"><b>Order {order.registration.orderNumber}</b> is confirmed. We've sent it to {order.registration.buyerEmail} and your EventSphere inbox.</div>
                </div>
                {co.confirmationMessage && <p className="text-[13.5px] ps-soft mb-4 whitespace-pre-line">{co.confirmationMessage}</p>}
                <div className="space-y-3">
                  {order.registration.tickets.map((t) => (
                    <TicketArt key={t.code} event={fresh} tier={tiers.find((x) => String(x._id) === String(t.ticketTypeId)) || { name: t.ticketTypeName }} holderName={t.holderName} code={t.code} orderNumber={order.registration.orderNumber} size="sm" />
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 mt-6">
                  <Link to="/me/tickets" className="ps-btn ps-btn-gold" onClick={onClose}><Ticket /> Open my wallet</Link>
                  <button className="ps-btn" onClick={onClose}>Keep browsing</button>
                </div>
              </div>
            )}
          </div>

          {/* Summary column */}
          <aside className="border-t md:border-t-0 md:border-l p-5 md:p-6" style={{ borderColor: 'var(--ps-line)', background: 'rgba(0,0,0,.25)' }}>
            {step !== 'done' && previewTier ? (
              <div className="mb-4"><div className="ps-label mb-2">Your ticket</div><TicketArt event={fresh} tier={previewTier} holderName={buyer.name || 'Your name'} size="sm" className="tk--compact" /></div>
            ) : (
              <div className="h-32 rounded-2xl bg-cover bg-center mb-4" style={{ backgroundImage: `url('${fresh.image}')` }} />
            )}
            <div className="ps-eyebrow !text-[9.5px]">{fresh.category}</div>
            <div className="font-bold text-[15px] mt-1 leading-snug">{fresh.title}</div>
            <div className="ps-muted text-[12px] mt-1">{fresh.displayDate} · {fresh.time}</div>
            <div className="ps-muted text-[12px]">{fresh.mode === 'online' ? 'Online event' : `${fresh.venue}, ${fresh.location}`}</div>
            <div className="mt-5 space-y-2 text-[13px]">
              {items.length === 0 && <div className="ps-muted">No tickets selected</div>}
              {items.map((i) => (
                <div key={i.ticketTypeId} className="flex justify-between gap-2"><span className="ps-soft">{i.qty} × {i.name}</span><span className="font-semibold tabular-nums">{i.price ? money(i.price * i.qty, cur, { cents: true }) : 'Free'}</span></div>
              ))}
              {fee > 0 && <div className="flex justify-between"><span className="ps-muted">Service fee</span><span className="tabular-nums">{money(fee, cur, { cents: true })}</span></div>}
              <div className="flex justify-between pt-3 mt-2 border-t text-[15px]" style={{ borderColor: 'var(--ps-line)' }}><span className="font-bold">Total</span><span className="font-extrabold tabular-nums" style={{ color: 'var(--ps-gold-hi)' }}>{total ? money(total, cur, { cents: true }) : 'Free'}</span></div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default CheckoutModal;