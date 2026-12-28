import React, { useEffect, useRef, useState } from 'react';
import { useEventContext } from '../context/EventContext';
import { EventCard } from './EventCard';
import { CalendarX, Plus } from 'lucide-react';
import { AnimatedSection, AnimatedItem } from './ui/AnimatedSection';
import { EyebrowBadge } from './ui/EyebrowBadge';
import './eventgrid.css';


const clamp = (v, min = 0, max = 1) => Math.min(Math.max(v, min), max);
const lerp = (a, b, t) => a + (b - a) * t;

/* Advanced 3D shell around an untouched EventCard:
   - RAF-eased pointer tilt (buttery, no per-event style thrash)
   - cursor-tracked specular glare + parallax depth layers
   - registers with the parent's shared animation loop */
const Card3D = ({ children, index, register }) => {
  const cellRef = useRef(null);
  const tiltRef = useRef(null);
  const glareRef = useRef(null);
  // Per-card animation state (target vs current for easing)
  const state = useRef({
    tx: 0, ty: 0,      // pointer target, -0.5..0.5
    cx: 0, cy: 0,      // eased current
    hover: 0, hoverT: 0,
    gx: 50, gy: 50,    // glare target %
    cgx: 50, cgy: 50,  // eased glare %
    rect: null,        // cached bounds (measured only when NOT tilting)
  });

  useEffect(() => {
    const st = state.current;
    const cell = cellRef.current;

    // Measure against the cell's rect, but CACHE it on enter/scroll/resize —
    // never mid-hover. The tilt rotates the element, which would otherwise
    // change getBoundingClientRect() every frame and feed back into the
    // pointer math → the fluctuation. A cached rect breaks that loop.
    const measure = () => { st.rect = cell.getBoundingClientRect(); };

    const onEnter = () => {
      measure();
      st.hoverT = 1;
    };

    const onMove = (e) => {
      const r = st.rect;
      if (!r) return;
      const nx = clamp((e.clientX - r.left) / r.width, 0, 1);
      const ny = clamp((e.clientY - r.top) / r.height, 0, 1);
      st.tx = nx - 0.5;
      st.ty = ny - 0.5;
      st.gx = nx * 100;
      st.gy = ny * 100;
      st.hoverT = 1;
    };

    const onLeave = () => {
      st.hoverT = 0;
      st.tx = 0;
      st.ty = 0;
      st.rect = null;
    };

    // Keep the cached rect fresh if the layout shifts while hovering.
    const onScroll = () => { if (st.hoverT) measure(); };

    cell.addEventListener('mouseenter', onEnter);
    cell.addEventListener('mousemove', onMove);
    cell.addEventListener('mouseleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    // The parent loop calls this each frame with a global scroll factor.
    const step = (scrollTilt, idleT) => {
      // Ease toward targets. Slightly gentler on hover so it feels weighted.
      st.cx = lerp(st.cx, st.tx, 0.09);
      st.cy = lerp(st.cy, st.ty, 0.09);
      st.hover = lerp(st.hover, st.hoverT, 0.10);
      st.cgx = lerp(st.cgx, st.gx, 0.14);
      st.cgy = lerp(st.cgy, st.gy, 0.14);

      // Idle ambient float — fades out while hovering so it can't add wobble
      // to an intentional tilt.
      const idleAmt = 1 - st.hover;
      const floatX = Math.sin(idleT * 0.7 + index * 1.3) * 0.5 * idleAmt;
      const floatY = Math.cos(idleT * 0.6 + index * 0.9) * 0.4 * idleAmt;

      const ry = st.cx * 12 + floatX + scrollTilt.ry;
      const rx = -st.cy * 9 + floatY + scrollTilt.rx;
      const tz = st.hover * 30;

      const tilt = tiltRef.current;
      if (tilt) {
        tilt.style.setProperty('--ry', `${ry.toFixed(3)}deg`);
        tilt.style.setProperty('--rx', `${rx.toFixed(3)}deg`);
        tilt.style.setProperty('--tz', `${tz.toFixed(2)}px`);
      }
      const glare = glareRef.current;
      if (glare) {
        glare.style.setProperty('--gx', `${st.cgx.toFixed(1)}%`);
        glare.style.setProperty('--gy', `${st.cgy.toFixed(1)}%`);
      }
    };

    const unregister = register(step);
    return () => {
      cell.removeEventListener('mouseenter', onEnter);
      cell.removeEventListener('mousemove', onMove);
      cell.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      unregister();
    };
  }, [index, register]);

  return (
    <div
      ref={cellRef}
      className="eventgrid-cell"
      style={{ transitionDelay: `${(index % 3) * 85 + Math.floor(index / 3) * 45}ms` }}
    >
      <div ref={tiltRef} className="eventgrid-tilt">
        <div className="eventgrid-aura" aria-hidden="true" />
        <div className="eventgrid-face">{children}</div>
        <div ref={glareRef} className="eventgrid-glare" aria-hidden="true" />
      </div>
    </div>
  );
};

export const EventGrid = () => {
  const { filteredEvents, setIsCreateModalOpen, selectedCategory } = useEventContext();

  const gridRef = useRef(null);
  const [revealed, setRevealed] = useState(false);

  // Shared RAF loop + registry so all cards animate from ONE frame callback.
  const stepsRef = useRef(new Set());
  const scrollTiltRef = useRef({ rx: 0, ry: 0 });

  const register = useRef((fn) => {
    stepsRef.current.add(fn);
    return () => stepsRef.current.delete(fn);
  }).current;

  useEffect(() => {
    let frame = 0;
    const start = performance.now();

    const tick = (now) => {
      const idleT = (now - start) / 1000;

      // Scroll-linked recline: grid gently tips as it moves through viewport.
      const grid = gridRef.current;
      if (grid) {
        const r = grid.getBoundingClientRect();
        const vh = window.innerHeight;
        const center = r.top + r.height / 2;
        const rel = clamp((center - vh * 0.2) / (vh * 0.9), -1, 1); // -1..1
        scrollTiltRef.current.rx = rel * 4;   // up to ±4deg
        scrollTiltRef.current.ry = 0;
      }

      stepsRef.current.forEach((fn) => fn(scrollTiltRef.current, idleT));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  // Reveal cascade; re-arms on filter change.
  // Inside ExploreStage the grid lives in a sticky/3D plane, so
  // IntersectionObserver often never fires — use multiple triggers.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    setRevealed(false);

    let done = false;
    const reveal = () => {
      if (done) return;
      done = true;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => setRevealed(true))
      );
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            reveal();
            io.disconnect();
          }
        });
      },
      { threshold: 0.05, rootMargin: '80px' },
    );
    io.observe(grid);

    // If parent explore-plane becomes visible
    const plane = grid.closest('.explore-plane');
    let mo;
    if (plane) {
      if (plane.classList.contains('is-visible')) reveal();
      mo = new MutationObserver(() => {
        if (plane.classList.contains('is-visible')) reveal();
      });
      mo.observe(plane, { attributes: true, attributeFilter: ['class'] });
    }

    // Hard fallback — never leave cards invisible
    const fallback = setTimeout(reveal, 600);

    return () => {
      io.disconnect();
      if (mo) mo.disconnect();
      clearTimeout(fallback);
    };
  }, [filteredEvents]);

  return (
    <section
      id="event-grid-section"
      className="eventgrid-stage relative overflow-hidden min-h-[400px]"
    >
    <div className="eventgrid-shell px-4 sm:px-margin-desktop py-12 md:py-20 max-w-container-max mx-auto">
    <AnimatedSection>
      <AnimatedItem>
          <div className="eventgrid-header flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-12">
            <div className="eventgrid-copy">
              <EyebrowBadge className="mb-3">
                <span className="tabular-nums">{filteredEvents.length}</span> live listings
              </EyebrowBadge>
              <h2 className="eventgrid-title font-display text-2xl sm:text-3xl md:text-4xl text-[var(--text-primary)] tracking-tight">
                <span className="eventgrid-title-line">
                  <span>
                    {selectedCategory === 'All' ? 'Upcoming &' : selectedCategory}
                  </span>
                </span>
                {selectedCategory === 'All' && (
                  <span className="eventgrid-title-line">
                    <span className="text-gold-gradient">Featured</span>
                  </span>
                )}
              </h2>
              <p className="eventgrid-lead text-sm text-[var(--text-secondary)] mt-2 max-w-md">
                Conferences, workshops, concerts, and meetups curated for you.
              </p>
            </div>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="btn-gold-outline text-[13px] px-4 py-2 self-start sm:self-auto eventgrid-host-btn"
            >
              <Plus className="w-3.5 h-3.5" /> Host an event
            </button>
          </div>
        </AnimatedItem>

        {filteredEvents.length > 0 ? (
          <div
            ref={gridRef}
            className={`eventgrid-3d grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 ${
              revealed ? 'is-revealed' : ''
            }`}
          >
            {filteredEvents.map((event, i) => (
              <Card3D key={event.id} index={i} register={register}>
                <EventCard event={event} />
              </Card3D>
            ))}
          </div>
        ) : (
          <AnimatedItem>
            <div className="card-surface p-12 text-center max-w-sm mx-auto flex flex-col items-center gap-4">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center"
                style={{ background: 'var(--gold-gradient)', color: '#1b1710' }}
              >
                <CalendarX className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">No events found</h3>
              <p className="text-[13px] text-[var(--text-secondary)] max-w-xs leading-relaxed">
                Try adjusting filters, or be the first to host something here.
              </p>
              <button onClick={() => setIsCreateModalOpen(true)} className="btn-gold text-[12px] px-5 py-2.5 mt-1">
                <Plus className="w-3.5 h-3.5" /> Host the first event
              </button>
            </div>
          </AnimatedItem>
        )}
      </AnimatedSection>
    </div>
    </section>
  );
};
