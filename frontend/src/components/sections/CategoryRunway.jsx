import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cpu, Music, Briefcase, Palette, Utensils, Wrench,
  Sparkles, Globe2, ArrowRight,
} from 'lucide-react';
import { useEventContext } from '../../context/EventContext';
import './CategoryRunway.css';

const ICON_MAP = {
  Technology: Cpu,
  Music: Music,
  Business: Briefcase,
  'Art & Culture': Palette,
  'Food & Drink': Utensils,
  Workshops: Wrench,
};

const FALLBACK = [
  'Technology', 'Music', 'Business', 'Art & Culture', 'Food & Drink', 'Workshops',
];

export function CategoryRunway() {
  const { events, selectedCategory, setSelectedCategory } = useEventContext();
  const trackRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const drag = useRef({ active: false, startX: 0, scroll: 0 });

  const categories = useMemo(() => {
    const fromEvents = [...new Set(events.map((e) => e.category).filter(Boolean))];
    const base = fromEvents.length ? fromEvents : FALLBACK;
    // Duplicate for seamless marquee loop
    return [...base, ...base];
  }, [events]);

  const uniqueCount = Math.max(1, categories.length / 2);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    let raf;
    let offset = 0;

    const tick = () => {
      if (!paused && !drag.current.active) {
        offset += 0.45;
        const half = el.scrollWidth / 2;
        if (half > 0 && offset >= half) offset -= half;
        el.style.transform = `translate3d(${-offset}px, 0, 0)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, categories]);

  const onPointerDown = (e) => {
    const el = trackRef.current;
    if (!el) return;
    drag.current = {
      active: true,
      startX: e.clientX ?? e.touches?.[0]?.clientX ?? 0,
      scroll: parseFloat(el.style.transform.replace(/[^\d.-]/g, '')) || 0,
    };
    setPaused(true);
  };

  const onPointerMove = (e) => {
    if (!drag.current.active || !trackRef.current) return;
    const x = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
    const dx = x - drag.current.startX;
    const next = drag.current.scroll - dx;
    trackRef.current.style.transform = `translate3d(${-Math.abs(next) % (trackRef.current.scrollWidth / 2 || 1)}px, 0, 0)`;
  };

  const onPointerUp = () => {
    drag.current.active = false;
    setPaused(false);
  };

  const pick = (cat) => {
    setSelectedCategory(cat);
    document.getElementById('event-grid-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="cr-section" id="categories" aria-label="Browse by category">
      <div className="cr-inner">
        <header className="cr-header">
          <span className="cr-eyebrow">Browse the stage</span>
          <h2 className="cr-title">
            Categories in <span className="cr-gold">Motion</span>
          </h2>
          <p className="cr-lead">
            Drag the runway or tap a category to filter the grid below.
          </p>
        </header>

        <div
          className="cr-viewport"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => { setPaused(false); onPointerUp(); }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
        >
          <div className="cr-track" ref={trackRef}>
            {categories.map((cat, i) => {
              const Icon = ICON_MAP[cat] || Sparkles;
              const active = selectedCategory === cat;
              return (
                <button
                  key={`${cat}-${i}`}
                  type="button"
                  className={`cr-card ${active ? 'is-active' : ''}`}
                  onClick={() => pick(cat)}
                >
                  <span className="cr-card-glow" aria-hidden="true" />
                  <span className="cr-card-icon">
                    <Icon className="w-5 h-5" strokeWidth={1.75} />
                  </span>
                  <span className="cr-card-label">{cat}</span>
                  <span className="cr-card-meta">Explore</span>
                  <span className="cr-card-corner" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="cr-footer">
          <button
            type="button"
            className="cr-all"
            onClick={() => {
              setSelectedCategory('All');
              document.getElementById('event-grid-section')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            View all {uniqueCount} stages
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <span className="cr-hint">
            <Globe2 className="w-3.5 h-3.5" />
            Horizontal drag enabled
          </span>
        </div>
      </div>
    </section>
  );
}

export default CategoryRunway;
