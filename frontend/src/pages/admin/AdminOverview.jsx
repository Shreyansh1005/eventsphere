import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { DollarSign, Landmark, Ticket, Wallet, ShieldAlert, UserPlus, ArrowRight } from 'lucide-react';
import { api } from '../../api/client';
import { Panel, StatCard, KpiGrid, RangePicker, LoadingGrid, ErrorState, useAsync, StatusBadge, LinkArrow, Avatar, EmptyState } from '../../portal/ui';
import { RevenueChart, Donut, RankBars, AreaTrend, Sparkline } from '../../portal/charts';
import { money, compactMoney, compact, timeAgo, METHOD_LABELS } from '../../lib/format';
import { GoldOrb } from '../../three/GoldOrb';

export default function AdminOverview() {
  const [range, setRange] = useState(30);
  const { data, loading, error, reload } = useAsync(() => api.get(`/admin/overview?range=${range}`), [range]);
  if (loading && !data) return <LoadingGrid />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const { kpis, series, usersByRole, eventsByStatus, categories, paymentMethods, topOrganizers, recentPayments } = data;
  const rangeGmv = series.reduce((s, d) => s + d.revenue, 0);
  const rangeFees = series.reduce((s, d) => s + d.fees, 0);

  return (
    <>
      <section className="ps-hero mb-5 ps-fade-in">
        <div className="ps-hero-canvas"><GoldOrb className="w-full h-full" fill={Math.min(1, kpis.liveEvents / Math.max(1, kpis.events))} points={1500} offsetX={2.9} distance={7.2} /></div>
        <div className="relative p-6 md:p-9 md:pr-[40%]">
          <div className="ps-eyebrow mb-2">Admin console</div>
          <h1 className="ps-title ps-h1">Platform at a glance</h1>
          <p className="ps-soft mt-2 text-[14px] max-w-xl">{compact(kpis.users)} members · {kpis.liveEvents} live events · {compact(kpis.ticketsSold)} tickets issued · {money(kpis.gmv)} processed all-time.</p>
          <div className="flex flex-wrap gap-2 mt-5">
            {kpis.pendingEvents > 0 && <Link to="/admin/events?moderation=pending" className="ps-btn ps-btn-gold"><ShieldAlert /> {kpis.pendingEvents} event{kpis.pendingEvents > 1 ? 's' : ''} to review</Link>}
            {kpis.pendingPayouts > 0 && <Link to="/admin/payouts" className="ps-btn"><Wallet /> {kpis.pendingPayouts} payout request{kpis.pendingPayouts > 1 ? 's' : ''}</Link>}
            <RangePicker value={range} onChange={setRange} />
          </div>
        </div>
      </section>

      <KpiGrid>
        <StatCard icon={DollarSign} label={`GMV · last ${range} days`} value={money(rangeGmv)} delta={kpis.gmvChange} hint={`${money(kpis.gmv)} all-time`} spark={<Sparkline data={series} dataKey="revenue" />} />
        <StatCard icon={Landmark} label={`Platform revenue · ${range}d`} value={money(rangeFees)} delta={kpis.feesChange} hint={`${money(kpis.platformRevenue)} all-time fees`} spark={<Sparkline data={series} dataKey="fees" color="#ff9d2e" />} />
        <StatCard icon={UserPlus} label={`New members · ${range}d`} value={series.reduce((s, d) => s + d.signups, 0)} delta={kpis.signupsChange} hint={`${kpis.organizers} organizers · ${kpis.attendees} attendees`} spark={<Sparkline data={series} dataKey="signups" color="#ffe9a8" />} />
        <StatCard icon={Ticket} label={`Tickets · ${range}d`} value={compact(series.reduce((s, d) => s + d.tickets, 0))} delta={kpis.ticketsChange} hint={`${kpis.orders} paid orders all-time`} spark={<Sparkline data={series} dataKey="tickets" color="#c2461f" />} />
      </KpiGrid>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-5 mt-5">
        <Panel title="Gross merchandise value" subtitle="Daily ticket sales processed on the platform">
          <RevenueChart data={series} />
        </Panel>
        <Panel title="Members by role">
          <Donut data={usersByRole} centerLabel="Members" />
        </Panel>
      </div>

      <div className="grid xl:grid-cols-3 gap-5 mt-5">
        <Panel title="Sign-ups" subtitle="New accounts per day"><AreaTrend data={series} dataKey="signups" name="Sign-ups" height={220} color="#ffe9a8" /></Panel>
        <Panel title="Categories" subtitle="Tickets sold by category"><RankBars data={categories} valueKey="tickets" /></Panel>
        <Panel title="Payment mix">{paymentMethods.length ? <Donut data={paymentMethods.map((m) => ({ name: METHOD_LABELS[m.name] || m.name, value: m.value }))} format={(v) => money(v)} centerFormat={(v) => compactMoney(v)} height={180} centerLabel="GMV" /> : <EmptyState title="No payments" />}</Panel>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-5 mt-5">
        <Panel title="Top organizers" subtitle="By GMV" actions={<Link to="/admin/users?role=organizer"><LinkArrow>All organizers</LinkArrow></Link>}>
          {topOrganizers.map((o, i) => (
            <div key={o.id} className="ps-list-item items-center">
              <span className="w-5 text-[12px] font-extrabold ps-muted">{i + 1}</span>
              <Avatar src={o.avatar} name={o.name} />
              <div className="min-w-0 flex-1"><div className="text-[13.5px] font-semibold truncate">{o.name}</div><div className="ps-muted text-[11.5px]">{o.orders} orders · {money(o.fees)} fees</div></div>
              <div className="font-extrabold text-[14px]">{money(o.revenue)}</div>
            </div>
          ))}
        </Panel>
        <Panel title="Latest transactions" actions={<Link to="/admin/payments"><LinkArrow>All payments</LinkArrow></Link>}>
          {recentPayments.map((p) => (
            <div key={p.id} className="ps-list-item items-center">
              <Avatar src={p.user?.avatar} name={p.user?.name} />
              <div className="min-w-0 flex-1"><div className="text-[13.5px] font-semibold truncate">{p.user?.name}</div><div className="ps-muted text-[11.5px] truncate">{p.event?.title} · {timeAgo(p.paidAt)}</div></div>
              <div className="text-right"><div className="font-bold text-[13.5px]">{p.amount ? money(p.amount, p.currency) : 'Free'}</div><StatusBadge status={p.status} /></div>
            </div>
          ))}
        </Panel>
      </div>

      <Panel className="mt-5" title="Events by status" actions={<Link to="/admin/events"><LinkArrow>Moderate events</LinkArrow></Link>}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {eventsByStatus.map((s) => (
            <Link key={s.name} to={`/admin/events?status=${s.name}`} className="rounded-2xl p-4 flex items-center justify-between transition-colors hover:bg-[rgba(224,165,63,.06)]" style={{ border: '1px solid var(--ps-line)' }}>
              <div><div className="text-[1.6rem] font-extrabold">{s.value}</div><StatusBadge status={s.name} /></div>
              <ArrowRight className="w-4 h-4 ps-muted" />
            </Link>
          ))}
        </div>
      </Panel>
    </>
  );
}
