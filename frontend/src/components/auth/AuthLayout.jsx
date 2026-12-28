import React from 'react';
import { Link } from 'react-router-dom';
import { Ticket, BarChart3, ShieldCheck, ArrowLeft } from 'lucide-react';
import { GoldOrb } from '../../three/GoldOrb';
import EsMark, { PoweredBy } from '../EsMark';

const POINTS = [
  { icon: Ticket, title: 'Attendees', text: 'Wallet tickets with QR check-in, reminders and one-tap rebooking.' },
  { icon: BarChart3, title: 'Organizers', text: 'Live sales dashboards, check-in, refunds, payouts and attendee messaging.' },
  { icon: ShieldCheck, title: 'Admins', text: 'Every event, payment and user across the platform — with moderation and broadcast.' },
];

export function AuthLayout({ children }) {
  return (
    <div className="auth2">
      <aside className="auth2-stage" aria-hidden="false">
        <div className="auth2-orb"><GoldOrb className="w-full h-full" fill={0.72} points={2200} rings={3} distance={6.4} spin={0.08} /></div>
        <div className="auth2-stage-inner">
          <Link to="/" className="auth2-brand">
            <EsMark size={46} />
            <span>
              <span className="auth2-brand-name">EventSphere</span>
              <span className="auth2-brand-sub">Every event, onstage</span>
            </span>
          </Link>
          <div className="auth2-copy">
            <p className="auth2-eyebrow"><span />One platform · three portals</p>
            <h2 className="auth2-headline">Run the whole show<br /><em>from one stage.</em></h2>
            <ul className="auth2-points">
              {POINTS.map((p) => (
                <li key={p.title}>
                  <span className="auth2-point-icon"><p.icon /></span>
                  <span><b>{p.title}</b>{p.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="auth2-foot">© {new Date().getFullYear()} EventSphere · <PoweredBy /></p>
        </div>
      </aside>
      <main className="auth2-panel">
        <Link to="/" className="auth2-back"><ArrowLeft className="w-4 h-4" /> Back to site</Link>
        <div className="auth2-card">{children}</div>
      </main>
    </div>
  );
}

export function PasswordStrength({ value }) {
  const score = [/.{8,}/, /[A-Z]/, /[a-z]/, /\d/, /[^A-Za-z0-9]/].reduce((s, r) => s + (r.test(value) ? 1 : 0), 0);
  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong', 'Excellent'];
  if (!value) return null;
  return (
    <div className="auth2-strength">
      <div className="auth2-strength-bars">{[1, 2, 3, 4, 5].map((i) => <span key={i} className={i <= score ? 'on' : ''} />)}</div>
      <span>{labels[score]}</span>
    </div>
  );
}