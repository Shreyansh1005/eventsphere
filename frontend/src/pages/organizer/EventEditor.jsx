import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { Save, Send, Plus, Trash2, ChevronLeft, Image as ImageIcon, Ticket, CalendarClock, Mic2, ListOrdered, FileText, MapPin, Clock, Eye, Palette, Globe2, CreditCard, Rocket, ArrowLeft, ArrowRight, Check, AlertTriangle, Lock } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useMeta } from '../../context/MetaContext';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, Panel, Field, Skeleton, ErrorState, Segmented, Toggle } from '../../portal/ui';
import { money, toInputDateTime, METHOD_LABELS as METHOD_NAMES } from '../../lib/format';
import { mergeDesign, mergeSite, mergeCheckout, CURRENCIES, tierCurrency, cheapestTier, methodsForEvent } from '../../tickets/designDefaults';
import { TicketDesignPanel, TicketPreview, SitePanel, SitePreview, CheckoutPanel, CheckoutPreview, ColorField } from './EventDesignPanels';

const PRESET_IMAGES = [
  ['Conference', 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80'],
  ['Concert', 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80'],
  ['Startup', 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=80'],
  ['Workshop', 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1200&q=80'],
  ['Gala', 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=1200&q=80'],
  ['Gallery', 'https://images.unsplash.com/photo-1561214115-f2f134cc4912?auto=format&fit=crop&w=1200&q=80'],
];

const blank = () => {
  const start = new Date(Date.now() + 14 * 864e5);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start.getTime() + 6 * 3600e3);
  return {
    title: '', tagline: '', category: 'Technology', description: '', image: PRESET_IMAGES[0][1],
    startDate: toInputDateTime(start), endDate: toInputDateTime(end), time: '10:00 AM - 04:00 PM',
    mode: 'in_person', location: '', venue: '', onlineUrl: '',
    ticketTypes: [{ name: 'General Admission', description: '', price: 0, quantity: 100, maxPerOrder: 10, active: true, currency: '' }],
    speakers: [], agenda: [], notifyAttendees: true,
    ticketDesign: mergeDesign(), site: mergeSite(), checkout: mergeCheckout(),
  };
};

const SECTIONS = [
  { id: 'basics', label: 'Basics', icon: FileText },
  { id: 'when', label: 'Date & place', icon: CalendarClock },
  { id: 'tickets', label: 'Tickets', icon: Ticket },
  { id: 'program', label: 'Speakers & agenda', icon: Mic2 },
  { id: 'design', label: 'Ticket design', icon: Palette },
  { id: 'site', label: 'Event website', icon: Globe2 },
  { id: 'checkout', label: 'Payments', icon: CreditCard },
];

const REVIEW = { id: 'review', label: 'Review & publish', icon: Rocket };

/** What each step needs before you can move on (drafts can still be saved half-done) */
function stepProblem(step, form) {
  if (step === 'basics' && !form.title.trim()) return 'Give your event a title';
  if (step === 'when') {
    if (!form.startDate) return 'Pick a start date';
    if (form.endDate && new Date(form.endDate) < new Date(form.startDate)) return 'The end time is before the start time';
    if (form.mode !== 'online' && !form.venue.trim()) return 'Add a venue';
  }
  if (step === 'tickets') {
    const tiers = form.ticketTypes.filter((t) => t.active !== false);
    if (!tiers.length || tiers.some((t) => !String(t.name).trim())) return 'Every ticket tier needs a name';
    if (tiers.some((t) => Number(t.price) < 0 || !(Number(t.quantity) > 0))) return 'Check the ticket prices and quantities';
  }
  if (step === 'site' && form.site.enabled && form.site.slug && form.site.slug.length < 3) return 'Website address needs at least 3 characters';
  return null;
}

function timeLabel(start, end) {
  const f = (d) => new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  return start && end ? `${f(start)} - ${f(end)}` : '';
}

export default function EventEditor() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { meta } = useMeta();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [form, setForm] = useState(isEdit ? null : blank());
  const [status, setStatus] = useState('draft');
  const [section, setSection] = useState(params.get('step') || 'basics');
  const [receiving, setReceiving] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loadErr, setLoadErr] = useState(null);

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/organizer/events/${id}`).then((e) => {
      setStatus(e.status);
      setForm({
        ...blank(), ...e,
        startDate: toInputDateTime(e.startDate), endDate: toInputDateTime(e.endDate),
        ticketTypes: e.ticketTypes.map((t) => ({ ...t })), speakers: e.speakers || [], agenda: e.agenda || [], notifyAttendees: true,
        ticketDesign: mergeDesign(e.ticketDesign), site: mergeSite(e.site), checkout: mergeCheckout(e.checkout),
      });
    }).catch(setLoadErr);
  }, [id, isEdit]);

  // the first save of a new event moves to /events/:id/edit?step=… — follow the step in the URL
  const stepParam = params.get('step');
  useEffect(() => {
    if (stepParam) setSection(stepParam);
  }, [stepParam, id]);

  useEffect(() => {
    api.get('/organizer/receiving').then(setReceiving).catch(() => setReceiving({}));
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const setList = (key, i, patch) => setForm((f) => ({ ...f, [key]: f[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const addTo = (key, item) => setForm((f) => ({ ...f, [key]: [...f[key], item] }));
  const removeFrom = (key, i) => setForm((f) => ({ ...f, [key]: f[key].filter((_, j) => j !== i) }));

  const defaultCurrency = form?.currency || meta.currency;
  const summary = useMemo(() => {
    if (!form) return {};
    const ev = { ...form, currency: defaultCurrency };
    const active = form.ticketTypes.filter((t) => t.active !== false);
    const potential = {};
    for (const t of active) {
      const c = tierCurrency(t, ev);
      potential[c] = (potential[c] || 0) + (Number(t.price) || 0) * (Number(t.quantity) || 0);
    }
    const cheap = cheapestTier(ev, active);
    return {
      capacity: active.reduce((s, t) => s + (Number(t.quantity) || 0), 0),
      from: cheap ? Number(cheap.price) || 0 : 0,
      fromCurrency: cheap ? tierCurrency(cheap, ev) : defaultCurrency,
      potential,
      currencies: Object.keys(potential),
    };
  }, [form, defaultCurrency]);

  const isDraft = status === 'draft';
  const steps = isDraft ? [...SECTIONS, REVIEW] : SECTIONS;
  const stepIndex = Math.max(0, steps.findIndex((s) => s.id === section));
  const directReady = receiving ? [...(receiving.upiId ? ['upi'] : []), ...(receiving.accountNumber || receiving.iban || receiving.qrImage ? ['bank_transfer'] : [])] : undefined;

  if (loadErr) return <ErrorState error={loadErr} />;
  if (!form) return <Skeleton className="h-[70vh]" />;

  const payloadOf = () => ({
    ...form,
    currency: defaultCurrency,
    startDate: form.startDate ? new Date(form.startDate).toISOString() : undefined,
    endDate: form.endDate ? new Date(form.endDate).toISOString() : undefined,
    time: timeLabel(form.startDate, form.endDate) || form.time,
    location: form.mode === 'online' ? form.location || 'Online' : form.location,
    status: isEdit ? status : 'draft',
  });

  /**
   * Save the event. Drafts are saved step by step:
   *  - mode 'stay'  → save, stay on this step
   *  - mode 'next'  → check this step, save, go to the next step
   *  - mode 'publish' → check every step, save, then publish
   */
  const save = async (mode = 'stay') => {
    const all = SECTIONS.map((x) => x.id);
    const toCheck = mode === 'publish' || !isDraft ? all : mode === 'next' ? [section] : ['basics'];
    for (const step of toCheck) {
      const problem = stepProblem(step, form);
      if (problem) { setSection(step); return showToast(problem, 'error'); }
    }
    setBusy(true);
    try {
      const res = isEdit ? await api.put(`/organizer/events/${id}`, payloadOf()) : await api.post('/organizer/events', payloadOf());
      const savedId = res.data.id;
      if (mode === 'publish') {
        const pub = await api.post(`/organizer/events/${savedId}/status`, { status: 'published' });
        showToast(pub.data?.moderation === 'pending' ? 'Submitted for review — it goes live once approved.' : 'Event published!');
        return navigate(`/organizer/events/${savedId}`);
      }
      const nextStep = mode === 'next' ? steps[stepIndex + 1]?.id || section : section;
      showToast(isDraft ? (mode === 'next' ? 'Draft saved' : 'Draft saved — you can finish it any time') : res.message || 'Saved');
      if (!isEdit) return navigate(`/organizer/events/${savedId}/edit?step=${nextStep}`, { replace: true });
      setSection(nextStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const goTo = (stepId) => {
    if (!isEdit && stepId !== 'basics') return showToast('Save the basics first — then the other steps unlock', 'info');
    setSection(stepId);
  };

  return (
    <>
      <Link to={isEdit ? `/organizer/events/${id}` : '/organizer/events'} className="inline-flex items-center gap-1 text-[12.5px] font-semibold ps-muted hover:text-[var(--ps-ink)] mb-3"><ChevronLeft className="w-4 h-4" /> Back</Link>
      <PageHeader
        eyebrow={isEdit && status !== 'draft' ? 'Edit event' : `New event${isEdit ? ' · step ' + (stepIndex + 1) + ' of ' + steps.length : ''}`}
        title={form.title || 'Untitled event'}
        actions={
          <>
            {isDraft && <span className="ps-badge">Draft</span>}
            <button className="ps-btn" disabled={busy} onClick={() => save('stay')}><Save /> {isDraft ? 'Save draft' : 'Save changes'}</button>
            {isDraft && isEdit && section !== 'review' && <button className="ps-btn ps-btn-gold" disabled={busy} onClick={() => setSection('review')}><Send /> Review & publish</button>}
          </>
        }
      />

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div>
          {isDraft ? (
            <ol className="es-steps mb-5" aria-label="Event setup steps">
              {steps.map((s, i) => {
                const locked = !isEdit && i > 0;
                const done = isEdit && i < stepIndex && !stepProblem(s.id, form);
                return (
                  <li key={s.id}>
                    <button type="button" className={`es-step ${section === s.id ? 'on' : ''} ${done ? 'done' : ''}`} onClick={() => goTo(s.id)} aria-current={section === s.id ? 'step' : undefined}>
                      <span className="es-step-n">{locked ? <Lock /> : done ? <Check /> : i + 1}</span>
                      <span className="es-step-l">{s.label}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="ps-tabs mb-5" style={{ flexWrap: 'wrap', overflow: 'visible' }}>
              {SECTIONS.map((s) => (
                <button key={s.id} className={`ps-tab ${section === s.id ? 'on' : ''}`} onClick={() => setSection(s.id)}><s.icon />{s.label}</button>
              ))}
            </div>
          )}

          {section === 'basics' && (
            <Panel className="ps-fade-in">
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Event title" className="sm:col-span-2"><input className="ps-input" value={form.title} onChange={set('title')} placeholder="e.g. Founders Summit 2026" maxLength={200} /></Field>
                <Field label="Tagline" className="sm:col-span-2" hint="One line that sells the experience"><input className="ps-input" value={form.tagline} onChange={set('tagline')} maxLength={300} /></Field>
                <Field label="Category">
                  <select className="ps-select" value={form.category} onChange={set('category')}>{meta.categories.map((c) => <option key={c}>{c}</option>)}</select>
                </Field>
                <Field label="Host name" hint="Defaults to your organization"><input className="ps-input" value={form.organizerName ?? form.organizer?.name ?? user.company ?? user.name} onChange={set('organizerName')} /></Field>
                <Field label="Description" className="sm:col-span-2"><textarea className="ps-textarea !min-h-[160px]" value={form.description} onChange={set('description')} maxLength={5000} placeholder="What will attendees experience? Who is it for?" /></Field>
              </div>
              <div className="mt-5">
                <div className="ps-label mb-2 flex items-center gap-1.5"><ImageIcon className="w-3.5 h-3.5" /> Cover image</div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {PRESET_IMAGES.map(([label, url]) => (
                    <button key={url} type="button" onClick={() => setForm((f) => ({ ...f, image: url }))} className="relative h-16 rounded-xl overflow-hidden border-2 transition-all" style={{ borderColor: form.image === url ? 'var(--ps-gold)' : 'transparent' }}>
                      <img src={url.replace('w=1200', 'w=300')} alt={label} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                <Field label="…or paste an image URL" className="mt-3"><input className="ps-input" value={form.image} onChange={set('image')} /></Field>
              </div>
            </Panel>
          )}

          {section === 'when' && (
            <Panel className="ps-fade-in">
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Starts"><input type="datetime-local" className="ps-input" value={form.startDate} onChange={set('startDate')} /></Field>
                <Field label="Ends"><input type="datetime-local" className="ps-input" value={form.endDate} min={form.startDate} onChange={set('endDate')} /></Field>
                <div className="sm:col-span-2">
                  <div className="ps-label mb-2">Format</div>
                  <Segmented value={form.mode} onChange={set('mode')} options={[{ value: 'in_person', label: 'In person' }, { value: 'online', label: 'Online' }, { value: 'hybrid', label: 'Hybrid' }]} />
                </div>
                {form.mode !== 'online' && <Field label="Venue"><input className="ps-input" value={form.venue} onChange={set('venue')} placeholder="Venue name & address" /></Field>}
                <Field label={form.mode === 'online' ? 'Location label' : 'City'}><input className="ps-input" value={form.location} onChange={set('location')} placeholder={form.mode === 'online' ? 'Online' : 'Riyadh, KSA'} /></Field>
                {form.mode !== 'in_person' && <Field label="Stream / meeting link" className="sm:col-span-2" hint="Only shown to ticket holders"><input className="ps-input" value={form.onlineUrl} onChange={set('onlineUrl')} placeholder="https://" /></Field>}
              </div>
              {isEdit && <div className="mt-4"><Toggle label="Notify attendees about date or venue changes" hint="Sends an in-app + email update to everyone holding a ticket" checked={form.notifyAttendees} onChange={(v) => setForm((f) => ({ ...f, notifyAttendees: v }))} /></div>}
            </Panel>
          )}

          {section === 'tickets' && (
            <Panel className="ps-fade-in" title="Ticket tiers" subtitle="Each tier can be priced in its own currency. A buyer pays for one currency per order. Tiers with sales keep their currency and can't drop below the amount already sold." actions={<button className="ps-btn ps-btn-sm" onClick={() => addTo('ticketTypes', { name: '', description: '', price: 0, quantity: 50, maxPerOrder: 10, active: true, currency: '' })}><Plus /> Add tier</button>}>
              <div className="flex flex-wrap items-end gap-3 mb-4">
                <Field label="Default currency" hint="Used by every tier set to “Default”" className="min-w-[220px]">
                  <select className="ps-select" value={defaultCurrency} onChange={set('currency')}>
                    {CURRENCIES.map(([c, l]) => <option key={c} value={c}>{c} · {l}</option>)}
                  </select>
                </Field>
                {summary.currencies?.length > 1 && <span className="ps-badge gold mb-2">Selling in {summary.currencies.join(' + ')}</span>}
              </div>
              <div className="space-y-3">
                {form.ticketTypes.map((t, i) => (
                  <div key={t._id || i} className="rounded-2xl p-4" style={{ border: '1px solid var(--ps-line)', background: 'rgba(0,0,0,.25)', opacity: t.active === false ? 0.55 : 1 }}>
                    <div className="grid sm:grid-cols-[1.15fr_1fr_.75fr_.65fr_.55fr_auto] gap-3 items-end">
                      <Field label="Tier name"><input className="ps-input" value={t.name} onChange={(e) => setList('ticketTypes', i, { name: e.target.value })} placeholder="VIP" /></Field>
                      <Field label="Currency">
                        <select className="ps-select" value={t.currency || ''} disabled={t.sold > 0} title={t.sold > 0 ? 'This tier has sales, so its currency is locked' : undefined} onChange={(e) => setList('ticketTypes', i, { currency: e.target.value })}>
                          <option value="">Default ({defaultCurrency})</option>
                          {CURRENCIES.map(([c]) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </Field>
                      <Field label={`Price (${tierCurrency(t, { currency: defaultCurrency })})`}><input type="number" min="0" step="0.01" className="ps-input" value={t.price} onChange={(e) => setList('ticketTypes', i, { price: e.target.value })} /></Field>
                      <Field label="Quantity"><input type="number" min={t.sold || 1} className="ps-input" value={t.quantity} onChange={(e) => setList('ticketTypes', i, { quantity: e.target.value })} /></Field>
                      <Field label="Max / order"><input type="number" min="1" max="50" className="ps-input" value={t.maxPerOrder} onChange={(e) => setList('ticketTypes', i, { maxPerOrder: e.target.value })} /></Field>
                      <button className="ps-btn ps-btn-ghost ps-btn-icon mb-1" disabled={form.ticketTypes.length === 1} onClick={() => (t.sold ? setList('ticketTypes', i, { active: !t.active }) : removeFrom('ticketTypes', i))} title={t.sold ? 'Has sales — toggle availability' : 'Remove tier'}><Trash2 /></button>
                    </div>
                    <div className="grid sm:grid-cols-[1fr_auto] gap-3 mt-3 items-end">
                      <Field label="What's included"><input className="ps-input" value={t.description} onChange={(e) => setList('ticketTypes', i, { description: e.target.value })} placeholder="Front-row seating, lounge access…" /></Field>
                      <ColorField label="Ticket colour" value={t.color || ''} onChange={(c) => setList('ticketTypes', i, { color: c })} allowEmpty />
                    </div>
                    {t.sold > 0 && <div className="ps-muted text-[11.5px] mt-2">{t.sold} sold · {t.active === false ? 'hidden from sale' : 'on sale'}</div>}
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {section === 'program' && (
            <div className="space-y-5 ps-fade-in">
              <Panel title="Speakers & performers" actions={<button className="ps-btn ps-btn-sm" onClick={() => addTo('speakers', { name: '', title: '', avatar: '' })}><Plus /> Add</button>}>
                {form.speakers.length === 0 && <p className="ps-muted text-[13px]">No speakers yet.</p>}
                <div className="space-y-3">
                  {form.speakers.map((s, i) => (
                    <div key={i} className="grid sm:grid-cols-[1fr_1fr_1.2fr_auto] gap-3 items-end">
                      <Field label="Name"><input className="ps-input" value={s.name} onChange={(e) => setList('speakers', i, { name: e.target.value })} /></Field>
                      <Field label="Title"><input className="ps-input" value={s.title} onChange={(e) => setList('speakers', i, { title: e.target.value })} /></Field>
                      <Field label="Photo URL"><input className="ps-input" value={s.avatar || ''} onChange={(e) => setList('speakers', i, { avatar: e.target.value })} /></Field>
                      <button className="ps-btn ps-btn-ghost ps-btn-icon mb-1" onClick={() => removeFrom('speakers', i)}><Trash2 /></button>
                    </div>
                  ))}
                </div>
              </Panel>
              <Panel title="Agenda" actions={<button className="ps-btn ps-btn-sm" onClick={() => addTo('agenda', { time: '', title: '' })}><ListOrdered /> Add slot</button>}>
                {form.agenda.length === 0 && <p className="ps-muted text-[13px]">No agenda yet.</p>}
                <div className="space-y-3">
                  {form.agenda.map((a, i) => (
                    <div key={i} className="grid grid-cols-[120px_1fr_auto] gap-3 items-end">
                      <Field label="Time"><input className="ps-input" value={a.time} onChange={(e) => setList('agenda', i, { time: e.target.value })} placeholder="09:00 AM" /></Field>
                      <Field label="Session"><input className="ps-input" value={a.title} onChange={(e) => setList('agenda', i, { title: e.target.value })} /></Field>
                      <button className="ps-btn ps-btn-ghost ps-btn-icon mb-1" onClick={() => removeFrom('agenda', i)}><Trash2 /></button>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          )}

          {section === 'design' && <TicketDesignPanel form={form} setForm={setForm} />}
          {section === 'site' && <SitePanel form={form} setForm={setForm} eventId={id} />}
          {section === 'checkout' && <CheckoutPanel form={form} setForm={setForm} meta={meta} receiving={receiving} onReceiving={setReceiving} currencies={summary.currencies} />}
          {section === 'review' && <ReviewPanel form={form} meta={meta} summary={summary} directReady={directReady} defaultCurrency={defaultCurrency} goTo={setSection} />}

          {/* Step navigation */}
          <div className="es-stepbar">
            {isDraft && stepIndex > 0 ? <button className="ps-btn" disabled={busy} onClick={() => setSection(steps[stepIndex - 1].id)}><ArrowLeft /> Back</button> : <span />}
            <div className="flex flex-wrap gap-2 justify-end">
              {isDraft ? (
                section === 'review' ? (
                  <button className="ps-btn ps-btn-gold !h-11 !px-5" disabled={busy} onClick={() => save('publish')}><Rocket /> Publish event</button>
                ) : (
                  <>
                    <button className="ps-btn" disabled={busy} onClick={() => save('stay')}><Save /> Save draft</button>
                    <button className="ps-btn ps-btn-gold" disabled={busy} onClick={() => save('next')}>Save & continue <ArrowRight /></button>
                  </>
                )
              ) : (
                <button className="ps-btn ps-btn-gold" disabled={busy} onClick={() => save('stay')}><Save /> Save changes</button>
              )}
            </div>
          </div>
        </div>

        {/* Live preview */}
        <div className="xl:sticky xl:top-[84px] space-y-4">
          {section === 'design' && <TicketPreview form={form} />}
          {section === 'site' && <SitePreview form={form} savedSlug={isEdit && form.site.slug ? form.site.slug : ''} />}
          {section === 'checkout' && <CheckoutPreview form={{ ...form, currency: defaultCurrency }} meta={meta} directReady={directReady} />}
          {!['design', 'site', 'checkout'].includes(section) && <>
          <div className="ps-panel overflow-hidden">
            <div className="h-44 bg-cover bg-center relative" style={{ backgroundImage: `url('${form.image}')` }}>
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
              <div className="absolute left-4 bottom-3 right-4">
                <span className="ps-badge gold">{form.category}</span>
                <div className="ps-title text-[1.3rem] mt-2 line-clamp-2">{form.title || 'Your event title'}</div>
              </div>
            </div>
            <div className="p-4 space-y-2 text-[12.5px] ps-soft">
              <div className="flex items-center gap-2"><Clock className="w-3.5 h-3.5" style={{ color: 'var(--ps-gold)' }} />{form.startDate ? new Date(form.startDate).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'Pick a date'}</div>
              <div className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5" style={{ color: 'var(--ps-gold)' }} />{form.mode === 'online' ? 'Online' : [form.venue, form.location].filter(Boolean).join(', ') || 'Add a venue'}</div>
              <p className="line-clamp-3 pt-1">{form.tagline || 'Add a tagline to hook attendees.'}</p>
            </div>
            <div className="px-4 pb-4 flex items-center justify-between">
              <span className="font-extrabold" style={{ color: 'var(--ps-gold-hi)' }}>{summary.from ? `From ${money(summary.from, summary.fromCurrency)}` : 'Free'}</span>
              <span className="ps-btn ps-btn-gold ps-btn-sm pointer-events-none">Get tickets</span>
            </div>
          </div>
          <Panel>
            <div className="ps-label mb-3 flex items-center gap-1.5"><Eye className="w-3.5 h-3.5" /> Summary</div>
            <div className="space-y-2 text-[13px]">
              <div className="flex justify-between"><span className="ps-muted">Tiers</span><span className="font-bold">{form.ticketTypes.length}</span></div>
              <div className="flex justify-between"><span className="ps-muted">Capacity</span><span className="font-bold">{summary.capacity}</span></div>
              <div className="flex justify-between gap-3"><span className="ps-muted">Potential gross</span><span className="font-bold text-right">{summary.currencies.map((c) => money(summary.potential[c], c)).join(' + ') || money(0, defaultCurrency)}</span></div>
              <div className="flex justify-between"><span className="ps-muted">Platform fee</span><span className="font-bold">{meta.platformFeePercent}% + {money(meta.platformFeeFixed, undefined, { cents: true })}</span></div>
            </div>
          </Panel>
          </>}
        </div>
      </div>
    </>
  );
}

/** Final step for drafts: a checklist, then Publish */
function ReviewPanel({ form, meta, summary, directReady, defaultCurrency, goTo }) {
  const ev = { ...form, currency: defaultCurrency };
  const paidCurrencies = [...new Set(form.ticketTypes.filter((t) => t.active !== false && Number(t.price) > 0).map((t) => tierCurrency(t, ev)))];
  const methodGaps = paidCurrencies.filter((c) => !methodsForEvent(ev, meta.paymentMethods, { currency: c, direct: directReady }).length);
  const rows = [
    { step: 'basics', label: 'Title, category & cover', ok: !stepProblem('basics', form), detail: form.title || 'No title yet' },
    { step: 'when', label: 'Date & place', ok: !stepProblem('when', form), detail: form.startDate ? `${new Date(form.startDate).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })} · ${form.mode === 'online' ? 'Online' : form.venue || 'no venue'}` : 'No date yet' },
    { step: 'tickets', label: 'Tickets', ok: !stepProblem('tickets', form), detail: `${form.ticketTypes.filter((t) => t.active !== false).length} tier(s) · ${summary.capacity} seats · ${summary.currencies.join(', ')}` },
    { step: 'checkout', label: 'Payments', ok: !methodGaps.length, detail: methodGaps.length ? `No payment method can take ${methodGaps.join(', ')} tickets — check Payments` : paidCurrencies.length ? paidCurrencies.map((c) => `${c}: ${methodsForEvent(ev, meta.paymentMethods, { currency: c, direct: directReady }).map((m) => METHOD_NAMES[m] || m).join(', ')}`).join(' · ') : 'Free event — no payment needed' },
    { step: 'design', label: 'Ticket design', ok: true, optional: true, detail: `${form.ticketDesign.layout} layout` },
    { step: 'site', label: 'Event website', ok: !stepProblem('site', form), optional: true, detail: form.site.enabled ? `/e/${form.site.slug || '…'}` : 'Off' },
  ];
  const blocking = rows.filter((r) => !r.ok && !r.optional);
  return (
    <Panel className="ps-fade-in" title="Ready to go live?" subtitle="Publishing puts tickets on sale. You can still edit everything afterwards.">
      <div className="space-y-2">
        {rows.map((r) => (
          <button key={r.step} type="button" onClick={() => goTo(r.step)} className="w-full text-left flex items-start gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-white/[.03]" style={{ border: '1px solid var(--ps-line)' }}>
            <span className="mt-0.5 w-6 h-6 rounded-full grid place-items-center flex-shrink-0" style={{ background: r.ok ? 'rgba(74,222,128,.15)' : 'rgba(248,113,113,.15)', color: r.ok ? 'var(--ps-ok)' : 'var(--ps-bad)' }}>{r.ok ? <Check className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}</span>
            <span className="min-w-0 flex-1"><span className="font-bold text-[13.5px] block">{r.label}{r.optional && <span className="ps-muted font-medium"> · optional</span>}</span><span className="ps-muted text-[12.5px] block truncate">{r.detail}</span></span>
            <span className="ps-muted text-[12px] font-semibold">Edit</span>
          </button>
        ))}
      </div>
      {blocking.length > 0 && <p className="mt-4 text-[13px]" style={{ color: 'var(--ps-bad)' }}>Fix the items marked in red before publishing.</p>}
    </Panel>
  );
}