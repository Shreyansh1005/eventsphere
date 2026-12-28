import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export const Toast = () => {
  const { toasts, dismiss } = useToast();
  if (!toasts.length) return null;
  return (
    <div className="ps-toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="ps-toast">
          {t.type === 'success' ? <CheckCircle2 className="w-[18px] h-[18px] flex-shrink-0" style={{ color: 'var(--ps-ok)' }} /> : t.type === 'error' ? <AlertCircle className="w-[18px] h-[18px] flex-shrink-0" style={{ color: 'var(--ps-bad)' }} /> : <Info className="w-[18px] h-[18px] flex-shrink-0" style={{ color: 'var(--ps-gold-hi)' }} />}
          <span className="flex-1 leading-snug">{t.message}</span>
          <button onClick={() => dismiss(t.id)} className="ps-muted hover:text-[var(--ps-ink)]" aria-label="Dismiss"><X className="w-3.5 h-3.5" /></button>
        </div>
      ))}
    </div>
  );
};
