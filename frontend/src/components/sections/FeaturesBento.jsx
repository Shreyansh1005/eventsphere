import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Ticket, Users, Zap, Globe, Shield, Sparkles } from 'lucide-react';
import { EyebrowBadge } from '../ui/EyebrowBadge';
import './Featuresbento.css';

const FEATURES = [
  { icon: Calendar, title: 'Smart Discovery', body: 'Ranked events based on your interests, location, and past RSVPs.', tag: 'Personalized' },
  { icon: Ticket, title: 'Instant Tickets', body: 'Digital passes with QR codes. RSVP in a single tap.', tag: 'One-tap' },
  { icon: Users, title: 'Community', body: 'Connect with fellow attendees before the doors even open.', tag: 'Social' },
  { icon: Zap, title: 'Live Moments', body: 'Real-time updates the moment events go live near you.', tag: 'Real-time' },
  { icon: Globe, title: 'Global + Local', body: 'From neighborhood meetups to global summits — one feed.', tag: 'Worldwide' },
  { icon: Shield, title: 'Trusted Hosts', body: 'Verified organizers and fully secure payments.', tag: 'Secure' },
];

const MARQUEE = [
  { icon: Calendar, label: 'Smart Discovery' },
  { icon: Ticket, label: 'Instant Tickets' },
  { icon: Users, label: 'Community First' },
  { icon: Zap, label: 'Live Moments' },
  { icon: Globe, label: 'Global + Local' },
  { icon: Shield, label: 'Trusted Hosts' },
  { icon: Sparkles, label: 'Every Event, Onstage' },
];

function FeatureCard({ feature, index, revealed }) {
  const ref = useRef(null);

  const onMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const rx = (py - 0.5) * -10;
    const ry = (px - 0.5) * 12;
    el.style.setProperty('--rx', `${rx}deg`);
    el.style.setProperty('--ry', `${ry}deg`);
    el.style.setProperty('--gx', `${px * 100}%`);
    el.style.setProperty('--gy', `${py * 100}%`);
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  const Icon = feature.icon;

  return (
    <div
      className={`feat-cell ${revealed ? 'is-in' : ''}`}
      style={{ transitionDelay: `${index * 90}ms` }}
    >
      <article
        ref={ref}
        className="feat-card"
        onMouseMove={onMove}
        onMouseLeave={onLeave}
      >
        <div className="feat-card-glare" aria-hidden="true" />
        <div className="feat-card-edge" aria-hidden="true" />
        <div className="feat-icon">
          <Icon className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <div className="feat-index">{String(index + 1).padStart(2, '0')}</div>
        <h3 className="feat-title">{feature.title}</h3>
        <p className="feat-body">{feature.body}</p>
        <div className="feat-foot">
          <span className="feat-foot-line" />
          <span className="feat-tag">{feature.tag}</span>
        </div>
      </article>
    </div>
  );
}

export function FeaturesBento() {
  const gridRef = useRef(null);
  const headRef = useRef(null);
  const [revealed, setRevealed] = useState(false);
  const [headOn, setHeadOn] = useState(false);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;

    let done = false;
    const reveal = () => {
      if (done) return;
      done = true;
      setRevealed(true);
      setHeadOn(true);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          reveal();
          io.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: '60px' }
    );
    io.observe(grid);

    const plane = grid.closest('.explore-plane');
    let mo;
    if (plane) {
      if (plane.classList.contains('is-visible')) reveal();
      mo = new MutationObserver(() => {
        if (plane.classList.contains('is-visible')) reveal();
      });
      mo.observe(plane, { attributes: true, attributeFilter: ['class'] });
    }

    const fallback = setTimeout(reveal, 500);

    return () => {
      io.disconnect();
      if (mo) mo.disconnect();
      clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    const el = headRef.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setHeadOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const MarqueeSequence = () => (
    <>
      {MARQUEE.map((m, i) => (
        <span className="feat-marquee-item" key={`${m.label}-${i}`}>
          <m.icon className="w-3.5 h-3.5" strokeWidth={2} />
          {m.label}
          <span className="feat-marquee-sep" aria-hidden="true" />
        </span>
      ))}
    </>
  );

  return (
    <section id="features" className="feat-stage">
      <div className="feat-shell">
        <header ref={headRef} className={`feat-header ${headOn ? 'is-on' : ''}`}>
          <EyebrowBadge>
            <span className="feat-pulse" />
            Platform
          </EyebrowBadge>
          <h2 className="feat-heading">
            <span className="feat-line">
              <span>Built for people who</span>
            </span>
            <span className="feat-line">
              <span className="text-gold-gradient">show up</span>
            </span>
          </h2>
          <p className="feat-lead">
            Everything you need to discover, host, and experience events — without the noise.
          </p>
        </header>

        <div className="feat-marquee" aria-hidden="true">
          <div className="feat-marquee-track">
            <MarqueeSequence />
            <MarqueeSequence />
          </div>
        </div>

        <div ref={gridRef} className={`feat-grid ${revealed ? 'is-revealed' : ''}`}>
          {FEATURES.map((f, i) => (
            <FeatureCard key={f.title} feature={f} index={i} revealed={revealed} />
          ))}
        </div>
      </div>
    </section>
  );
}

export default FeaturesBento;
