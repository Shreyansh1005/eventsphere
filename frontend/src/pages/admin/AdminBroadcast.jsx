import React, { useState } from 'react';
import { Megaphone, Send, Users, CalendarDays, UserRound } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Panel, EmptyState, Field, Toggle, useAsync, Badge } from '../../portal/ui';
import { fmtDateTime } from '../../lib/format';

const AUDIENCES = [
  { value: 'all', label: 'Everyone', icon: Users, hint: 'All active members' },
  { value: 'attendees', label: 'Attendees', icon: UserRound, hint: 'People who book tickets' },
  { value: 'organizers', label: 'Organizers', icon: CalendarDays, hint: 'Hosts running events' },
];

export default function AdminBroadcast() {
  const { showToast } = useToast();
  const [form, setForm] = useState({ audience: 'all', title: '', message: '', link: '', email: false });
  const [busy, setBusy] = useState(false);
  const { data, reload } = useAsync(() => api.get('/admin/broadcasts'), []);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post('/admin/broadcast', form);
      showToast(res.message);
      setForm((f) => ({ ...f, title: '', message: '', link: '' }));
      reload(true);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeader eyebrow="Engage" title="Notify users" subtitle="Send platform announcements to everyone, or only attendees or organizers. Organizers message their own attendees from each event." />
      <div className="grid xl:grid-cols-[minmax(0,1fr)_420px] gap-5 items-start">
        <Panel glow>
          <form onSubmit={send} className="space-y-4">
            <div>
              <div className="ps-label mb-2">Audience</div>
              <div className="grid sm:grid-cols-3 gap-2">
                {AUDIENCES.map((a) => (
                  <button type="button" key={a.value} onClick={() => setForm({ ...form, audience: a.value })} className="text-left rounded-2xl p-3.5 transition-all" style={{ border: `1px solid ${form.audience === a.value ? 'var(--ps-gold)' : 'var(--ps-line)'}`, background: form.audience === a.value ? 'rgba(224,165,63,.1)' : 'transparent' }}>
                    <a.icon className="w-5 h-5" style={{ color: 'var(--ps-gold-hi)' }} />
                    <div className="font-bold text-[13.5px] mt-2">{a.label}</div>
                    <div className="ps-muted text-[11.5px]">{a.hint}</div>
                  </button>
                ))}
              </div>
            </div>
            <Field label="Title"><input className="ps-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={140} placeholder="e.g. New payout schedule" /></Field>
            <Field label="Message"><textarea className="ps-textarea" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required maxLength={2000} /></Field>
            <Field label="Link (optional)" hint="An in-app path such as /organizer/payouts or /events/evt-123"><input className="ps-input" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="/" /></Field>
            <Toggle label="Also send by email" hint="Requires SMTP settings on the server" checked={form.email} onChange={(v) => setForm({ ...form, email: v })} />
            <button className="ps-btn ps-btn-gold" disabled={busy}><Send /> {busy ? 'Sending…' : 'Send broadcast'}</button>
          </form>
        </Panel>
        <Panel title="History" subtitle="Admin broadcasts and organizer announcements">
          {!data?.length ? <EmptyState icon={Megaphone} title="Nothing sent yet" /> : data.map((a) => (
            <div key={a.id} className="ps-list-item">
              <span className="ps-feed-icon"><Megaphone /></span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap"><span className="text-[13px] font-semibold">{a.title}</span><Badge tone={a.sentByRole === 'admin' ? 'gold' : 'info'}>{a.event ? 'event' : a.audience}</Badge></div>
                <div className="ps-muted text-[12px] line-clamp-2">{a.message}</div>
                <div className="ps-muted text-[11px] mt-1">{fmtDateTime(a.createdAt)} · {a.recipients} recipients · by {a.sentBy?.name || 'system'}{a.event ? ` · ${a.event.title}` : ''}</div>
              </div>
            </div>
          ))}
        </Panel>
      </div>
    </>
  );
}
