import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowDown, Plus, Trash2, Check, X, Loader2, ExternalLink, CreditCard, Smartphone, Landmark, Globe2, Palette, QrCode, Upload, Save } from 'lucide-react';
import { api } from '../../api/client';
import { Panel, Field, Segmented, Toggle } from '../../portal/ui';
import { money, METHOD_LABELS } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { imageToDataUrl } from '../../lib/image';
import { TicketArt } from '../../tickets/TicketArt';
import { SitePage } from '../../site/EventSite';
import {
  TICKET_LAYOUTS, TICKET_PATTERNS, COLOR_PRESETS, SITE_TEMPLATES, SITE_SECTIONS, buyerFeeFor, platformFeeFor, methodsForEvent, tierCurrency, DIRECT_METHODS,
} from '../../tickets/designDefaults';

const METHOD_ICONS = { card: CreditCard, mada: CreditCard, apple_pay: Smartphone, google_pay: Smartphone, stc_pay: Smartphone, upi: QrCode, bank_transfer: Landmark };
const METHOD_HINTS = { upi: 'GPay, PhonePe, Paytm, BHIM · INR only', bank_transfer: 'Bank account or bank QR', card: 'Visa, Mastercard', mada: 'Saudi debit' };

/* ── small controls ─────────────────────────────────── */

export function ColorField({ label, value, onChange, allowEmpty, emptyLabel = 'Use accent' }) {
  return (
    <div className="ps-field">
      {label && <span className="ps-label">{label}</span>}
      <div className="flex items-center gap-2 flex-wrap">
        <label className="relative w-10 h-10 rounded-xl overflow-hidden cursor-pointer flex-shrink-0" style={{ border: '1px solid var(--ps-line-strong)', background: value || 'transparent' }} title="Pick a colour" data-es-true-color="">
          <input type="color" value={value || '#e0a53f'} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
          {!value && <Palette className="w-4 h-4 m-auto absolute inset-0" style={{ color: 'var(--ps-ink-3)' }} />}
        </label>
        <input className="ps-input !w-28 font-mono !text-[13px]" value={value} placeholder={allowEmpty ? 'auto' : '#e0a53f'} onChange={(e) => onChange(e.target.value.trim())} maxLength={7} />
        <div className="flex gap-1 flex-wrap" data-es-true-color="">
          {COLOR_PRESETS.slice(0, 8).map((c) => (
            <button key={c} type="button" onClick={() => onChange(c)} className="w-6 h-6 rounded-full" style={{ background: c, boxShadow: value === c ? '0 0 0 2px #fff, 0 0 0 4px rgba(0,0,0,.4)' : 'inset 0 0 0 1px rgba(255,255,255,.25)' }} aria-label={c} />
          ))}
        </div>
        {allowEmpty && value && <button type="button" className="ps-btn ps-btn-ghost ps-btn-sm" onClick={() => onChange('')}>{emptyLabel}</button>}
      </div>
    </div>
  );
}

function Choice({ active, onClick, title, hint, children }) {
  return (
    <button type="button" onClick={onClick} className="text-left rounded-2xl p-3 transition-all" style={{ border: `1px solid ${active ? 'var(--ps-gold)' : 'var(--ps-line)'}`, background: active ? 'rgba(224,165,63,.08)' : 'rgba(0,0,0,.2)' }}>
      {children}
      <div className="font-bold text-[13px] mt-2 flex items-center gap-1.5">{active && <Check className="w-3.5 h-3.5" style={{ color: 'var(--ps-gold)' }} />}{title}</div>
      {hint && <div className="ps-muted text-[11.5px] mt-0.5">{hint}</div>}
    </button>
  );
}

/* ── Ticket design ─────────────────────────────────── */

export function TicketDesignPanel({ form, setForm }) {
  const d = form.ticketDesign;
  const set = (patch) => setForm((f) => ({ ...f, ticketDesign: { ...f.ticketDesign, ...patch } }));
  const setShow = (k, v) => set({ show: { ...d.show, [k]: v } });
  const sample = form.ticketTypes[0];
  const setTier = (i, color) => setForm((f) => ({ ...f, ticketTypes: f.ticketTypes.map((t, j) => (j === i ? { ...t, color } : t)) }));

  return (
    <div className="space-y-5 ps-fade-in">
      <Panel title="Ticket layout" subtitle="This is exactly what buyers see at checkout, on your event website and in their wallet.">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {TICKET_LAYOUTS.map((l) => (
            <Choice key={l.id} active={d.layout === l.id} onClick={() => set({ layout: l.id })} title={l.name} hint={l.hint}>
              <div className="h-[118px] overflow-hidden rounded-xl flex items-center justify-center pointer-events-none" style={{ background: 'rgba(0,0,0,.25)' }}>
                <TicketArt event={form} design={{ ...d, layout: l.id }} tier={sample} size="sm" className="tk--xs" holderName="Alex Morgan" />
              </div>
            </Choice>
          ))}
        </div>
      </Panel>

      <Panel title="Style">
        <div className="grid sm:grid-cols-2 gap-5">
          <div><div className="ps-label mb-2">Theme</div><Segmented value={d.theme} onChange={(v) => set({ theme: v })} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} /></div>
          <div><div className="ps-label mb-2">Corners</div><Segmented value={d.corners} onChange={(v) => set({ corners: v })} options={[{ value: 'rounded', label: 'Rounded' }, { value: 'sharp', label: 'Sharp' }]} /></div>
          <ColorField label="Accent colour" value={d.accent} onChange={(v) => set({ accent: v })} />
          <ColorField label="Second colour (gradients)" value={d.accent2} onChange={(v) => set({ accent2: v })} />
          <div><div className="ps-label mb-2">Background</div><Segmented value={d.background} onChange={(v) => set({ background: v })} options={[{ value: 'gradient', label: 'Gradient' }, { value: 'solid', label: 'Solid' }, { value: 'image', label: 'Photo' }]} /></div>
          <div><div className="ps-label mb-2">Pattern</div><Segmented value={d.pattern} onChange={(v) => set({ pattern: v })} options={TICKET_PATTERNS.map((p) => ({ value: p.id, label: p.name }))} /></div>
          {d.background === 'image' && <Field label="Background photo URL" hint="Leave empty to use the event cover image" className="sm:col-span-2"><input className="ps-input" value={d.backgroundImage} onChange={(e) => set({ backgroundImage: e.target.value })} placeholder="https://" /></Field>}
        </div>
      </Panel>

      <Panel title="Text on the ticket">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Logo text" hint="Short mark, e.g. AI·26 — defaults to your initials"><input className="ps-input" value={d.logoText} maxLength={24} onChange={(e) => set({ logoText: e.target.value })} /></Field>
          <Field label="Headline" hint="Defaults to the event title"><input className="ps-input" value={d.headline} maxLength={80} onChange={(e) => set({ headline: e.target.value })} placeholder={form.title} /></Field>
          <Field label="Footer note" className="sm:col-span-2" hint="e.g. Doors open 6 PM · Photo ID required"><input className="ps-input" value={d.footerNote} maxLength={140} onChange={(e) => set({ footerNote: e.target.value })} /></Field>
        </div>
        <div className="ps-label mt-5 mb-1">Show on the ticket</div>
        <div className="grid sm:grid-cols-2 gap-x-6">
          <Toggle label="Date & time" checked={d.show.date} onChange={(v) => setShow('date', v)} />
          <Toggle label="Venue / location" checked={d.show.venue} onChange={(v) => setShow('venue', v)} />
          <Toggle label="Ticket price" checked={d.show.price} onChange={(v) => setShow('price', v)} />
          <Toggle label="Holder name" checked={d.show.holder} onChange={(v) => setShow('holder', v)} />
          <Toggle label="Organizer name" checked={d.show.organizer} onChange={(v) => setShow('organizer', v)} />
          <Toggle label="Order number" checked={d.show.orderNumber} onChange={(v) => setShow('orderNumber', v)} />
        </div>
      </Panel>

      <Panel title="Tier colours" subtitle="Give VIP, Early bird and others their own colour. Empty = the accent colour.">
        <div className="space-y-4">
          {form.ticketTypes.map((t, i) => (
            <div key={t._id || i} className="grid sm:grid-cols-[160px_1fr] gap-3 items-center">
              <div className="font-bold text-[13.5px] truncate">{t.name || `Tier ${i + 1}`}</div>
              <ColorField value={t.color || ''} onChange={(c) => setTier(i, c)} allowEmpty />
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export function TicketPreview({ form }) {
  const tiers = form.ticketTypes.filter((t) => t.active !== false);
  const [i, setI] = useState(0);
  const tier = tiers[Math.min(i, tiers.length - 1)];
  return (
    <div className="ps-panel ps-panel-pad">
      <div className="ps-label mb-3">Live ticket preview</div>
      {tiers.length > 1 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {tiers.map((t, j) => (
            <button key={t._id || j} type="button" className={`ps-btn ps-btn-sm ${j === i ? 'ps-btn-gold' : ''}`} onClick={() => setI(j)}>{t.name || `Tier ${j + 1}`}</button>
          ))}
        </div>
      )}
      <div className="flex justify-center"><TicketArt event={form} design={form.ticketDesign} tier={tier} holderName="Alex Morgan" orderNumber="ORD-2026-K7Q2ZP" code="TKT-8F2K-PREVIEW" size="sm" /></div>
      <p className="ps-hint mt-3">The QR code is replaced by each buyer's unique code.</p>
    </div>
  );
}

/* ── Event website ─────────────────────────────────── */

function useSlugCheck(slug, eventId) {
  const [state, setState] = useState({ checking: false });
  useEffect(() => {
    if (!slug) { setState({ checking: false }); return undefined; }
    setState({ checking: true });
    const t = setTimeout(() => {
      api.get(`/organizer/site-slug?slug=${encodeURIComponent(slug)}${eventId ? `&event=${eventId}` : ''}`)
        .then((r) => setState({ checking: false, ...r }))
        .catch(() => setState({ checking: false }));
    }, 400);
    return () => clearTimeout(t);
  }, [slug, eventId]);
  return state;
}

const toSlug = (v) => v.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-{2,}/g, '-').slice(0, 60);

export function SitePanel({ form, setForm, eventId }) {
  const s = form.site;
  const set = (patch) => setForm((f) => ({ ...f, site: { ...f.site, ...patch } }));
  const slugState = useSlugCheck(s.slug, eventId);
  const moveSection = (i, dir) => {
    const list = [...s.sections];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    set({ sections: list });
  };
  const toggleSection = (i, v) => set({ sections: s.sections.map((x, j) => (j === i ? { ...x, enabled: v } : x)) });
  const setFaq = (i, patch) => set({ faqs: s.faqs.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const setGallery = (i, v) => set({ gallery: s.gallery.map((x, j) => (j === i ? v : x)) });

  useEffect(() => {
    // suggest an address from the title the first time the site is switched on
    if (s.enabled && !s.slug && form.title) set({ slug: toSlug(form.title).replace(/^-|-$/g, '') });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.enabled]);

  return (
    <div className="space-y-5 ps-fade-in">
      <Panel title="Event website" subtitle="A branded page with its own link, built from this event's details.">
        <Toggle label="Publish an event website" hint="Visitors can buy tickets directly on it. It goes live when the event is published." checked={s.enabled} onChange={(v) => set({ enabled: v })} />
        <Field label="Website address" className="mt-3">
          <div className="flex items-center rounded-xl overflow-hidden" style={{ border: '1px solid var(--ps-line)' }}>
            <span className="px-3 text-[13px] ps-muted whitespace-nowrap" style={{ background: 'rgba(255,255,255,.03)' }}>{window.location.host}/e/</span>
            <input className="ps-input !border-0 !rounded-none" value={s.slug} onChange={(e) => set({ slug: toSlug(e.target.value) })} placeholder="my-event" />
            <span className="px-3">
              {slugState.checking ? <Loader2 className="w-4 h-4 animate-spin ps-muted" /> : s.slug && slugState.available !== undefined && (slugState.available ? <Check className="w-4 h-4" style={{ color: 'var(--ps-ok)' }} /> : <X className="w-4 h-4" style={{ color: 'var(--ps-bad)' }} />)}
            </span>
          </div>
          {s.slug && !slugState.checking && slugState.available === false && <span className="ps-hint" style={{ color: 'var(--ps-bad)' }}>{slugState.reserved ? 'That address is reserved.' : slugState.taken ? 'Already taken — try another.' : 'Use at least 3 characters.'}</span>}
        </Field>
      </Panel>

      <Panel title="Template">
        <div className="grid sm:grid-cols-2 gap-3">
          {SITE_TEMPLATES.map((t) => <Choice key={t.id} active={s.template === t.id} onClick={() => set({ template: t.id })} title={t.name} hint={t.hint} />)}
        </div>
        <div className="grid sm:grid-cols-2 gap-5 mt-5">
          <div><div className="ps-label mb-2">Mode</div><Segmented value={s.mode} onChange={(v) => set({ mode: v })} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} /></div>
          <div><div className="ps-label mb-2">Heading font</div><Segmented value={s.font} onChange={(v) => set({ font: v })} options={[{ value: 'serif', label: 'Serif' }, { value: 'sans', label: 'Sans' }, { value: 'display', label: 'Display' }, { value: 'mono', label: 'Mono' }]} /></div>
          <div className="sm:col-span-2"><ColorField label="Brand colour" value={s.accent} onChange={(v) => set({ accent: v })} /></div>
        </div>
        <button type="button" className="ps-btn ps-btn-sm mt-4" onClick={() => set({ accent: form.ticketDesign.accent, mode: form.ticketDesign.theme })}>Match my ticket colours</button>
      </Panel>

      <Panel title="Hero">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Headline" hint="Defaults to the event title"><input className="ps-input" value={s.headline} maxLength={140} onChange={(e) => set({ headline: e.target.value })} placeholder={form.title} /></Field>
          <Field label="Button label"><input className="ps-input" value={s.ctaLabel} maxLength={40} onChange={(e) => set({ ctaLabel: e.target.value })} /></Field>
          <Field label="Sub-headline" className="sm:col-span-2" hint="Defaults to the tagline"><input className="ps-input" value={s.subheadline} maxLength={300} onChange={(e) => set({ subheadline: e.target.value })} placeholder={form.tagline} /></Field>
          <Field label="Hero image URL" className="sm:col-span-2" hint="Defaults to the event cover image"><input className="ps-input" value={s.heroImage} onChange={(e) => set({ heroImage: e.target.value })} placeholder="https://" /></Field>
        </div>
        <Toggle label="Show a countdown to the event" checked={s.showCountdown} onChange={(v) => set({ showCountdown: v })} />
      </Panel>

      <Panel title="Sections" subtitle="Switch sections on or off and set their order.">
        <div className="space-y-2">
          {s.sections.map((x, i) => (
            <div key={x.key} className="flex items-center gap-3 rounded-xl px-3 py-2" style={{ border: '1px solid var(--ps-line)', opacity: x.enabled ? 1 : 0.55 }}>
              <span className="text-[12px] font-bold ps-muted w-5">{i + 1}</span>
              <span className="font-semibold text-[13.5px] flex-1">{SITE_SECTIONS[x.key]}</span>
              <button type="button" className="ps-btn ps-btn-ghost ps-btn-icon" disabled={i === 0} onClick={() => moveSection(i, -1)} aria-label="Move up"><ArrowUp /></button>
              <button type="button" className="ps-btn ps-btn-ghost ps-btn-icon" disabled={i === s.sections.length - 1} onClick={() => moveSection(i, 1)} aria-label="Move down"><ArrowDown /></button>
              <button type="button" role="switch" aria-checked={x.enabled} aria-label={`Show ${SITE_SECTIONS[x.key]}`} className={`ps-toggle ${x.enabled ? 'on' : ''}`} onClick={() => toggleSection(i, !x.enabled)} />
            </div>
          ))}
        </div>
        <p className="ps-hint mt-3">Speakers and Agenda come from the “Speakers & agenda” tab; they're hidden automatically when empty.</p>
      </Panel>

      <Panel title="FAQ" actions={<button type="button" className="ps-btn ps-btn-sm" onClick={() => set({ faqs: [...s.faqs, { q: '', a: '' }] })}><Plus /> Add question</button>}>
        {s.faqs.length === 0 && <p className="ps-muted text-[13px]">No questions yet — parking, dress code, age limits and refunds are popular ones.</p>}
        <div className="space-y-3">
          {s.faqs.map((f, i) => (
            <div key={i} className="grid gap-2 rounded-xl p-3" style={{ border: '1px solid var(--ps-line)' }}>
              <div className="flex gap-2"><input className="ps-input" value={f.q} onChange={(e) => setFaq(i, { q: e.target.value })} placeholder="Question" /><button type="button" className="ps-btn ps-btn-ghost ps-btn-icon" onClick={() => set({ faqs: s.faqs.filter((_, j) => j !== i) })}><Trash2 /></button></div>
              <textarea className="ps-textarea !min-h-[70px]" value={f.a} onChange={(e) => setFaq(i, { a: e.target.value })} placeholder="Answer" />
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Gallery" actions={<button type="button" className="ps-btn ps-btn-sm" onClick={() => set({ gallery: [...s.gallery, ''] })}><Plus /> Add photo</button>}>
        {s.gallery.length === 0 && <p className="ps-muted text-[13px]">Add photo URLs from past editions or the venue.</p>}
        <div className="space-y-2">
          {s.gallery.map((g, i) => (
            <div key={i} className="flex gap-2"><input className="ps-input" value={g} onChange={(e) => setGallery(i, e.target.value)} placeholder="https://" /><button type="button" className="ps-btn ps-btn-ghost ps-btn-icon" onClick={() => set({ gallery: s.gallery.filter((_, j) => j !== i) })}><Trash2 /></button></div>
          ))}
        </div>
      </Panel>

      <Panel title="Contact & links">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Contact email"><input type="email" className="ps-input" value={s.contactEmail} onChange={(e) => set({ contactEmail: e.target.value })} /></Field>
          {['website', 'instagram', 'x', 'linkedin'].map((k) => (
            <Field key={k} label={k === 'x' ? 'X (Twitter)' : k[0].toUpperCase() + k.slice(1)}><input className="ps-input" value={s.socials[k]} onChange={(e) => set({ socials: { ...s.socials, [k]: e.target.value } })} placeholder="https://" /></Field>
          ))}
        </div>
      </Panel>
    </div>
  );
}

/** Scaled-down live render of the website */
export function SitePreview({ form, savedSlug }) {
  const wrap = useRef(null);
  const [scale, setScale] = useState(0.3);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 1280));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const draft = { ...form, id: form.id || 'preview', displayDate: form.startDate ? new Date(form.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '', organizer: form.organizer || { name: form.organizerName } };
  return (
    <div className="ps-panel ps-panel-pad">
      <div className="flex items-center justify-between mb-3">
        <div className="ps-label">Live website preview</div>
        {savedSlug && <a className="ps-btn ps-btn-sm" href={`/e/${savedSlug}`} target="_blank" rel="noreferrer"><ExternalLink /> Open</a>}
      </div>
      <div ref={wrap} className="rounded-xl overflow-hidden relative" style={{ height: 560, border: '1px solid var(--ps-line)' }}>
        <div style={{ width: 1280, transform: `scale(${scale})`, transformOrigin: '0 0', pointerEvents: 'none', height: 560 / scale, overflow: 'hidden' }}>
          <SitePage event={draft} embedded />
        </div>
      </div>
      <p className="ps-hint mt-3">{form.site.enabled ? <><Globe2 className="inline w-3.5 h-3.5" /> {window.location.host}/e/{form.site.slug || '…'}</> : 'Switch the website on to give it a public link.'}</p>
    </div>
  );
}

/* ── Payments & checkout ───────────────────────────── */

/** Organizer-level accounts for UPI / bank payments (shared by all their events) */
function ReceivingAccounts({ receiving, onSaved }) {
  const { showToast } = useToast();
  const [r, setR] = useState(receiving);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  useEffect(() => setR(receiving), [receiving]);
  if (!r) return <Panel title="Receive payments directly"><p className="ps-muted text-[13px]">Loading…</p></Panel>;
  const set = (k) => (e) => setR((x) => ({ ...x, [k]: e.target.value }));
  const dirty = JSON.stringify(r) !== JSON.stringify(receiving);
  const save = async () => {
    setBusy(true);
    try {
      const res = await api.put('/organizer/receiving', r);
      onSaved(res.data);
      showToast(res.message || 'Saved');
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      setR((x) => ({ ...x, qrImage: '' }));
      const url = await imageToDataUrl(f);
      setR((x) => ({ ...x, qrImage: url }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
  return (
    <Panel
      title="Receive payments directly"
      subtitle="Buyers pay straight into your UPI ID or bank account, then enter their transaction ID. You confirm it under Orders & payments → To verify, and the tickets are issued. These accounts are used by all your events."
      actions={<button className="ps-btn ps-btn-sm ps-btn-gold" disabled={!dirty || busy} onClick={save}><Save /> {busy ? 'Saving…' : 'Save accounts'}</button>}
    >
      <div className="ps-label mb-2 flex items-center gap-1.5"><QrCode className="w-3.5 h-3.5" /> UPI (India · INR)</div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="UPI ID" hint="From GPay / PhonePe / Paytm → profile, e.g. name@okhdfcbank"><input className="ps-input" value={r.upiId || ''} onChange={set('upiId')} placeholder="yourname@okaxis" autoComplete="off" /></Field>
        <Field label="Name shown in the UPI app"><input className="ps-input" value={r.upiName || ''} onChange={set('upiName')} placeholder="Your organisation" /></Field>
      </div>
      <div className="ps-label mt-6 mb-2 flex items-center gap-1.5"><Landmark className="w-3.5 h-3.5" /> Bank transfer (any currency)</div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Bank name"><input className="ps-input" value={r.bankName || ''} onChange={set('bankName')} placeholder="Al Rajhi Bank" /></Field>
        <Field label="Account holder name"><input className="ps-input" value={r.accountName || ''} onChange={set('accountName')} /></Field>
        <Field label="Account number"><input className="ps-input" value={r.accountNumber || ''} onChange={set('accountNumber')} autoComplete="off" /></Field>
        <Field label="IBAN"><input className="ps-input font-mono" value={r.iban || ''} onChange={set('iban')} placeholder="SA00 0000 0000 0000 0000 0000" autoComplete="off" /></Field>
        <Field label="IFSC / SWIFT"><input className="ps-input font-mono" value={r.ifsc || ''} onChange={set('ifsc')} /></Field>
        <div className="ps-field">
          <span className="ps-label">Bank payment QR (optional)</span>
          <div className="flex items-center gap-3">
            {r.qrImage ? <img src={r.qrImage} alt="Bank QR" className="w-20 h-20 rounded-lg object-contain bg-white p-1" data-es-true-color="" /> : <div className="w-20 h-20 rounded-lg grid place-items-center ps-muted" style={{ border: '1px dashed var(--ps-line-strong)' }}><QrCode className="w-6 h-6" /></div>}
            <div className="flex flex-col gap-1.5">
              <button type="button" className="ps-btn ps-btn-sm" onClick={() => fileRef.current?.click()}><Upload /> {r.qrImage ? 'Replace' : 'Upload QR'}</button>
              {r.qrImage && <button type="button" className="ps-btn ps-btn-sm ps-btn-ghost" onClick={() => setR((x) => ({ ...x, qrImage: '' }))}><Trash2 /> Remove</button>}
            </div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={pick} />
          </div>
          <span className="ps-hint">Your bank app's “Receive money” QR — buyers scan it to pay.</span>
        </div>
      </div>
      <Field label="Note for buyers (optional)" className="mt-4" hint="e.g. Payments are confirmed within 2 hours, 9 AM – 9 PM"><textarea className="ps-textarea !min-h-[64px]" maxLength={500} value={r.instructions || ''} onChange={set('instructions')} /></Field>
      {dirty && <p className="ps-hint mt-3" style={{ color: 'var(--ps-gold-hi)' }}>Unsaved account changes — click “Save accounts”.</p>}
    </Panel>
  );
}

const readyFrom = (r) => (r ? [...(r.upiId ? ['upi'] : []), ...(r.accountNumber || r.iban || r.qrImage ? ['bank_transfer'] : [])] : undefined);

/* ── Payments & checkout ───────────────────────────── */

export function CheckoutPanel({ form, setForm, meta, receiving, onReceiving, currencies = [] }) {
  const c = form.checkout;
  const set = (patch) => setForm((f) => ({ ...f, checkout: { ...f.checkout, ...patch } }));
  const all = meta.paymentMethods || [];
  const picked = c.methods.length ? c.methods.filter((m) => all.includes(m)) : all;
  const ready = readyFrom(receiving);
  const toggle = (m) => {
    const next = picked.includes(m) ? picked.filter((x) => x !== m) : [...picked, m];
    if (!next.length) return;
    set({ methods: next.length === all.length ? [] : next });
  };

  return (
    <div className="space-y-5 ps-fade-in">
      <Panel title="Payment methods" subtitle="Choose what buyers can pay with for this event. Only methods your platform admin has switched on are listed.">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {all.map((m) => {
            const Icon = METHOD_ICONS[m] || CreditCard;
            const on = picked.includes(m);
            const needsSetup = DIRECT_METHODS.includes(m) && ready && !ready.includes(m);
            return (
              <button key={m} type="button" onClick={() => toggle(m)} className="rounded-xl px-3 py-2.5 flex items-center gap-2 text-left transition-all" style={{ border: `1px solid ${on ? 'var(--ps-gold)' : 'var(--ps-line)'}`, background: on ? 'rgba(224,165,63,.12)' : 'transparent', color: on ? '#ffe3a3' : 'var(--ps-ink-3)' }}>
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-bold">{METHOD_LABELS[m] || m}</span>
                  <span className="block text-[11px] font-medium truncate" style={{ color: needsSetup && on ? 'var(--ps-bad)' : 'var(--ps-ink-3)' }}>{needsSetup ? 'Add account below' : METHOD_HINTS[m] || 'Wallet checkout'}</span>
                </span>
                {on && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
              </button>
            );
          })}
        </div>
        <p className="ps-hint mt-3">{c.methods.length ? `${picked.length} of ${all.length} methods on.` : 'All available methods are on.'} At least one must stay on. Free tickets skip payment automatically.{picked.includes('upi') && currencies.length && !currencies.includes('INR') ? ' UPI only shows for INR tickets — none of your tiers are in INR yet.' : ''}</p>
      </Panel>

      {all.some((m) => DIRECT_METHODS.includes(m)) && <ReceivingAccounts receiving={receiving} onSaved={onReceiving} />}

      <Panel title="Service fee" subtitle={`Platform fee: ${meta.platformFeePercent}% + ${money(meta.platformFeeFixed, meta.currency, { cents: true })} per paid order (the fixed part applies to ${meta.currency} orders only).`}>
        <Segmented value={c.feeMode} onChange={(v) => set({ feeMode: v })} options={[{ value: 'platform', label: `Platform default (${meta.passFeesToBuyer ? 'buyer pays' : 'you pay'})` }, { value: 'pass', label: 'Buyer pays' }, { value: 'absorb', label: 'I absorb it' }]} />
        <p className="ps-hint mt-3">For UPI and bank-transfer orders the money comes straight to you, so the platform fee is deducted from your next payout instead.</p>
      </Panel>

      <Panel title="Checkout form">
        <Toggle label="Ask buyers for a phone number" hint="Required at checkout — handy for WhatsApp reminders or door lists" checked={c.collectPhone} onChange={(v) => set({ collectPhone: v })} />
        <div className="grid gap-4 mt-3">
          <Field label="Refund policy" hint="Shown at checkout and on your event website"><textarea className="ps-textarea !min-h-[80px]" maxLength={1000} value={c.refundPolicy} onChange={(e) => set({ refundPolicy: e.target.value })} placeholder="e.g. Full refund up to 7 days before the event." /></Field>
          <Field label="Terms & conditions" hint="Buyers must accept these before paying (leave empty to skip)"><textarea className="ps-textarea !min-h-[80px]" maxLength={2000} value={c.terms} onChange={(e) => set({ terms: e.target.value })} /></Field>
          <Field label="Confirmation message" hint="Shown after a successful purchase"><textarea className="ps-textarea !min-h-[70px]" maxLength={500} value={c.confirmationMessage} onChange={(e) => set({ confirmationMessage: e.target.value })} placeholder="See you there! Doors open at 6 PM." /></Field>
        </div>
      </Panel>
    </div>
  );
}

export function CheckoutPreview({ form, meta, directReady }) {
  const tiers = form.ticketTypes.filter((t) => t.active !== false && Number(t.price) > 0);
  const byCur = [...new Map(tiers.map((t) => [tierCurrency(t, form, meta.currency), t])).entries()];
  return (
    <div className="ps-panel ps-panel-pad">
      <div className="ps-label mb-3">What one ticket looks like</div>
      {!byCur.length && <p className="ps-muted text-[13px]">All tickets are free — buyers just register.</p>}
      <div className="space-y-5">
        {byCur.map(([cur, tier]) => {
          const price = Number(tier.price) || 0;
          const draft = { checkout: form.checkout };
          const fee = buyerFeeFor(draft, meta, price, cur);
          const platformFee = platformFeeFor(meta, price, cur);
          const methods = methodsForEvent(draft, meta.paymentMethods || [], { currency: cur, direct: directReady });
          return (
            <div key={cur}>
              <div className="space-y-2 text-[13px]">
                <div className="flex justify-between"><span className="ps-muted">{tier.name || 'Ticket'} <span className="ps-badge !text-[10px] ml-1">{cur}</span></span><span className="font-bold">{money(price, cur, { cents: true })}</span></div>
                <div className="flex justify-between"><span className="ps-muted">Service fee (buyer)</span><span className="font-bold">{money(fee, cur, { cents: true })}</span></div>
                <div className="flex justify-between pt-2 border-t" style={{ borderColor: 'var(--ps-line)' }}><span className="font-bold">Buyer pays</span><span className="font-extrabold" style={{ color: 'var(--ps-gold-hi)' }}>{money(price + fee, cur, { cents: true })}</span></div>
                <div className="flex justify-between"><span className="ps-muted">You receive</span><span className="font-bold" style={{ color: 'var(--ps-ok)' }}>{money(Math.max(0, price + fee - platformFee), cur, { cents: true })}</span></div>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {methods.length ? methods.map((m) => <span key={m} className="ps-badge gold">{METHOD_LABELS[m] || m}</span>) : <span className="text-[12px]" style={{ color: 'var(--ps-bad)' }}>No payment method can take {cur} — turn one on or add an account.</span>}
              </div>
            </div>
          );
        })}
      </div>
      {form.checkout.collectPhone && <div className="ps-hint mt-4">Phone number is required at checkout.</div>}
    </div>
  );
}