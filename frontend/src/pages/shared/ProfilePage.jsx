import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, KeyRound, Rocket } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Panel, Field, Toggle, Avatar, StatusBadge } from '../../portal/ui';
import { fmtDate } from '../../lib/format';

export default function ProfilePage() {
  const { user, updateUser, role, upgradeToOrganizer } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: user.name || '', avatar: user.avatar || '', phone: user.phone || '', company: user.company || '', bio: user.bio || '', website: user.website || '',
    notificationPrefs: { email: true, reminders: true, marketing: false, ...(user.notificationPrefs || {}) },
  });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setPref = (k) => (v) => setForm((f) => ({ ...f, notificationPrefs: { ...f.notificationPrefs, [k]: v } }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.put('/auth/profile', form);
      updateUser(res.data);
      showToast('Profile saved');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const changePw = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return showToast('New passwords do not match', 'error');
    try {
      await api.put('/auth/password', pw);
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      showToast('Password changed');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const upgrade = async () => {
    try {
      await upgradeToOrganizer(form.company);
      showToast('Organizer studio unlocked — create your first event!');
      navigate('/organizer/events/new');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      <PageHeader eyebrow="Account" title="Profile & security" subtitle="How you appear to attendees and organizers, and how we reach you." />
      <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-5">
        <form onSubmit={save} className="space-y-5">
          <Panel title="Public profile">
            <div className="flex items-center gap-4 mb-5">
              <Avatar src={form.avatar} name={form.name} size={64} />
              <div>
                <div className="text-[17px] font-bold">{form.name || 'Your name'}</div>
                <div className="flex items-center gap-2 mt-1">
                  <StatusBadge status={role} />
                  <span className="ps-muted text-[12px]">Member since {fmtDate(user.createdAt)}</span>
                </div>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Full name"><input className="ps-input" value={form.name} onChange={set('name')} required /></Field>
              <Field label="Phone"><input className="ps-input" value={form.phone} onChange={set('phone')} placeholder="+1 555 0100" /></Field>
              {role !== 'attendee' && (
                <Field label="Organization / brand" hint="Shown as the host on your event pages"><input className="ps-input" value={form.company} onChange={set('company')} /></Field>
              )}
              {role !== 'attendee' && <Field label="Website"><input className="ps-input" value={form.website} onChange={set('website')} placeholder="https://" /></Field>}
              <Field label="Avatar URL" className="sm:col-span-2"><input className="ps-input" value={form.avatar} onChange={set('avatar')} placeholder="https://…" /></Field>
              {role !== 'attendee' && (
                <Field label="Bio" className="sm:col-span-2"><textarea className="ps-textarea" value={form.bio} onChange={set('bio')} maxLength={600} /></Field>
              )}
            </div>
          </Panel>
          <Panel title="Notification preferences" subtitle="In-app notifications are always on.">
            <Toggle label="Email me a copy" hint="Order confirmations, schedule changes and organizer announcements" checked={form.notificationPrefs.email} onChange={setPref('email')} />
            <Toggle label="Event reminders" hint="A heads-up 24 hours before events you're attending" checked={form.notificationPrefs.reminders} onChange={setPref('reminders')} />
            <Toggle label="Recommendations" hint="Occasional picks based on what you attend" checked={form.notificationPrefs.marketing} onChange={setPref('marketing')} />
          </Panel>
          <button className="ps-btn ps-btn-gold" disabled={busy}><Save /> {busy ? 'Saving…' : 'Save changes'}</button>
        </form>

        <div className="space-y-5">
          <Panel title="Change password">
            <form onSubmit={changePw} className="space-y-3">
              <Field label="Current password"><input type="password" className="ps-input" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required autoComplete="current-password" /></Field>
              <Field label="New password" hint="At least 8 characters"><input type="password" className="ps-input" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required minLength={8} autoComplete="new-password" /></Field>
              <Field label="Confirm new password"><input type="password" className="ps-input" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required autoComplete="new-password" /></Field>
              <button className="ps-btn w-full"><KeyRound /> Update password</button>
            </form>
          </Panel>
          {role === 'attendee' && (
            <Panel glow title="Host your own events">
              <p className="ps-soft text-[13px] leading-relaxed mb-4">Unlock the organizer studio: create events, sell tickets, check guests in and get paid out — with live dashboards.</p>
              <Field label="Organization name (optional)"><input className="ps-input" value={form.company} onChange={set('company')} /></Field>
              <button type="button" className="ps-btn ps-btn-gold w-full mt-3" onClick={upgrade}><Rocket /> Become an organizer</button>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
