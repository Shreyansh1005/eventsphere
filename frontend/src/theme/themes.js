/**
 * EventSphere colour themes.
 *
 * The whole site is designed in one gold-on-black palette, so a theme is a
 * colour filter on <html>:
 *   dark themes  → hue-rotate(hue)                      (black stays black, gold changes colour)
 *   light themes → invert(1) hue-rotate(180 + hue) + a saturation boost
 *                  (black becomes white, text becomes dark, accents keep their hue)
 * Photos, avatars and video get the exact reverse filter (theme.css) so they
 * keep their real colours.
 *
 * mode    – 'dark' | 'light'
 * hue     – degrees to rotate the gold palette
 * swatch  – [base, main, deep] preview colours for the picker / HUD
 */
const LIGHT_SATURATE = 1.4;

export const THEMES = [
  // Dark
  { id: 'gold',     name: 'Royal Gold', mode: 'dark',  hue: 0,   swatch: ['#b8721f', '#e0a53f', '#ffe9a8'] },
  { id: 'emerald',  name: 'Emerald',    mode: 'dark',  hue: 110, swatch: ['#109d61', '#33cf9c', '#a4fdeb'] },
  { id: 'lagoon',   name: 'Lagoon',     mode: 'dark',  hue: 145, swatch: ['#1495a3', '#41c4e3', '#b2f5ff'] },
  { id: 'sapphire', name: 'Sapphire',   mode: 'dark',  hue: 180, swatch: ['#3e84d7', '#74afff', '#d3e9ff'] },
  { id: 'amethyst', name: 'Amethyst',   mode: 'dark',  hue: 230, swatch: ['#9a67e5', '#da91ff', '#ffd9ff'] },
  { id: 'orchid',   name: 'Orchid',     mode: 'dark',  hue: 275, swatch: ['#dc59b0', '#ff85d6', '#ffd4f9'] },
  { id: 'rose',     name: 'Rosé',       mode: 'dark',  hue: 305, swatch: ['#e95a78', '#ff8999', '#ffd7d6'] },
  { id: 'ember',    name: 'Ember',      mode: 'dark',  hue: 335, swatch: ['#d96541', '#ff9660', '#ffe0b7'] },
  // Light
  { id: 'ivory',    name: 'Ivory',      mode: 'light', hue: 0,   swatch: ['#fbf7f0', '#b0570a', '#e07a10'] },
  { id: 'mint',     name: 'Mint',       mode: 'light', hue: 110, swatch: ['#f3faf6', '#008a42', '#00b860'] },
  { id: 'aqua',     name: 'Aqua',       mode: 'light', hue: 145, swatch: ['#f2f9fb', '#007dab', '#00acc0'] },
  { id: 'sky',      name: 'Sky',        mode: 'light', hue: 180, swatch: ['#f4f7fc', '#0d62f0', '#2b91ff'] },
  { id: 'lilac',    name: 'Lilac',      mode: 'light', hue: 230, swatch: ['#f8f4fb', '#9a35f5', '#b46bff'] },
  { id: 'blush',    name: 'Blush',      mode: 'light', hue: 305, swatch: ['#fcf3f4', '#f42c45', '#ff5a82'] },
];

export const DEFAULT_THEME = 'gold';
export const STORAGE_KEY = 'es-theme';

export const getTheme = (id) => THEMES.find((t) => t.id === id) || THEMES[0];

/** Page filter for a theme. Always the same function list so CSS can interpolate between themes. */
export function filterFor(t) {
  const light = t.mode === 'light';
  return `invert(${light ? 1 : 0}) hue-rotate(${light ? 180 + t.hue : t.hue}deg) saturate(${light ? LIGHT_SATURATE : 1})`;
}

/** Exact reverse of filterFor — keeps photos and video true to life. */
export function counterFor(t) {
  const light = t.mode === 'light';
  return `invert(${light ? 1 : 0}) hue-rotate(${light ? 180 - t.hue : -t.hue}deg) saturate(${light ? +(1 / LIGHT_SATURATE).toFixed(4) : 1})`;
}

const isIdentity = (t) => t.mode === 'dark' && t.hue === 0;

/** Applies a theme to <html> instantly (no animation). */
export function applyThemeToDocument(id) {
  const t = getTheme(id);
  const root = document.documentElement;
  root.dataset.esTheme = t.id;
  root.dataset.esMode = t.mode;
  root.style.setProperty('--es-filter', filterFor(t));
  root.style.setProperty('--es-counter', counterFor(t));
  root.style.setProperty('--es-accent', t.swatch[1]);
  if (isIdentity(t)) root.removeAttribute('data-es-shift');
  else root.setAttribute('data-es-shift', '');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.mode === 'light' ? '#ffffff' : '#050403');
  try { localStorage.setItem(STORAGE_KEY, t.id); } catch { /* private mode */ }
  return t;
}