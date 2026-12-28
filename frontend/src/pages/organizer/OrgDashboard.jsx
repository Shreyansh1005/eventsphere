import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { DollarSign, Ticket, Eye, CalendarPlus, Percent, ScanLine, ArrowRight } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, Panel, StatCard, KpiGrid, RangePicker, LoadingGrid, ErrorState, EmptyState, useAsync, Progress, StatusBadge, LinkArrow, Avatar } from '../../portal/ui';
import { RevenueChart, Donut, RankBars, Sparkline } from '../../portal/charts';
import { money, fmtDate, timeAgo, compact, daysUntil } from '../../lib/format';
import { GoldOrb } from '../../three/GoldOrb';

export default function OrgDashboard() {
  const { user } = useAuth();
  const [range, setRange] = useState(30);
  const { data, loading, error, reload } = useAsync(() => api.get(`/organizer/overview?range=${range}`), [range]);

  if (loading && !data) return <LoadingGrid />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const { kpis, series, topEvents, byCategory, ticketMix, recentOrders, upcoming } = data;

  if (kpis.events === 0) {
    return (
      <>
        <PageHeader eyebrow="Organizer studio" title={`Welcome, ${user.name.split(' ')[0]}`} />
        <section className="ps-hero p-8 md:p-12">
          <div className="ps-hero-canvas"><GoldOrb className="w-full h-full" fill={0.15} offsetX={2.8} distance={7} /></div>
          <div className="relative max-w-xl">
            <div className="ps-eyebrow mb-3">Step 1 of 3</div>
            <h2 className="ps-title text-[2.2rem]">Put your first event on stage</h2>
            <p className="ps-soft mt-3 leading-relaxed">Create the event, add ticket tiers and publish. Sales, check-ins, payouts and attendee messaging all live in this studio.</p>
            <Link to="/organizer/events/new" className="ps-btn ps-btn-gold mt-6"><CalendarPlus /> Create event</Link>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Organizer studio"
        title={<>Good to see you, <span className="ps-gold-text">{user.name.split(' ')[0]}</span></>}
        subtitle={`${kpis.published} live event${kpis.published === 1 ? '' : 's'} · ${kpis.drafts} draft${kpis.drafts === 1 ? '' : 's'} · ${compact(kpis.ticketsSold)} tickets sold all-time`}
        actions={<><RangePicker value={range} onChange={setRange} /><Link to="/organizer/events/new" className="ps-btn ps-btn-gold"><CalendarPlus /> New event</Link></>}
      />

      <KpiGrid>
        <StatCard icon={DollarSign} label={`Revenue · last ${range} days`} value={money(kpis.rangeRevenue)} delta={kpis.revenueChange} hint={`${money(kpis.grossRevenue)} gross all-time`} spark={<Sparkline data={series} dataKey="revenue" />} />
        <StatCard icon={Ticket} label={`Tickets · last ${range} days`} value={compact(kpis.rangeTickets)} delta={kpis.ticketsChange} hint={`${kpis.orders} paid orders all-time`} spark={<Sparkline data={series} dataKey="tickets" color="#ff9d2e" />} />
        <StatCard icon={DollarSign} label="Net earnings (after fees)" value={money(kpis.netRevenue)} hint={`${money(kpis.platformFees)} platform fees`} />
        <StatCard icon={Eye} label="Event page views" value={compact(kpis.views)} hint={`${kpis.conversion}% view → order conversion`} />
      </KpiGrid>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-5 mt-5">
        <Panel title="Sales performance" subtitle="Daily revenue with tickets sold">
          <RevenueChart data={series} />
        </Panel>
        <Panel title="Capacity" subtitle="Tickets sold across all events">
          <div className="relative h-[220px] -mx-2">
            <GoldOrb className="absolute inset-0" fill={kpis.sellThrough / 100} points={1300} distance={6.8} />
            <div className="absolute inset-0 grid place-items-center pointer-events-none">
              <div className="text-center">
                <div className="text-[2rem] font-extrabold" style={{ textShadow: '0 0 30px rgba(0,0,0,.8)' }}>{kpis.sellThrough}%</div>
                <div className="ps-muted text-[10.5px] font-bold uppercase tracking-[0.14em]">sell-through</div>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-2">
            <div className="rounded-xl p-3" style={{ background: 'rgba(224,165,63,.06)', border: '1px solid var(--ps-line)' }}>
              <div className="ps-muted text-[11px] font-bold flex items-center gap-1"><Percent className="w-3 h-3" /> Sold</div>
              <div className="font-extrabold text-[16px] mt-1">{compact(kpis.ticketsSold)} / {compact(kpis.capacity)}</div>
            </div>
            <div className="rounded-xl p-3" style={{ background: 'rgba(224,165,63,.06)', border: '1px solid var(--ps-line)' }}>
              <div className="ps-muted text-[11px] font-bold flex items-center gap-1"><ScanLine className="w-3 h-3" /> Checked in</div>
              <div className="font-extrabold text-[16px] mt-1">{kpis.checkInRate}%</div>
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-5 mt-5">
        <Panel title="Top events" subtitle="Ranked by revenue" actions={<Link to="/organizer/events"><LinkArrow>All events</LinkArrow></Link>}>
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead><tr><th>Event</th><th className="hidden 2xl:table-cell">Status</th><th>Sold</th><th className="ps-num">Revenue</th></tr></thead>
              <tbody>
                {topEvents.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <Link to={`/organizer/events/${e.id}`} className="flex items-center gap-3 min-w-[200px]">
                        <img src={e.image} alt="" className="ps-thumb" />
                        <span className="min-w-0"><span className="strong block truncate max-w-[220px]">{e.title}</span><span className="ps-muted text-[11.5px]">{fmtDate(e.startDate)}</span></span>
                      </Link>
                    </td>
                    <td className="hidden 2xl:table-cell"><StatusBadge status={e.status} /></td>
                    <td className="min-w-[120px]"><div className="text-[12px] mb-1 tabular-nums">{e.sold} / {e.capacity}</div><Progress value={(e.sold / e.capacity) * 100} /></td>
                    <td className="ps-num strong">{money(e.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Ticket mix" subtitle="Tickets sold by tier">
          {ticketMix.length ? <Donut data={ticketMix} centerLabel="Tickets" /> : <EmptyState title="No sales yet" />}
        </Panel>
      </div>

      <div className="grid xl:grid-cols-3 gap-5 mt-5">
        <Panel title="Recent orders" className="xl:col-span-1" actions={<Link to="/organizer/payments"><LinkArrow>All</LinkArrow></Link>}>
          {recentOrders.length === 0 ? <EmptyState title="No orders yet" /> : recentOrders.map((o) => (
            <div key={o.id} className="ps-list-item">
              <Avatar name={o.buyerName} size={32} />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold truncate">{o.buyerName}</div>
                <div className="ps-muted text-[11.5px] truncate">{o.quantity}× · {o.event?.title}</div>
              </div>
              <div className="text-right">
                <div className="text-[13px] font-bold">{o.total ? money(o.total, o.currency) : 'Free'}</div>
                <div className="ps-muted text-[10.5px]">{timeAgo(o.confirmedAt)}</div>
              </div>
            </div>
          ))}
        </Panel>
        <Panel title="Coming up" actions={<Link to="/organizer/events"><LinkArrow>Manage</LinkArrow></Link>}>
          {upcoming.length === 0 ? <EmptyState title="No upcoming events" /> : upcoming.map((e) => (
            <Link key={e.id} to={`/organizer/events/${e.id}`} className="ps-list-item">
              <div className="w-12 text-center flex-shrink-0 rounded-xl py-1" style={{ background: 'rgba(224,165,63,.08)', border: '1px solid var(--ps-line)' }}>
                <div className="text-[9.5px] font-extrabold uppercase" style={{ color: 'var(--ps-gold)' }}>{fmtDate(e.startDate, { month: 'short' })}</div>
                <div className="text-[17px] font-extrabold leading-none">{fmtDate(e.startDate, { day: 'numeric' })}</div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold truncate">{e.title}</div>
                <div className="ps-muted text-[11.5px]">{daysUntil(e.startDate) <= 0 ? 'Today' : `In ${daysUntil(e.startDate)} days`} · {e.attendeesCount}/{e.maxCapacity}</div>
              </div>
              <ArrowRight className="w-4 h-4 ps-muted" />
            </Link>
          ))}
        </Panel>
        <Panel title="Audience by category">
          {byCategory.length ? <RankBars data={byCategory} /> : <EmptyState title="No data" />}
        </Panel>
      </div>
    </>
  );
}

