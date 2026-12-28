import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  BarChart3, Users, Receipt, Megaphone, Pencil, ExternalLink, ChevronLeft, DollarSign, Ticket, Eye, ScanLine,
  Download, Search, CheckCircle2, Undo2, Send, Ban, Rocket, CheckCheck, RotateCcw, Copy, Globe2,
} from 'lucide-react';
import { api, download } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import {
  Panel, StatCard, KpiGrid, RangePicker, Tabs, EmptyState, StatusBadge, Badge, useAsync, Skeleton,
  ErrorState, Progress, Confirm, Field, Segmented, Toggle,
} from '../../portal/ui';
import { RevenueChart, Donut, Bars, Gauge } from '../../portal/charts';
import { money, fmtDate, fmtDateTime, timeAgo, METHOD_LABELS, compact } from '../../lib/format';
import { GoldOrb } from '../../three/GoldOrb';

export default function EventWorkspace() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const setTab = (t) => setParams(t === 'overview' ? {} : { tab: t });
  const { showToast } = useToast();
  const { data: event, error, reload, setData } = useAsync(() => api.get(`/organizer/events/${id}`), [id]);
  const [confirm, setConfirm] = useState(null);
  const [reason, setReason] = useState('');

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!event) return <Skeleton className="h-[70vh]" />;

  const changeStatus = async (status) => {
    try {
      const res = await api.post(`/organizer/events/${id}/status`, { status, reason });
      setData(res.data);
      showToast(res.message);
    } catch (err) {
      showToast(err.message, 'error');
    }
    setConfirm(null);
    setReason('');
  };

  const shareUrl = `${window.location.origin}/events/${event.id}`;

  return (
    <>
      <Link to="/organizer/events" className="inline-flex items-center gap-1 text-[12.5px] font-semibold ps-muted hover:text-[var(--ps-ink)] mb-3"><ChevronLeft className="w-4 h-4" /> All events</Link>
      <section className="ps-hero mb-5">
        <div className="absolute inset-0 bg-cover bg-center opacity-25" style={{ backgroundImage: `url('${event.image}')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-black/30" />
        <div className="relative p-6 md:p-8 flex flex-col lg:flex-row lg:items-end gap-5 justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <StatusBadge status={event.status} />
              {event.moderation !== 'approved' && <Badge tone={event.moderation === 'pending' ? 'warn' : 'bad'}>{event.moderation === 'pending' ? 'Awaiting admin review' : 'Rejected'}</Badge>}
              {event.isFeatured && <Badge tone="gold">Featured</Badge>}
              {event.isLive && <Badge tone="ok">Live now</Badge>}
            </div>
            <h1 className="ps-title ps-h1">{event.title}</h1>
            <p className="ps-soft text-[13.5px] mt-2">{event.displayDate} · {event.time} · {event.mode === 'online' ? 'Online' : `${event.venue}, ${event.location}`}</p>
            {event.moderationNote && event.moderation === 'rejected' && <p className="text-[13px] mt-2" style={{ color: '#ffb4b0' }}>Admin note: {event.moderationNote}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="ps-btn ps-btn-sm" onClick={() => { navigator.clipboard?.writeText(shareUrl); showToast('Event link copied', 'info'); }}><Copy /> Copy link</button>
            <a className="ps-btn ps-btn-sm" href={`/events/${event.id}`} target="_blank" rel="noreferrer"><ExternalLink /> Public page</a>
            {event.site?.enabled && event.site?.slug && (
              <>
                <a className="ps-btn ps-btn-sm" href={`/e/${event.site.slug}`} target="_blank" rel="noreferrer"><Globe2 /> Event website</a>
                <button className="ps-btn ps-btn-sm ps-btn-icon" title="Copy website link" aria-label="Copy website link" onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/e/${event.site.slug}`); showToast('Website link copied', 'info'); }}><Copy /></button>
              </>
            )}
            <Link className="ps-btn ps-btn-sm" to={`/organizer/events/${event.id}/edit`}><Pencil /> Edit</Link>
            {event.status === 'draft' && <button className="ps-btn ps-btn-sm ps-btn-gold" onClick={() => changeStatus('published')}><Rocket /> Publish</button>}
            {event.status === 'published' && <button className="ps-btn ps-btn-sm" onClick={() => setConfirm('completed')}><CheckCheck /> Mark completed</button>}
            {event.status === 'published' && <button className="ps-btn ps-btn-sm ps-btn-danger" onClick={() => setConfirm('cancelled')}><Ban /> Cancel event</button>}
            {['cancelled', 'completed'].includes(event.status) && <button className="ps-btn ps-btn-sm" onClick={() => changeStatus('published')}><RotateCcw /> Re-open</button>}
          </div>
        </div>
      </section>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Analytics', icon: BarChart3 },
          { id: 'attendees', label: 'Attendees & check-in', icon: Users },
          { id: 'orders', label: 'Orders', icon: Receipt },
          { id: 'announce', label: 'Notify attendees', icon: Megaphone },
        ]}
      />
      {tab === 'overview' && <Analytics id={id} event={event} />}
      {tab === 'attendees' && <Attendees id={id} />}
      {tab === 'orders' && <Orders id={id} onChange={reload} />}
      {tab === 'announce' && <Announce id={id} event={event} />}

      <Confirm
        open={!!confirm}
        onClose={() => setConfirm(null)}
        danger={confirm === 'cancelled'}
        title={confirm === 'cancelled' ? 'Cancel this event?' : 'Mark as completed?'}
        confirmLabel={confirm === 'cancelled' ? 'Cancel event & notify' : 'Mark completed'}
        message={confirm === 'cancelled' ? 'Ticket sales stop and every attendee is notified in-app and by email. Refund paid orders from the Orders tab.' : 'Sales close and the event moves to your past events.'}
        onConfirm={() => changeStatus(confirm)}
      >
        {confirm === 'cancelled' && <Field label="Reason shown to attendees" className="mt-4"><textarea className="ps-textarea" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>}
      </Confirm>
    </>
  );
}

function Analytics({ id, event }) {
  const [range, setRange] = useState(30);
  const { data, loading } = useAsync(() => api.get(`/organizer/events/${id}/analytics?range=${range}`), [id, range]);
  if (loading && !data) return <Skeleton className="h-96" />;
  const { kpis, series, ticketTypes, checkins, paymentMethods } = data;
  const fill = kpis.capacity ? kpis.sold / kpis.capacity : 0;
  return (
    <div className="space-y-5">
      <KpiGrid>
        <StatCard icon={DollarSign} label="Gross sales" value={money(kpis.gross, event.currency)} hint={`${money(kpis.net, event.currency)} net after fees`} />
        <StatCard icon={Ticket} label="Tickets sold" value={`${compact(kpis.sold)} / ${compact(kpis.capacity)}`} hint={`${kpis.orders} orders · ${kpis.refunded} refunded`} />
        <StatCard icon={Eye} label="Page views" value={compact(kpis.views)} hint={`${kpis.conversion}% conversion`} />
        <StatCard icon={ScanLine} label="Checked in" value={compact(kpis.checkedIn)} hint={`${kpis.checkInRate}% of tickets`} />
      </KpiGrid>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-5">
        <Panel title="Sales over time" actions={<RangePicker value={range} onChange={setRange} />}>
          <RevenueChart data={series} />
        </Panel>
        <Panel title="Seats filled" subtitle="Each point is a seat">
          <div className="relative h-[250px] -mx-2">
            <GoldOrb className="absolute inset-0" fill={fill} points={Math.min(2400, Math.max(400, kpis.capacity))} distance={6.4} />
            <div className="absolute bottom-1 inset-x-0 text-center pointer-events-none">
              <span className="text-[1.6rem] font-extrabold">{Math.round(fill * 100)}%</span>
              <span className="ps-muted text-[12px] ml-2">{Math.max(0, kpis.capacity - kpis.sold)} left</span>
            </div>
          </div>
        </Panel>
      </div>
      <div className="grid xl:grid-cols-3 gap-5">
        <Panel title="Ticket tiers" className="xl:col-span-2">
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead><tr><th>Tier</th><th className="ps-num">Price</th><th>Sold</th><th className="ps-num">Revenue</th></tr></thead>
              <tbody>
                {ticketTypes.map((t) => (
                  <tr key={t.id}>
                    <td className="strong">{t.name}</td>
                    <td className="ps-num">{t.price ? money(t.price, event.currency) : 'Free'}</td>
                    <td className="min-w-[160px]"><div className="text-[12px] mb-1 tabular-nums">{t.sold} / {t.quantity}</div><Progress value={(t.sold / t.quantity) * 100} /></td>
                    <td className="ps-num strong">{money(t.revenue, event.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Check-in progress">
          <div className="flex justify-center"><Gauge value={kpis.checkInRate} label="checked in" /></div>
          {checkins.length > 0 && <Bars data={checkins} bars={[{ key: 'total', name: 'Tickets', color: 'rgba(224,165,63,.3)' }, { key: 'checked', name: 'Checked in' }]} height={170} />}
        </Panel>
      </div>
      {paymentMethods.length > 0 && (
        <Panel title="Payment methods">
          <Donut data={paymentMethods.map((m) => ({ name: METHOD_LABELS[m.name] || m.name, value: m.value }))} format={(v) => money(v, event.currency)} centerLabel="Collected" side />
        </Panel>
      )}
    </div>
  );
}

function Attendees({ id }) {
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const inputRef = useRef(null);
  const { showToast } = useToast();
  const { data, loading, reload } = useAsync(() => api.get(`/organizer/events/${id}/attendees${filter !== 'all' ? `?status=${filter}` : ''}`), [id, filter]);

  useEffect(() => inputRef.current?.focus(), []);

  const checkIn = async (payload) => {
    try {
      const res = await api.post(`/organizer/events/${id}/checkin`, payload);
      setResult({ ok: true, message: res.message });
      if (payload.undo) showToast(res.message, 'info');
      reload(true);
    } catch (err) {
      setResult({ ok: false, message: err.message });
    }
  };

  const rows = (data || []).filter((r) => !q || [r.name, r.email, r.code, r.orderNumber].some((v) => v?.toLowerCase().includes(q.toLowerCase())));
  const checked = (data || []).filter((r) => r.checkedIn).length;

  return (
    <div className="grid xl:grid-cols-[340px_minmax(0,1fr)] gap-5 items-start">
      <Panel glow title="Door check-in" subtitle="Scan a QR with a USB/Bluetooth scanner or type the code">
        <form onSubmit={(e) => { e.preventDefault(); if (code.trim()) { checkIn({ code }); setCode(''); } }}>
          <input ref={inputRef} className="ps-input font-mono text-center text-[16px] tracking-[0.15em] uppercase" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ES-XXXX-XXXX" autoComplete="off" />
          <button className="ps-btn ps-btn-gold w-full mt-3"><ScanLine /> Check in</button>
        </form>
        {result && (
          <div className="mt-4 rounded-xl p-3 text-[13px] font-semibold flex items-start gap-2" style={{ background: result.ok ? 'rgba(95,208,138,.1)' : 'rgba(239,111,108,.1)', border: `1px solid ${result.ok ? 'rgba(95,208,138,.3)' : 'rgba(239,111,108,.3)'}`, color: result.ok ? 'var(--ps-ok)' : '#ffb4b0' }}>
            {result.ok ? <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" /> : <Ban className="w-4 h-4 mt-0.5 flex-shrink-0" />} {result.message}
          </div>
        )}
        <div className="mt-5">
          <div className="flex justify-between text-[12px] mb-1.5"><span className="ps-muted">Arrived</span><span className="font-bold">{checked} / {data?.length || 0}</span></div>
          <Progress value={data?.length ? (checked / data.length) * 100 : 0} />
        </div>
      </Panel>

      <Panel
        title="Guest list"
        subtitle={`${data?.length ?? '…'} tickets`}
        actions={
          <>
            <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'checked', label: 'Checked in' }, { value: 'pending', label: 'Not arrived' }]} />
            <button className="ps-btn ps-btn-sm" onClick={() => download(`/organizer/events/${id}/attendees?format=csv`, `${id}-attendees.csv`).catch((e) => showToast(e.message, 'error'))}><Download /> CSV</button>
          </>
        }
      >
        <div className="ps-search !max-w-none mb-3"><Search className="w-4 h-4" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, ticket code or order" /></div>
        {loading && !data ? <Skeleton className="h-60" /> : rows.length === 0 ? <EmptyState icon={Users} title="No attendees match" /> : (
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead><tr><th>Attendee</th><th>Ticket</th><th>Code</th><th>Booked</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {rows.slice(0, 300).map((r) => (
                  <tr key={r.id}>
                    <td><div className="strong">{r.name}</div><div className="ps-muted text-[11.5px]">{r.email}</div></td>
                    <td>{r.ticketType}</td>
                    <td className="font-mono text-[12px]">{r.code}</td>
                    <td className="whitespace-nowrap">{fmtDate(r.bookedAt)}</td>
                    <td>{r.checkedIn ? <Badge tone="ok">In · {new Date(r.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Badge> : <Badge tone="mute">Not arrived</Badge>}</td>
                    <td className="text-right">
                      {r.checkedIn
                        ? <button className="ps-btn ps-btn-ghost ps-btn-sm" onClick={() => checkIn({ ticketId: r.id, undo: true })}><Undo2 /> Undo</button>
                        : <button className="ps-btn ps-btn-sm" onClick={() => checkIn({ ticketId: r.id })}><CheckCircle2 /> Check in</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function Orders({ id, onChange }) {
  const { showToast } = useToast();
  const { data, loading, reload } = useAsync(() => api.get(`/organizer/events/${id}/orders`), [id]);
  const [refund, setRefund] = useState(null);
  const [busy, setBusy] = useState(false);
  const doRefund = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/organizer/orders/${refund.id}/refund`, { reason: 'Refunded by organizer' });
      showToast(res.message);
      setRefund(null);
      reload(true);
      onChange?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title="Orders" subtitle="Every booking for this event, with payment details">
      {loading && !data ? <Skeleton className="h-60" /> : !data?.length ? <EmptyState icon={Receipt} title="No orders yet">Share your event link to start selling.</EmptyState> : (
        <div className="ps-table-wrap">
          <table className="ps-table">
            <thead><tr><th>Order</th><th>Buyer</th><th>Tickets</th><th>Payment</th><th>Status</th><th className="ps-num">Total</th><th className="ps-num">Your net</th><th></th></tr></thead>
            <tbody>
              {data.map((o) => (
                <tr key={o.id}>
                  <td><div className="strong font-mono text-[12px]">{o.orderNumber}</div><div className="ps-muted text-[11px]">{timeAgo(o.confirmedAt || o.createdAt)}</div></td>
                  <td><div className="strong">{o.buyerName}</div><div className="ps-muted text-[11.5px]">{o.buyerEmail}</div></td>
                  <td>{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</td>
                  <td>{o.payment ? `${METHOD_LABELS[o.payment.method]}${o.payment.cardLast4 ? ` •••• ${o.payment.cardLast4}` : ''}` : '—'}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="ps-num strong">{o.total ? money(o.total, o.currency, { cents: true }) : 'Free'}</td>
                  <td className="ps-num">{o.payment?.organizerNet ? money(o.payment.organizerNet, o.currency, { cents: true }) : '—'}</td>
                  <td className="text-right">{o.status === 'confirmed' && <button className="ps-btn ps-btn-ghost ps-btn-sm" onClick={() => setRefund(o)}><RotateCcw /> {o.total ? 'Refund' : 'Cancel'}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Confirm open={!!refund} onClose={() => setRefund(null)} danger busy={busy} onConfirm={doRefund} title={refund?.total ? `Refund ${money(refund?.total, refund?.currency, { cents: true })}?` : 'Cancel this registration?'} confirmLabel={refund?.total ? 'Issue refund' : 'Cancel order'} message={`Order ${refund?.orderNumber} for ${refund?.buyerName}. Tickets are voided, seats go back on sale and the buyer is notified.`} />
    </Panel>
  );
}

function Announce({ id, event }) {
  const { showToast } = useToast();
  const [form, setForm] = useState({ title: '', message: '', ticketType: 'all', email: true });
  const [busy, setBusy] = useState(false);
  const { data: history, reload } = useAsync(() => api.get(`/organizer/events/${id}/announcements`), [id]);
  const templates = [
    ['Doors open soon', `Doors open 30 minutes before ${event.time?.split('-')[0]?.trim() || 'the start'}. Have your QR ticket ready for fast entry.`],
    ['Venue & parking', `Quick reminder: we're at ${event.venue}. Parking and drop-off details are on the event page.`],
    ['Agenda update', 'We\'ve updated the agenda — check the event page for the latest session times.'],
  ];
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post(`/organizer/events/${id}/announce`, form);
      showToast(res.message);
      setForm({ ...form, title: '', message: '' });
      reload(true);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
      <Panel title="Message your attendees" subtitle="Delivered instantly in their EventSphere inbox, plus email if you choose">
        <form onSubmit={send} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {templates.map(([t, m]) => <button type="button" key={t} className="ps-btn ps-btn-sm ps-btn-ghost" onClick={() => setForm((f) => ({ ...f, title: t, message: m }))}>{t}</button>)}
          </div>
          <Field label="Audience">
            <select className="ps-select" value={form.ticketType} onChange={(e) => setForm({ ...form, ticketType: e.target.value })}>
              <option value="all">All ticket holders</option>
              {event.ticketTypes.map((t) => <option key={t._id} value={t.name}>Only "{t.name}" holders</option>)}
            </select>
          </Field>
          <Field label="Subject"><input className="ps-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={120} /></Field>
          <Field label="Message"><textarea className="ps-textarea" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required maxLength={2000} /></Field>
          <Toggle label="Also send by email" hint="Respects each attendee's email preference" checked={form.email} onChange={(v) => setForm({ ...form, email: v })} />
          <button className="ps-btn ps-btn-gold" disabled={busy}><Send /> {busy ? 'Sending…' : 'Send announcement'}</button>
        </form>
      </Panel>
      <Panel title="Sent">
        {!history?.length ? <EmptyState icon={Megaphone} title="No announcements yet" /> : history.map((a) => (
          <div key={a.id} className="ps-list-item">
            <span className="ps-feed-icon"><Megaphone /></span>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold">{a.title}</div>
              <div className="ps-muted text-[12px] line-clamp-2">{a.message}</div>
              <div className="ps-muted text-[11px] mt-1">{fmtDateTime(a.createdAt)} · {a.recipients} recipients · {a.channels.join(' + ').replace('_', '-')}</div>
            </div>
          </div>
        ))}
      </Panel>
    </div>
  );
}