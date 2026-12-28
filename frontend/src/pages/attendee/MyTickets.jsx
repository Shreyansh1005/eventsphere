import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, MapPin, Clock, CalendarPlus, Download, XCircle, Video, Compass, Hourglass, QrCode, AlertTriangle } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Panel, EmptyState, Segmented, StatusBadge, useAsync, Skeleton, Confirm, Field, Modal } from '../../portal/ui';
import { DirectPayPanel } from '../../components/DirectPayPanel';
import { money, METHOD_LABELS } from '../../lib/format';
import { TicketArt } from '../../tickets/TicketArt';

function icsFor(ev) {
  const fmt = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const start = ev.startDate || Date.now();
  const end = ev.endDate || new Date(new Date(start).getTime() + 3 * 3600e3);
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EventSphere//EN', 'BEGIN:VEVENT', `UID:${ev.publicId}@eventsphere`, `DTSTAMP:${fmt(Date.now())}`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`, `SUMMARY:${ev.title}`, `LOCATION:${ev.venue}, ${ev.location}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ev.title.replace(/\W+/g, '-')}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export default function MyTickets() {
  const [view, setView] = useState('upcoming');
  const { showToast } = useToast();
  const { data, loading, reload } = useAsync(() => api.get('/me/tickets'), []);
  const [cancel, setCancel] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(null); // { payment, instructions } for an unfinished UPI / bank order

  const openPay = async (o) => {
    try {
      setPaying(await api.get(`/checkout/${o.payment._id || o.payment.id}/instructions`));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const now = Date.now() - 6 * 3600e3;
  const orders = (data || []).filter((o) => {
    const end = new Date(o.event.endDate || o.event.startDate || 0).getTime();
    const awaiting = o.status === 'verifying' || o.status === 'pending';
    if (view === 'upcoming') return (o.status === 'confirmed' || awaiting) && end >= now;
    if (view === 'past') return o.status === 'confirmed' && end < now;
    return !['confirmed', 'verifying', 'pending'].includes(o.status);
  });

  const doCancel = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/me/tickets/${cancel.id}/cancel`, { reason });
      showToast(res.message, 'info');
      setCancel(null);
      setReason('');
      reload(true);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Wallet"
        title="My tickets"
        subtitle="Show the QR code at the door — organizers scan it to check you in."
        actions={<Segmented value={view} onChange={setView} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }, { value: 'other', label: 'Cancelled / refunded' }]} />}
      />
      {loading && !data ? (
        <div className="space-y-4">{[1, 2].map((i) => <Skeleton key={i} className="h-52" />)}</div>
      ) : orders.length === 0 ? (
        <Panel>
          <EmptyState icon={Ticket} title={view === 'upcoming' ? 'No upcoming tickets' : 'Nothing here'} action={<Link to="/#event-grid-section" className="ps-btn ps-btn-gold"><Compass /> Browse events</Link>}>
            {view === 'upcoming' ? 'When you book an event, your tickets appear here with a scannable QR code.' : 'Orders will show up here once they apply.'}
          </EmptyState>
        </Panel>
      ) : (
        <div className="space-y-5 ps-stagger">
          {orders.map((o) => (
            <div key={o.id} className="ps-panel overflow-hidden">
              <div className="grid md:grid-cols-[220px_1fr]">
                <div className="h-40 md:h-auto bg-cover bg-center relative" style={{ backgroundImage: `url('${o.event.image}')` }}>
                  <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-transparent to-black/60" />
                </div>
                <div className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1"><span className="ps-eyebrow">{o.event.category}</span><StatusBadge status={o.status} /></div>
                      <Link to={`/events/${o.event.publicId}`} className="ps-title text-[1.45rem] hover:underline">{o.event.title}</Link>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[12.5px] ps-soft">
                        <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" style={{ color: 'var(--ps-gold)' }} />{o.event.displayDate} · {o.event.time}</span>
                        <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" style={{ color: 'var(--ps-gold)' }} />{o.event.venue}, {o.event.location}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[18px] font-extrabold">{o.total ? money(o.total, o.currency) : 'Free'}</div>
                      <div className="ps-muted text-[11.5px]">{o.orderNumber} · {o.payment ? METHOD_LABELS[o.payment.method] : ''}{o.payment?.cardLast4 ? ` •••• ${o.payment.cardLast4}` : ''}</div>
                    </div>
                  </div>

                  {o.status === 'verifying' && (
                    <div className="mt-4 rounded-2xl p-4 flex items-start gap-3" style={{ background: 'rgba(224,165,63,.08)', border: '1px solid rgba(247,198,95,.3)' }}>
                      <Hourglass className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: 'var(--ps-gold-hi)' }} />
                      <div className="text-[13px]"><b>Payment sent — waiting for the organizer to confirm.</b><div className="ps-muted mt-0.5">{METHOD_LABELS[o.payment?.method]} ref <span className="font-mono">{o.payment?.proof?.reference}</span>. Your {o.quantity} ticket(s) appear here as soon as it's confirmed.</div></div>
                    </div>
                  )}
                  {o.status === 'pending' && (
                    <div className="mt-4 rounded-2xl p-4 flex flex-wrap items-center gap-3" style={{ background: o.payment?.status === 'failed' ? 'rgba(239,111,108,.08)' : 'rgba(255,255,255,.03)', border: `1px solid ${o.payment?.status === 'failed' ? 'rgba(239,111,108,.3)' : 'var(--ps-line)'}` }}>
                      {o.payment?.status === 'failed' ? <AlertTriangle className="w-5 h-5 flex-shrink-0" style={{ color: 'var(--ps-bad)' }} /> : <QrCode className="w-5 h-5 flex-shrink-0" style={{ color: 'var(--ps-gold-hi)' }} />}
                      <div className="text-[13px] flex-1 min-w-[200px]">
                        <b>{o.payment?.status === 'failed' ? 'The organizer could not confirm your payment' : 'Payment not finished yet'}</b>
                        <div className="ps-muted mt-0.5">{o.payment?.status === 'failed' ? o.payment.failureReason : `Pay ${money(o.total, o.currency, { cents: true })} by ${METHOD_LABELS[o.payment?.method]} to get your tickets.`}</div>
                      </div>
                      <button className="ps-btn ps-btn-gold ps-btn-sm" onClick={() => openPay(o)}><QrCode /> {o.payment?.status === 'failed' ? 'Send correct details' : 'Finish payment'}</button>
                    </div>
                  )}
                  {o.status === 'confirmed' && (
                    <>
                      <div className="grid 2xl:grid-cols-2 gap-4 mt-4">
                        {o.tickets.map((t) => (
                          <TicketArt key={t.code} event={o.event} tier={(o.event.ticketTypes || []).find((x) => String(x._id) === String(t.ticketTypeId)) || { name: t.ticketTypeName }} holderName={t.holderName} code={t.code} orderNumber={o.orderNumber} checkedIn={t.checkedIn} size="sm" />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2 mt-4">
                        <button className="ps-btn ps-btn-sm" onClick={() => icsFor(o.event)}><CalendarPlus /> Add to calendar</button>
                        <button className="ps-btn ps-btn-sm" onClick={() => window.print()}><Download /> Print / PDF</button>
                        {o.event.mode !== 'in_person' && o.event.onlineUrl && <a className="ps-btn ps-btn-sm" href={o.event.onlineUrl} target="_blank" rel="noreferrer"><Video /> Join online</a>}
                        {view === 'upcoming' && <button className="ps-btn ps-btn-sm ps-btn-ghost ml-auto" onClick={() => setCancel(o)}><XCircle /> {o.total > 0 ? 'Request refund' : 'Cancel registration'}</button>}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!paying} onClose={() => setPaying(null)} title={paying?.payment?.method === 'upi' ? 'Pay with UPI' : 'Pay by bank transfer'} subtitle={paying ? `${paying.registration?.event?.title || ''} · ${paying.registration?.orderNumber || ''}` : ''} width={640}>
        {paying && <DirectPayPanel payment={paying.payment} instructions={paying.instructions} onSubmitted={() => { setPaying(null); showToast('Payment sent for confirmation'); reload(true); }} />}
      </Modal>

      <Confirm
        open={!!cancel}
        onClose={() => setCancel(null)}
        title={cancel?.total > 0 ? 'Request a refund?' : 'Cancel registration?'}
        message={cancel?.total > 0 ? 'Your request goes to the organizer, who will review it under their refund policy. You keep your tickets until it is approved.' : 'Your free spot will be released for someone else.'}
        confirmLabel={cancel?.total > 0 ? 'Send request' : 'Cancel registration'}
        danger
        busy={busy}
        onConfirm={doCancel}
      >
        {cancel?.total > 0 && (
          <Field label="Reason (optional)" className="mt-4"><textarea className="ps-textarea" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        )}
      </Confirm>
    </>
  );
}