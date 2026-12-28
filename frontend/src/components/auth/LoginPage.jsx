import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, LogIn, Ticket, CalendarRange, ShieldCheck, Mail, Lock, Sparkles } from 'lucide-react';
import { useAuth, homeFor } from '../../context/AuthContext';
import { AuthLayout } from './AuthLayout';

export const PORTALS = [
  { id: 'attendee', label: 'Attendee', icon: Ticket, hint: 'Tickets, wallet & saved events' },
  { id: 'organizer', label: 'Organizer', icon: CalendarRange, hint: 'Host events & track sales' },
  { id: 'admin', label: 'Admin', icon: ShieldCheck, hint: 'Platform control centre' },
];

const DEMO = {
  attendee: ['attendee@eventsphere.app', 'Attendee@123'],
  organizer: ['organizer@eventsphere.app', 'Organizer@123'],
  admin: ['admin@eventsphere.app', 'Admin@123456'],
};
const SHOW_DEMO = import.meta.env.VITE_SHOW_DEMO_LOGINS !== 'false';

export function LoginPage() {
  const { login, authBusy, authError, setAuthError, isAuthenticated, role } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [portal, setPortal] = useState(params.get('portal') || 'attendee');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const next = params.get('next');
  const submitting = useRef(false);

  useEffect(() => setAuthError(null), [portal, setAuthError]);
  useEffect(() => {
    if (isAuthenticated && !authBusy && !submitting.current) navigate(next || homeFor(role), { replace: true });
  }, [isAuthenticated, authBusy, navigate, next, role]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      submitting.current = true;
      const user = await login({ email: email.trim(), password, portal });
      const dest = next || (portal === 'attendee' ? '/me' : homeFor(user.role));
      navigate(dest, { replace: true });
    } catch {
      submitting.current = false;
      /* message shown from context */
    }
  };

  const current = PORTALS.find((p) => p.id === portal);

  return (
    <AuthLayout>
      <div className="auth2-head">
        <p className="auth2-kicker">Welcome back</p>
        <h1 className="auth2-title">Sign in to your <em>{current.label.toLowerCase()}</em> portal</h1>
      </div>

      <div className="auth2-portals" role="tablist" aria-label="Choose portal">
        {PORTALS.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={portal === p.id} className={`auth2-portal ${portal === p.id ? 'is-on' : ''}`} onClick={() => setPortal(p.id)}>
            <p.icon />
            <span className="auth2-portal-label">{p.label}</span>
            <span className="auth2-portal-hint">{p.hint}</span>
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="auth2-form">
        {authError && <div className="auth2-error" role="alert">{authError}</div>}
        <label className="auth2-field">
          <span>Email</span>
          <div className="auth2-input"><Mail /><input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" /></div>
        </label>
        <label className="auth2-field">
          <span>Password</span>
          <div className="auth2-input">
            <Lock />
            <input type={showPw ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            <button type="button" className="auth2-eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'}>{showPw ? <EyeOff /> : <Eye />}</button>
          </div>
        </label>
        <button type="submit" className="auth2-submit" disabled={authBusy}>
          <LogIn className="w-4 h-4" /> {authBusy ? 'Signing in…' : `Enter ${current.label.toLowerCase()} portal`}
        </button>
      </form>

      {SHOW_DEMO && (
        <button type="button" className="auth2-demo" onClick={() => { setEmail(DEMO[portal][0]); setPassword(DEMO[portal][1]); }}>
          <Sparkles className="w-3.5 h-3.5" /> Fill demo {current.label.toLowerCase()} login
        </button>
      )}

      <p className="auth2-switch">
        {portal === 'admin' ? 'Admin access is granted by the platform owner.' : <>New to EventSphere? <Link to={`/signup?portal=${portal}${next ? `&next=${encodeURIComponent(next)}` : ''}`}>Create {portal === 'organizer' ? 'an organizer' : 'an'} account</Link></>}
      </p>
    </AuthLayout>
  );
}

export default LoginPage;
