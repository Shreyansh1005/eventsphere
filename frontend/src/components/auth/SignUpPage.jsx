import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, UserPlus, Ticket, CalendarRange, ShieldCheck, Mail, Lock, User, Building2, KeyRound } from 'lucide-react';
import { useAuth, homeFor } from '../../context/AuthContext';
import { AuthLayout, PasswordStrength } from './AuthLayout';

export function SignUpPage() {
  const { register, authBusy, authError, setAuthError, isAuthenticated, role: currentRole } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = params.get('next');
  const submitting = useRef(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', company: '', role: params.get('portal') === 'organizer' ? 'organizer' : 'attendee', adminSecret: '' });
  const [showPw, setShowPw] = useState(false);
  const [agree, setAgree] = useState(false);
  const [localError, setLocalError] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => setAuthError(null), [form.role, setAuthError]);
  useEffect(() => {
    if (isAuthenticated && !authBusy && !submitting.current) navigate(next || homeFor(currentRole), { replace: true });
  }, [isAuthenticated, authBusy, navigate, next, currentRole]);

  const submit = async (e) => {
    e.preventDefault();
    setLocalError(null);
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) return setLocalError('Use at least 8 characters with letters and numbers.');
    if (!agree) return setLocalError('Please accept the terms to continue.');
    try {
      submitting.current = true;
      const user = await register({ ...form, name: form.name.trim(), email: form.email.trim(), adminSecret: form.role === 'admin' ? form.adminSecret : undefined });
      navigate(next || (user.role === 'organizer' ? '/organizer/events/new' : homeFor(user.role)), { replace: true });
    } catch {
      submitting.current = false;
      /* shown from context */
    }
  };

  const ROLES = [
    { id: 'attendee', label: 'I want to attend', icon: Ticket, hint: 'Book tickets & keep them in your wallet' },
    { id: 'organizer', label: 'I host events', icon: CalendarRange, hint: 'Sell tickets, check in guests, get paid' },
  ];

  return (
    <AuthLayout>
      <div className="auth2-head">
        <p className="auth2-kicker">Create your account</p>
        <h1 className="auth2-title">{form.role === 'organizer' ? <>Open your <em>organizer studio</em></> : form.role === 'admin' ? <>Set up an <em>admin</em> account</> : <>Your next event <em>starts here</em></>}</h1>
      </div>

      {form.role !== 'admin' && (
        <div className="auth2-portals auth2-portals--two">
          {ROLES.map((r) => (
            <button key={r.id} type="button" className={`auth2-portal ${form.role === r.id ? 'is-on' : ''}`} onClick={() => setForm((f) => ({ ...f, role: r.id }))}>
              <r.icon />
              <span className="auth2-portal-label">{r.label}</span>
              <span className="auth2-portal-hint">{r.hint}</span>
            </button>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="auth2-form">
        {(localError || authError) && <div className="auth2-error" role="alert">{localError || authError}</div>}
        <label className="auth2-field"><span>Full name</span><div className="auth2-input"><User /><input required value={form.name} onChange={set('name')} placeholder="Alex Rivera" autoComplete="name" /></div></label>
        {form.role === 'organizer' && (
          <label className="auth2-field"><span>Organization (optional)</span><div className="auth2-input"><Building2 /><input value={form.company} onChange={set('company')} placeholder="Your brand or company" /></div></label>
        )}
        <label className="auth2-field"><span>Email</span><div className="auth2-input"><Mail /><input type="email" required value={form.email} onChange={set('email')} placeholder="you@company.com" autoComplete="email" /></div></label>
        <label className="auth2-field">
          <span>Password</span>
          <div className="auth2-input">
            <Lock />
            <input type={showPw ? 'text' : 'password'} required value={form.password} onChange={set('password')} placeholder="8+ characters, letters & numbers" autoComplete="new-password" />
            <button type="button" className="auth2-eye" onClick={() => setShowPw((v) => !v)} aria-label="Toggle password visibility">{showPw ? <EyeOff /> : <Eye />}</button>
          </div>
          <PasswordStrength value={form.password} />
        </label>
        {form.role === 'admin' && (
          <label className="auth2-field"><span>Admin secret</span><div className="auth2-input"><KeyRound /><input type="password" required value={form.adminSecret} onChange={set('adminSecret')} placeholder="ADMIN_SECRET from the server .env" /></div></label>
        )}
        <label className="auth2-check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> <span>I agree to the terms of service and privacy policy</span></label>
        <button type="submit" className="auth2-submit" disabled={authBusy}><UserPlus className="w-4 h-4" /> {authBusy ? 'Creating account…' : form.role === 'organizer' ? 'Create organizer account' : form.role === 'admin' ? 'Create admin account' : 'Create account'}</button>
      </form>

      <p className="auth2-switch">
        Already have an account? <Link to={`/login?portal=${form.role}${next ? `&next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link>
        <br />
        <button type="button" className="auth2-link-sm" onClick={() => setForm((f) => ({ ...f, role: f.role === 'admin' ? 'attendee' : 'admin' }))}>
          <ShieldCheck className="w-3 h-3" /> {form.role === 'admin' ? 'Back to regular sign-up' : 'Platform owner? Set up an admin account'}
        </button>
      </p>
    </AuthLayout>
  );
}

export default SignUpPage;
