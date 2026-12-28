import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, MapPin, Ticket, Users } from 'lucide-react';
import { useEventContext } from '../../context/EventContext';
import './StatsPulse.css';

function useCountUp(target, active, duration = 1400) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    let raf;
    const start = performance.now();
    const from = 0;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + (target - from) * ease));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, duration]);
  return value;
}

function StatCell({ icon: Icon, label, value, suffix = '', active }) {
  const n = useCountUp(value, active);
  return (
    <div className="sp-cell">
      <div className="sp-cell-glow" aria-hidden="true" />
      <div className="sp-icon">
        <Icon className="w-4 h-4" strokeWidth={1.75} />
      </div>
      <div className="sp-value">
        {n.toLocaleString()}
        {suffix}
      </div>
      <div className="sp-label">{label}</div>
    </div>
  );
}

export function StatsPulse() {
  const { events } = useEventContext();
  const ref = useRef(null);
  const [active, setActive] = useState(false);

  const stats = useMemo(() => {
    const totalEvents = events.length || 12;
    const cities = new Set(events.map((e) => e.location).filter(Boolean)).size || 8;
    const attendees = events.reduce((s, e) => s + (e.attendeesCount || 0), 0) || 18400;
    const tickets = Math.round(attendees * 0.72) || 13200;
    return [
      { icon: CalendarDays, label: 'Live & upcoming', value: totalEvents, suffix: '+' },
      { icon: MapPin, label: 'Cities on stage', value: Math.max(cities, 6), suffix: '' },
      { icon: Users, label: 'Attendees gathered', value: attendees, suffix: '+' },
      { icon: Ticket, label: 'Tickets claimed', value: tickets, suffix: '+' },
    ];
  }, [events]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setActive(true);
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section className="sp-section" ref={ref} aria-label="Platform pulse">
      <div className="sp-inner">
        <div className="sp-header">
          <span className="sp-eyebrow">Platform pulse</span>
          <h2 className="sp-title">
            Numbers that <span className="sp-gold">move</span>
          </h2>
        </div>
        <div className="sp-grid">
          {stats.map((s) => (
            <StatCell key={s.label} {...s} active={active} />
          ))}
        </div>
      </div>
    </section>
  );
}

export default StatsPulse;
