import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search, ChevronDown } from 'lucide-react';
import { Marquee, StageStats, Headliner, Lineup, Journey, Portals, CurtainCall } from './Sections';
import { useReveal } from './effects';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { EventCard } from '../components/EventCard';
import { useEventContext } from '../context/EventContext';
import { useAuth } from '../context/AuthContext';
import { compact } from '../lib/format';
import './home.css';

const CHAPTERS = [
  { n: '01', kicker: 'The spark', title: <>Every great event<br />begins with a <em>spark</em>.</>, text: 'EventSphere is where gatherings are discovered, built and lived — one cinematic platform for attendees, hosts and the people who run the stage.' },
  { n: '02', kicker: 'Discover', title: <>A galaxy of <em>experiences</em> around you.</>, text: 'Conferences, concerts, workshops and galas — search, save and book in seconds. Every event orbits the people who love it.' },
  { n: '03', kicker: 'Host', title: <>Build the stage.<br />Sell <em>every seat</em>.</>, text: 'Multi-tier tickets, live capacity, refunds and payouts. Publish in minutes and watch the seats light up as they sell.' },
  { n: '04', kicker: 'Arrive', title: <>Your ticket is <em>one scan</em> away.</>, text: 'Wallet tickets with QR check-in, reminders the day before, and instant updates if anything changes.' },
  { n: '05', kicker: 'Grow', title: <>Every moment,<br /><em>measured</em>.</>, text: 'Live dashboards for organizers and a platform console for admins — revenue, check-ins, audiences and trends in real time.' },
];

const CATS = ['All', 'Technology', 'Music', 'Business', 'Workshops', 'Food & Drink', 'Art & Culture'];

function useStoryScene(canvasRef, storyRef, onChapter) {
  useEffect(() => {
    const canvas = canvasRef.current;
    const story = storyRef.current;
    if (!canvas || !story) return undefined;
    let scene;
    let disposed = false;
    let raf = 0;
    let chapter = -1;
    const mobile = window.innerWidth < 768;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const measure = () => {
      const rect = story.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
      const c = Math.min(CHAPTERS.length - 1, Math.round(p * (CHAPTERS.length - 1)));
      if (c !== chapter) {
        chapter = c;
        onChapter(c);
      }
      story.style.setProperty('--story', p.toFixed(4));
      scene?.setProgress(p);
      // dim the cloud once the story is behind us
      const after = rect.bottom < window.innerHeight * 0.6;
      canvas.classList.toggle('is-dim', after);
      scene?.setVisible(rect.bottom > -window.innerHeight * 0.5);
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    const onResize = () => {
      scene?.resize(window.innerWidth, window.innerHeight);
      measure();
    };
    const onMove = (e) => scene?.setPointer((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);

    // Load three.js only after first paint, when the browser is idle
    const boot = async () => {
      const { StoryScene } = await import('./StoryScene');
      if (disposed) return;
      try {
        scene = new StoryScene(canvas, { mobile, reduced });
      } catch {
        return; // no WebGL: the CSS glow poster stays as the hero visual
      }
      scene.resize(window.innerWidth, window.innerHeight);
      measure();
      scene.start();
      canvas.classList.add('is-ready');
    };
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 120));
    const idleId = idle(boot, { timeout: 900 });

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      disposed = true;
      (window.cancelIdleCallback || clearTimeout)(idleId);
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      scene?.dispose();
    };
  }, [canvasRef, storyRef, onChapter]);
}

function Counter({ value }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now) => {
        const k = Math.min(1, (now - start) / 1400);
        setShown(Math.round(value * (1 - Math.pow(1 - k, 3))));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [value]);
  return <span ref={ref}>{compact(shown)}</span>;
}

export default function Home() {
  const canvasRef = useRef(null);
  const storyRef = useRef(null);
  const [chapter, setChapter] = useState(0);
  const onChapter = useMemo(() => (c) => setChapter(c), []);
  useStoryScene(canvasRef, storyRef, onChapter);

  const { events, filteredEvents, searchQuery, setSearchQuery, selectedCategory, setSelectedCategory, eventsLoading } = useEventContext();
  const { isAuthenticated } = useAuth();
  const [limit, setLimit] = useState(9);
  const eventsRef = useReveal([eventsLoading]);

  const stats = useMemo(() => {
    const cities = new Set(events.map((e) => (e.location || '').split(',')[0]).filter(Boolean));
    return {
      events: events.length,
      attendees: events.reduce((s, e) => s + (e.attendeesCount || 0), 0),
      cities: cities.size,
      cityNames: [...cities].filter((c) => c !== 'Online'),
      hosts: new Set(events.map((e) => e.organizer?.name)).size,
    };
  }, [events]);

  const jump = (i) => {
    const story = storyRef.current;
    if (!story) return;
    const total = story.offsetHeight - window.innerHeight;
    window.scrollTo({ top: story.offsetTop + (total * i) / (CHAPTERS.length - 1), behavior: 'smooth' });
  };

  return (
    <div className="hm">
      <canvas ref={canvasRef} className="hm-canvas" aria-hidden="true" />
      <div className="hm-poster" aria-hidden="true" />
      <Header />

      {/* ─── Story: one sticky stage, five chapters, scroll-scrubbed ─── */}
      <section id="discover" ref={storyRef} className="hm-story" style={{ height: `${CHAPTERS.length * 100 + 60}vh` }}>
        <div className="hm-stage">
          {CHAPTERS.map((c, i) => (
            <article key={c.n} className={`hm-chapter ${i === 0 ? 'hm-chapter--hero' : ''} ${chapter === i ? 'is-on' : ''}`} aria-hidden={chapter !== i}>
              <p className="hm-kicker"><span>{c.n}</span><i />{c.kicker}</p>
              {i === 0 ? <h1 className="hm-title">{c.title}</h1> : <h2 className="hm-title">{c.title}</h2>}
              <p className="hm-lead">{c.text}</p>
              {i === 0 && (
                <div className="hm-actions">
                  <a href="#event-grid-section" className="hm-btn hm-btn--gold">Explore events <ArrowRight /></a>
                  <Link to={isAuthenticated ? '/organizer/events/new' : '/signup?portal=organizer'} className="hm-btn">Host an event</Link>
                </div>
              )}
              {i === 2 && <Link to={isAuthenticated ? '/organizer' : '/signup?portal=organizer'} className="hm-inline">Open the organizer studio <ArrowRight /></Link>}
              {i === 3 && <a href="#event-grid-section" className="hm-inline">Find your next ticket <ArrowRight /></a>}
              {i === 4 && <Link to="/login?portal=admin" className="hm-inline">See the admin console <ArrowRight /></Link>}
            </article>
          ))}

          <nav className="hm-rail" aria-label="Story chapters">
            {CHAPTERS.map((c, i) => (
              <button key={c.n} className={chapter === i ? 'is-on' : ''} onClick={() => jump(i)} aria-label={`Chapter ${c.n}: ${c.kicker}`}>
                <span>{c.kicker}</span>
              </button>
            ))}
          </nav>
          <div className="hm-progress" aria-hidden="true"><span /></div>
          <button className={`hm-scrollhint ${chapter === 0 ? '' : 'is-hidden'}`} onClick={() => jump(1)}>Scroll the story <ChevronDown /></button>
        </div>
      </section>

      <Marquee events={events} />
      <StageStats stats={stats} Counter={Counter} />
      <Headliner events={events} />
      <Lineup events={events} onPick={(c) => { setSelectedCategory(c); setLimit(9); }} />

      {/* ─── Events ─── */}
      <section id="event-grid-section" className="hm-events" ref={eventsRef}>
        <div className="hm-events-head">
          <div data-reveal>
            <p className="hm-kicker"><span>08</span><i />On stage now</p>
            <h2 className="hm-title hm-title--sm">Find your next <em>moment</em>.</h2>
          </div>
          <label className="hm-search" data-reveal style={{ '--i': 1 }}>
            <Search />
            <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search events, cities, hosts…" />
          </label>
        </div>
        <div className="hm-chips" role="tablist" data-reveal style={{ '--i': 2 }}>
          {CATS.map((c) => (
            <button key={c} role="tab" aria-selected={selectedCategory === c} className={selectedCategory === c ? 'is-on' : ''} onClick={() => { setSelectedCategory(c); setLimit(9); }}>{c}</button>
          ))}
        </div>
        {eventsLoading ? (
          <div className="hm-grid">{[0, 1, 2].map((i) => <div key={i} className="hm-skel" />)}</div>
        ) : filteredEvents.length === 0 ? (
          <p className="hm-empty">No events match — try another category or search.</p>
        ) : (
          <>
            <div className="hm-grid" key={`${selectedCategory}-${searchQuery}`}>
              {filteredEvents.slice(0, limit).map((e, i) => (
                <div key={e.id} className="hm-card-in" style={{ '--i': i % 9 }}><EventCard event={e} /></div>
              ))}
            </div>
            {filteredEvents.length > limit && (
              <div className="hm-more"><button className="hm-btn" onClick={() => setLimit((l) => l + 9)}>Show more events</button></div>
            )}
          </>
        )}
      </section>

      <Journey />
      <Portals />
      <CurtainCall />
      <Footer />
    </div>
  );
}