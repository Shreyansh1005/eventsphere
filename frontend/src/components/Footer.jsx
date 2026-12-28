import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import './footer.css';
import EsMark, { PoweredBy } from './EsMark';

const COLS = [
  {
    title: 'Explore',
    links: [
      { label: 'Discover events', href: '/#event-grid-section' },
      { label: 'Categories', href: '/#event-grid-section' },
      { label: 'The story', href: '/#discover' },
      { label: 'My tickets', href: '/me/tickets' },
    ],
  },
  {
    title: 'Hosts',
    links: [
      { label: 'Create event', href: '/organizer/events/new' },
      { label: 'Pricing', href: '#' },
      { label: 'Organizer studio', href: '/organizer' },
      { label: 'Success stories', href: '#' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About', href: '#' },
      { label: 'Careers', href: '#' },
      { label: 'Press', href: '#' },
      { label: 'Contact', href: '#' },
    ],
  },
];

const SOCIAL = [
  {
    label: 'Instagram',
    href: '#',
    path: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm5 5.2A4.8 4.8 0 1 0 16.8 12 4.8 4.8 0 0 0 12 7.2zm0 7.7A2.9 2.9 0 1 1 14.9 12 2.9 2.9 0 0 1 12 14.9zM17.6 6.3a1.1 1.1 0 1 0 1.1 1.1 1.1 1.1 0 0 0-1.1-1.1z',
  },
  {
    label: 'X',
    href: '#',
    path: 'M3 3h4.3l4.1 5.7L16.7 3H21l-6.2 7.2L21.5 21h-4.3l-4.5-6.2L7 21H2.5l6.6-7.6L3 3z',
  },
  {
    label: 'YouTube',
    href: '#',
    path: 'M22.5 7.2a3 3 0 0 0-2.1-2.1C18.6 4.6 12 4.6 12 4.6s-6.6 0-8.4.5A3 3 0 0 0 1.5 7.2 31 31 0 0 0 1 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.8.5 8.4.5 8.4.5s6.6 0 8.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 23 12a31 31 0 0 0-.5-4.8zM10 15.2V8.8L15.5 12 10 15.2z',
  },
  {
    label: 'LinkedIn',
    href: '#',
    path: 'M4.98 3.5A2.5 2.5 0 1 1 2.5 6a2.5 2.5 0 0 1 2.48-2.5zM3 8.5h4V21H3zm7 0h3.8v1.7h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V21h-4v-5.9c0-1.4-.03-3.2-1.95-3.2-1.95 0-2.25 1.52-2.25 3.1V21h-4z',
  },
];

export const Footer = () => {
  const ref = useRef(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <footer ref={ref} className={`es-footer ${on ? 'is-on' : ''}`}>
      <div className="es-footer-glow" aria-hidden="true" />

      <div className="es-footer-inner">
        {/* Brand + CTA band */}
        <div className="es-footer-hero">
          <div className="es-footer-brand-block">
            <p className="es-footer-eyebrow">EventSphere</p>
            <h2 className="es-footer-headline">
              <span className="es-footer-line"><span>Every gathering.</span></span>
              <span className="es-footer-line"><span className="es-footer-gold">One stage.</span></span>
            </h2>
            <p className="es-footer-tag">
              Discover, host, and elevate events with a cinematic platform built for people who show up.
            </p>
          </div>
          <a href="#event-grid-section" className="es-footer-cta">
            Explore events
            <ArrowUpRight className="w-4 h-4" />
          </a>
        </div>

        <div className="es-footer-grid">
          <div className="es-footer-about">
            <div className="es-footer-logo">
              <EsMark size={30} />
              EventSphere
            </div>
            <p className="es-footer-about-text">
              The modern event operating system — tickets, discovery, and presence in one black-and-gold stage.
            </p>
            <div className="es-footer-social">
              {SOCIAL.map(({ label, href, path }) => (
                <a key={label} href={href} aria-label={label} className="es-footer-social-btn">
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden="true">
                    <path d={path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {COLS.map((col) => (
            <div key={col.title} className="es-footer-col">
              <h4>{col.title}</h4>
              <ul>
                {col.links.map((l) => (
                  <li key={l.label}>
                    <a href={l.href}>{l.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="es-footer-col es-footer-news">
            <h4>Stay in the loop</h4>
            <p>Event tips and product updates. No spam.</p>
            <form className="es-footer-form" onSubmit={(e) => e.preventDefault()}>
              <label htmlFor="footer-email" className="sr-only">Email</label>
              <input id="footer-email" type="email" placeholder="you@example.com" required />
              <button type="submit">Subscribe</button>
            </form>
          </div>
        </div>

        <div className="es-footer-bottom">
          <p>© {new Date().getFullYear()} EventSphere Inc. All rights reserved. · <PoweredBy /></p>
          <nav aria-label="Legal">
            <a href="#">Privacy</a>
            <a href="#">Terms</a>
            <a href="#">Cookies</a>
            <a href="#">Accessibility</a>
          </nav>
        </div>
      </div>
    </footer>
  );
};

export default Footer;