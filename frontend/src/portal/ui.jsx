import React, { useEffect, useState, useCallback } from 'react';
import { X, ArrowUpRight, ArrowDownRight, Minus, Inbox, AlertTriangle } from 'lucide-react';

/* ── Layout primitives ─────────────────────────────────── */

export function PageHeader({ eyebrow, title, subtitle, actions, children }) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-6 ps-fade-in">
      <div className="min-w-0">
        {eyebrow && <div className="ps-eyebrow mb-2">{eyebrow}</div>}
        <h1 className="ps-title ps-h1">{title}</h1>
        {subtitle && <p className="ps-soft text-[14px] mt-2 max-w-2xl leading-relaxed">{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, subtitle, actions, children, className = '', pad = true, glow = false }) {
  return (
    <section className={`ps-panel ${pad ? 'ps-panel-pad' : ''} ${glow ? 'ps-panel-glow' : ''} ${className}`}>
      {(title || actions) && (
        <div className={`ps-panel-head ${pad ? '' : 'px-5 pt-5'}`}>
          <div className="min-w-0">
            {title && <h2 className="ps-h2">{title}</h2>}
            {subtitle && <p className="ps-muted text-[12px] mt-0.5">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Delta({ value, suffix = '%' }) {
  if (value === undefined || value === null || Number.isNaN(value)) return null;
  const cls = value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus;
  return (
    <span className={`ps-delta ${cls}`}>
      <Icon className="w-3 h-3" />
      {Math.abs(value)}
      {suffix}
    </span>
  );
}

export function StatCard({ icon: Icon, label, value, delta, hint, spark, loading }) {
  return (
    <div className="ps-panel ps-kpi">
      <div className="flex items-start justify-between gap-2">
        <div className="ps-kpi-icon">{Icon && <Icon />}</div>
        <Delta value={delta} />
      </div>
      {loading ? <div className="ps-skel h-8 w-28 mt-4" /> : <div className="ps-kpi-value">{value}</div>}
      <div className="ps-kpi-label">{label}</div>
      {hint && <div className="text-[11px] ps-muted mt-1">{hint}</div>}
      {spark && <div className="mt-3 -mx-1 h-10">{spark}</div>}
    </div>
  );
}

export function Badge({ tone = 'mute', children }) {
  return <span className={`ps-badge ${tone}`}>{children}</span>;
}

const STATUS_TONES = {
  published: 'ok', confirmed: 'ok', paid: 'ok', approved: 'ok', active: 'ok', completed: 'info', live: 'ok',
  draft: 'mute', pending: 'warn', requested: 'warn', cancelled: 'bad', rejected: 'bad', failed: 'bad', suspended: 'bad',
  refunded: 'info', verifying: 'warn', submitted: 'warn', admin: 'gold', organizer: 'info', attendee: 'mute',
};
export function StatusBadge({ status }) {
  return <Badge tone={STATUS_TONES[status] || 'mute'}>{String(status || '—').replace('_', ' ')}</Badge>;
}

export function Progress({ value = 0, className = '' }) {
  return (
    <div className={`ps-progress ${className}`}>
      <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, children, action }) {
  return (
    <div className="ps-empty">
      <div className="ps-empty-icon">
        <Icon className="w-6 h-6" />
      </div>
      <div className="text-[15px] font-bold" style={{ color: 'var(--ps-ink)' }}>{title}</div>
      {children && <p className="text-[13px] mt-1.5 max-w-md mx-auto leading-relaxed">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <EmptyState icon={AlertTriangle} title="Couldn't load this view" action={onRetry && <button className="ps-btn" onClick={onRetry}>Try again</button>}>
      {error?.message || String(error)}
    </EmptyState>
  );
}

export function Skeleton({ className = 'h-24' }) {
  return <div className={`ps-skel ${className}`} />;
}

export function LoadingGrid({ cards = 4 }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: cards }).map((_, i) => (
          <Skeleton key={i} className="h-[132px]" />
        ))}
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}

/* ── Controls ──────────────────────────────────────────── */

export function Segmented({ options, value, onChange }) {
  return (
    <div className="ps-seg" role="tablist">
      {options.map((o) => {
        const v = typeof o === 'object' ? o.value : o;
        const l = typeof o === 'object' ? o.label : o;
        return (
          <button key={v} type="button" className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
            {l}
          </button>
        );
      })}
    </div>
  );
}

export function RangePicker({ value, onChange }) {
  return <Segmented value={value} onChange={onChange} options={[{ value: 7, label: '7D' }, { value: 30, label: '30D' }, { value: 90, label: '90D' }]} />;
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="ps-tabs mb-5">
      {tabs.map((t) => (
        <button key={t.id} className={`ps-tab ${value === t.id ? 'on' : ''}`} onClick={() => onChange(t.id)}>
          {t.icon && <t.icon />}
          {t.label}
          {t.count !== undefined && <span className="ps-badge mute" style={{ height: 18 }}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`ps-field ${className}`}>
      {label && <span className="ps-label">{label}</span>}
      {children}
      {hint && <span className="ps-hint">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, hint }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div>
        <div className="text-[13.5px] font-semibold" style={{ color: 'var(--ps-ink)' }}>{label}</div>
        {hint && <div className="ps-hint mt-0.5">{hint}</div>}
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`ps-toggle ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)} />
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, width = 560, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="ps-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="ps-modal" style={{ maxWidth: width }} role="dialog" aria-modal="true">
        <div className="flex items-start justify-between gap-4 p-5 pb-3">
          <div>
            <h3 className="ps-title text-[1.4rem]">{title}</h3>
            {subtitle && <p className="ps-muted text-[13px] mt-1">{subtitle}</p>}
          </div>
          <button className="ps-icon-btn" onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 pb-5">{children}</div>
        {footer && <div className="px-5 py-4 border-t flex justify-end gap-2" style={{ borderColor: 'var(--ps-line)' }}>{footer}</div>}
      </div>
    </div>
  );
}

export function Confirm({ open, title, message, confirmLabel = 'Confirm', danger, onConfirm, onClose, busy, children }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      width={460}
      footer={
        <>
          <button className="ps-btn ps-btn-ghost" onClick={onClose}>Cancel</button>
          <button className={`ps-btn ${danger ? 'ps-btn-danger' : 'ps-btn-gold'}`} disabled={busy} onClick={onConfirm}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="ps-soft text-[14px] leading-relaxed">{message}</p>
      {children}
    </Modal>
  );
}

export function Avatar({ src, name, size = 34 }) {
  const [err, setErr] = useState(false);
  if (!src || err) {
    const initials = (name || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
    return (
      <span className="ps-avatar grid place-items-center text-[11px] font-bold" style={{ width: size, height: size, color: 'var(--ps-gold-hi)' }}>
        {initials}
      </span>
    );
  }
  return <img src={src} alt="" className="ps-avatar" style={{ width: size, height: size }} onError={() => setErr(true)} />;
}

/* ── Data hook ─────────────────────────────────────────── */

/** useAsync(fn, deps) → { data, error, loading, reload, setData } */
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  const reload = useCallback(
    (silent = false) => {
      if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
      return run()
        .then((data) => setState({ data, error: null, loading: false }))
        .catch((error) => setState((s) => ({ ...s, error, loading: false })));
    },
    [run]
  );
  useEffect(() => {
    reload();
  }, [reload]);
  const setData = (updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }));
  return { ...state, reload, setData };
}

export function KpiGrid({ children }) {
  return <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4 ps-stagger">{children}</div>;
}

export function LinkArrow({ children }) {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-bold" style={{ color: 'var(--ps-gold-hi)' }}>
      {children} <ArrowUpRight className="w-3.5 h-3.5" />
    </span>
  );
}