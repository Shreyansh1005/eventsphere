import React from 'react';

export function EyebrowBadge({ children, className = '' }) {
  return (
    <span
      className={`
        inline-flex items-center gap-2
        rounded-full
        border border-[var(--stage-glass-border)]
        bg-[var(--bg-card)]/80
        px-3 py-1.5
        text-[10px] font-medium tracking-wider text-[var(--text-secondary)] uppercase
        shadow-sm
        backdrop-blur-md
        ${className}
      `}
    >
      {children}
    </span>
  );
}
