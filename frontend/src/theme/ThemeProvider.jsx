import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Palette, Check } from 'lucide-react';
import { THEMES, DEFAULT_THEME, STORAGE_KEY, applyThemeToDocument, getTheme } from './themes';
import { repaintTo } from './repaint';

const ThemeCtx = createContext(null);

const swatchBg = (t) => (t.mode === 'light'
  ? `linear-gradient(135deg, ${t.swatch[0]} 0 48%, ${t.swatch[2]} 48% 70%, ${t.swatch[1]} 70%)`
  : `conic-gradient(from 210deg, ${t.swatch[0]}, ${t.swatch[1]}, ${t.swatch[2]}, ${t.swatch[1]}, ${t.swatch[0]})`);

function initialTheme() {
  // index.html already applied the saved theme before first paint; read it back.
  const fromDom = document.documentElement.dataset.esTheme;
  if (fromDom) return getTheme(fromDom).id;
  try { return getTheme(localStorage.getItem(STORAGE_KEY) || DEFAULT_THEME).id; } catch { return DEFAULT_THEME; }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);
  const [busy, setBusy] = useState(false);

  useEffect(() => { applyThemeToDocument(theme); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Switch theme with the animated repaint. `origin` = element the wipe starts from. */
  const changeTheme = useCallback(async (id, origin) => {
    if (busy || id === theme) return;
    setBusy(true);
    setTheme(id);
    try {
      await repaintTo(id, { origin });
    } finally {
      setBusy(false);
    }
  }, [busy, theme]);

  return (
    <ThemeCtx.Provider value={{ theme, themes: THEMES, busy, changeTheme }}>
      {children}
    </ThemeCtx.Provider>
  );
}

export const useTheme = () => useContext(ThemeCtx);

/** Floating palette button + swatch panel (bottom-left on every page). */
export function ThemeSwitcher() {
  const { theme, themes, busy, changeTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const pick = async (id) => {
    setOpen(false);
    // let the panel close before the page snapshot is taken
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    changeTheme(id, btnRef.current);
  };

  return (
    <div className="es-theme-ui" ref={wrapRef} data-es-theme-ui="">
      {open && (
        <div className="es-theme-panel" role="dialog" aria-label="Colour theme">
          <h4>Colour theme</h4>
          <p>Pick a palette — dark or light — and the crew will repaint the site.</p>
          {[['dark', 'Dark'], ['light', 'Light']].map(([mode, label]) => (
            <React.Fragment key={mode}>
              <div className="es-theme-group">{label}</div>
              <div className="es-theme-grid">
                {themes.filter((t) => t.mode === mode).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`es-theme-opt ${t.id === theme ? 'is-active' : ''}`}
                    onClick={() => pick(t.id)}
                    aria-pressed={t.id === theme}
                  >
                    <span className="es-swatch" style={{ background: swatchBg(t) }}>
                      {t.id === theme && <Check strokeWidth={3} color={t.mode === 'light' ? '#ffffff' : '#0b0b0b'} />}
                    </span>
                    {t.name}
                  </button>
                ))}
              </div>
            </React.Fragment>
          ))}
        </div>
      )}
      <button
        ref={btnRef}
        type="button"
        className={`es-theme-btn ${busy ? 'is-busy' : ''}`}
        onClick={() => setOpen((o) => !o)}
        disabled={busy}
        aria-label="Change colour theme"
        aria-expanded={open}
      >
        <Palette size={20} strokeWidth={2.2} />
      </button>
    </div>
  );
}