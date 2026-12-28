import React from 'react';
import { Link } from 'react-router-dom';
import { Ticket, CalendarCheck, Wallet, Bookmark, MapPin, Clock, ArrowRight, Compass, Sparkles } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, Panel, StatCard, KpiGrid, EmptyState, LoadingGrid, ErrorState, useAsync, LinkArrow } from '../../portal/ui';
import { Donut } from '../../portal/charts';
import { money, fmtDate, daysUntil } from '../../lib/format';
import { GoldOrb } from '../../three/GoldOrb';

function Countdown({ date }) {
  const d = daysUntil(date);
  if (d === null) return null;
  return <span className="ps-badge gold">{d <= 0 ? 'Today' : d === 1 ? 'Tomorrow' : `In ${d} days`}</span>;
}

export default function AttendeeHome() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(() => api.get('/me/overview'), []);
  if (loading && !data) return <LoadingGrid />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const { stats, nextEvent, upcoming, categories, recommended } = data;
  const ev = nextEvent?.event;

  return (
    <>
      <PageHeader eyebrow="Your stage" title={<>Welcome back, <span className="ps-gold-text">{user.name.split(' ')[0]}</span></>} subtitle="Your tickets, upcoming plans and spend at a glance." actions={<Link to="/#event-grid-section" className="ps-btn ps-btn-gold"><Compass /> Find events</Link>} />

      {ev ? (
        <section className="ps-hero mb-5 ps-fade-in">
          <div className="ps-hero-canvas hidden md:block">
            <GoldOrb className="w-full h-full" fill={0.85} points={1100} offsetX={2.6} distance={7} />
          </div>
          <div className="relative grid md:grid-cols-[280px_1fr] gap-0">
            <div className="h-48 md:h-full bg-cover bg-center" style={{ backgroundImage: `url('${ev.image}')` }} />
            <div className="p-6 md:p-8 md:pr-[38%]">
              <div className="flex items-center gap-2 mb-3"><span className="ps-eyebrow">Next up</span><Countdown date={ev.startDate} /></div>
              <h2 className="ps-title text-[1.8rem] md:text-[2.2rem]">{ev.title}</h2>
              <div className="flex flex-wrap gap-x-5 gap-y-2 mt-3 text-[13px] ps-soft">
                <span className="flex items-center gap-1.5"><Clock className="w-4 h-4" style={{ color: 'var(--ps-gold)' }} />{ev.displayDate} · {ev.time}</span>
                <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" style={{ color: 'var(--ps-gold)' }} />{ev.venue}</span>
              </div>
              <div className="flex flex-wrap gap-2 mt-5">
                <Link to="/me/tickets" className="ps-btn ps-btn-gold"><Ticket /> Show {nextEvent.quantity > 1 ? `${nextEvent.quantity} tickets` : 'ticket'}</Link>
                <Link to={`/events/${ev.publicId}`} className="ps-btn">Event page</Link>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <Panel className="mb-5" glow>
          <EmptyState icon={Sparkles} title="No upcoming events yet" action={<Link to="/#event-grid-section" className="ps-btn ps-btn-gold"><Compass /> Explore events</Link>}>
            Book your first experience — tickets land here instantly with a QR code for check-in.
          </EmptyState>
        </Panel>
      )}

      <KpiGrid>
        <StatCard icon={CalendarCheck} label="Upcoming events" value={stats.upcoming} />
        <StatCard icon={Ticket} label="Tickets held" value={stats.tickets} hint={`${stats.attended} past event${stats.attended === 1 ? '' : 's'}`} />
        <StatCard icon={Wallet} label="Total spent" value={money(stats.spent)} />
        <StatCard icon={Bookmark} label="Saved events" value={stats.saved} />
      </KpiGrid>

      <div className="grid xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-5 mt-5">
        <Panel title="Your calendar" subtitle="Upcoming events you're attending" actions={<Link to="/me/tickets"><LinkArrow>All tickets</LinkArrow></Link>}>
          {upcoming.length === 0 ? (
            <EmptyState icon={CalendarCheck} title="Nothing booked">Upcoming bookings will appear here.</EmptyState>
          ) : (
            <div>
              {upcoming.map((r) => (
                <Link key={r.id} to={`/events/${r.event.publicId}`} className="ps-list-item hover:opacity-90">
                  <div className="w-14 text-center flex-shrink-0 rounded-xl py-1.5" style={{ background: 'rgba(224,165,63,.08)', border: '1px solid var(--ps-line)' }}>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--ps-gold)' }}>{fmtDate(r.event.startDate, { month: 'short' })}</div>
                    <div className="text-[20px] font-extrabold leading-none mt-0.5">{fmtDate(r.event.startDate, { day: 'numeric' })}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[14px] truncate" style={{ color: 'var(--ps-ink)' }}>{r.event.title}</div>
                    <div className="ps-muted text-[12px] truncate">{r.event.time} · {r.event.location}</div>
                  </div>
                  <span className="ps-badge mute">{r.quantity}×</span>
                  <ArrowRight className="w-4 h-4 ps-muted" />
                </Link>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="What you go to" subtitle="Tickets by category">
          {categories.length ? <Donut data={categories} centerLabel="Tickets" /> : <EmptyState title="No data yet" />}
        </Panel>
      </div>

      {recommended?.length > 0 && (
        <Panel className="mt-5" title="Recommended for you" subtitle="Popular upcoming events you haven't booked">
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {recommended.map((e) => (
              <Link key={e.id} to={`/events/${e.id}`} className="group rounded-2xl overflow-hidden border transition-all hover:-translate-y-1" style={{ borderColor: 'var(--ps-line)', background: 'rgba(0,0,0,.3)' }}>
                <div className="h-32 bg-cover bg-center transition-transform duration-500 group-hover:scale-105" style={{ backgroundImage: `url('${e.image}')` }} />
                <div className="p-3.5">
                  <div className="ps-eyebrow !text-[9.5px]">{e.category}</div>
                  <div className="font-bold text-[14px] mt-1 line-clamp-1">{e.title}</div>
                  <div className="ps-muted text-[12px] mt-1">{e.displayDate}</div>
                  <div className="mt-2 text-[13px] font-bold" style={{ color: 'var(--ps-gold-hi)' }}>{e.isFree ? 'Free' : `From ${money(e.price, e.currency)}`}</div>
                </div>
              </Link>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}
