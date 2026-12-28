/**
 * Animated theme "repaint".
 *
 * A crew of cursors rebuilds the page from top to bottom. For each visible
 * area a cursor flies in, clicks, drags a selection box, "rebuilds" it
 * (blueprint grid + code lines being typed), then a scan line sweeps down the
 * area and it flips to the new palette. A HUD at the top shows progress, and a
 * final full-width sweep repaints the background from top to bottom.
 *
 * How it works:
 *  - Visible areas get a temporary `view-transition-name`.
 *  - document.startViewTransition() freezes a snapshot of the old page.
 *    Each area's new snapshot is revealed top-to-bottom on its own schedule,
 *    synced to the cursor working on it.
 *  - The colour itself is a filter on <html> (see themes.js / theme.css). The page
 *    background snapshot (root) already includes that filter, but named area
 *    snapshots do not, so each area snapshot gets the old or the new theme's
 *    hue explicitly in the injected stylesheet.
 *  - The crew overlay is its own named layer, so it stays live and on top.
 *  - Press Esc to skip.
 *
 * Browsers without View Transitions get the crew show plus a smooth
 * whole-page colour fade. Reduced-motion users get an instant switch.
 */
import { applyThemeToDocument, getTheme, filterFor } from './themes';

const AREA_SELECTOR = [
  'header', 'nav', 'aside', 'footer', 'section', 'article', 'form', 'table', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'p', 'button', 'a', 'label', 'input', 'img',
  '[class*="card"]', '[class*="panel"]', '[class*="stat"]', '[class*="tile"]', '[class*="hero"]',
  '[class*="field"]', '[class*="btn"]', '[class*="badge"]', '[class*="chip"]',
].join(',');

const MAX_AREAS = 18;

const CREW = [
  { name: 'Aria · Design', color: '#ff5ca8' },
  { name: 'Kai · Frontend', color: '#38d6ff' },
  { name: 'Noor · UI', color: '#9dff6a' },
  { name: 'Sam · Motion', color: '#ffd24a' },
  { name: 'Leo · Layout', color: '#b28cff' },
  { name: 'Maya · Colour', color: '#ff8a3d' },
  { name: 'Zed · Grid', color: '#4dffd2' },
  { name: 'Ivy · QA', color: '#ff6b6b' },
];

// Timings in ms — raise these to make the show slower
const T = {
  intro: 900,     // HUD drops in, crew spreads out
  gap: 360,       // delay between one area starting and the next (top → bottom wave)
  travel: 950,    // cursor flight to the next area
  select: 700,    // drag the selection box
  build: 1000,    // blueprint grid + "code" being typed
  scan: 1200,     // scan line sweeps down, area recolours
  hold: 250,      // pause before moving on
  rootGap: 300,
  root: 1800,     // final full-page sweep, top → bottom
  exit: 900,
};

const EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';

let running = false;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const rand = (a, b) => a + Math.random() * (b - a);

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/* ------------------------------------------------------------------ areas */

function labelFor(el) {
  const aria = el.getAttribute('aria-label');
  if (aria) return aria.slice(0, 24);
  const tag = el.tagName.toLowerCase();
  const own = ['h1', 'h2', 'h3', 'p', 'button', 'a', 'label', 'li'].includes(tag) ? el : el.querySelector('h1, h2, h3, h4');
  const txt = own?.textContent?.trim().replace(/\s+/g, ' ');
  if (txt) return txt.length > 24 ? `${txt.slice(0, 22)}…` : txt;
  return { header: 'Header', nav: 'Navigation', aside: 'Sidebar', footer: 'Footer', form: 'Form', table: 'Table', img: 'Image', input: 'Input', ul: 'List', ol: 'List' }[tag]
    || (/card|tile/.test(el.className) ? 'Card' : /stat/.test(el.className) ? 'Stats' : /btn/.test(el.className) ? 'Button' : 'Section');
}

function pickAreas() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const minArea = vw * vh * 0.004;
  const target = vw * vh * 0.05; // prefer blocks around 5% of the screen
  const found = [];

  for (const el of document.querySelectorAll(AREA_SELECTOR)) {
    if (el.closest('[data-es-theme-ui]')) continue;
    const b = el.getBoundingClientRect();
    const x = Math.max(b.left, 0);
    const y = Math.max(b.top, 0);
    const w = Math.min(b.right, vw) - x;
    const h = Math.min(b.bottom, vh) - y;
    if (w < 60 || h < 24 || w * h < minArea) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'contents' || cs.display === 'inline' || Number(cs.opacity) === 0) continue;
    found.push({ el, size: w * h, rect: { x, y, w, h } });
  }

  // Closest to the target size first, no nested picks
  found.sort((a, b) => Math.abs(Math.log(a.size / target)) - Math.abs(Math.log(b.size / target)));
  const chosen = [];
  for (const c of found) {
    if (chosen.length >= MAX_AREAS) break;
    if (chosen.some((o) => o.el.contains(c.el) || c.el.contains(o.el))) continue;
    chosen.push(c);
  }
  // Top to bottom, then left to right
  chosen.sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
  chosen.forEach((c, i) => { c.name = `es-area-${i}`; c.label = labelFor(c.el); });
  return chosen;
}

/* --------------------------------------------------------------- schedule */

function buildPlan(areas, origin) {
  const crewSize = CREW.length; // the whole crew always shows up
  const cursors = CREW.slice(0, crewSize).map((who, k) => {
    // crew spreads out in a fan above the theme button
    const hx = origin.x + 30 + (k % 4) * 46;
    const hy = origin.y - 60 - Math.floor(k / 4) * 46 - (k % 4) * 18;
    return {
      who,
      free: T.intro,
      pos: { x: hx, y: hy },
      path: [
        { t: 0, x: origin.x, y: origin.y, o: 0 },
        { t: 200 + k * 90, x: origin.x, y: origin.y, o: 1 },
        { t: T.intro, x: hx, y: hy, o: 1 },
      ],
    };
  });

  areas.forEach((a, i) => {
    // the wave: area i may start no earlier than intro + i * gap; take the crew member free soonest
    const earliest = T.intro + i * T.gap;
    const c = cursors.reduce((best, cur) => (cur.free < best.free ? cur : best), cursors[0]);
    const depart = Math.max(earliest, c.free);
    const { x, y, w, h } = a.rect;

    a.cursor = c.who;
    a.arrive = depart + T.travel;
    a.buildStart = a.arrive + T.select;
    a.scanStart = a.buildStart + T.build;
    a.scanEnd = a.scanStart + T.scan;

    const pts = c.path;
    if (depart > pts[pts.length - 1].t) pts.push({ t: depart, x: c.pos.x, y: c.pos.y, o: 1 });
    pts.push({ t: a.arrive, x: x + 4, y: y + 4, o: 1 });                         // fly in, click
    pts.push({ t: a.buildStart, x: x + w - 8, y: y + h - 8, o: 1 });             // drag selection
    const jitters = 3;
    for (let j = 1; j <= jitters; j += 1) {                                        // "working" inside the box
      pts.push({ t: a.buildStart + (T.build * j) / (jitters + 1), x: x + rand(0.15, 0.85) * w, y: y + rand(0.2, 0.8) * h, o: 1 });
    }
    pts.push({ t: a.scanStart, x: x + w - 8, y: y + 2, o: 1 });                  // grab the scan line
    pts.push({ t: a.scanEnd, x: x + w - 8, y: y + h - 2, o: 1 });                // ride it down
    c.free = a.scanEnd + T.hold;
    c.pos = { x: x + w - 8, y: y + h - 2 };
  });

  const lastScan = areas.reduce((m, a) => Math.max(m, a.scanEnd), T.intro + 600);
  const rootStart = lastScan + T.rootGap;
  const rootEnd = rootStart + T.root;

  // everyone rides the final sweep line down, then heads home
  cursors.forEach((c, k) => {
    const x = (window.innerWidth / (cursors.length + 1)) * (k + 1);
    const pts = c.path;
    pts.push({ t: Math.max(pts[pts.length - 1].t, rootStart - 500), x: c.pos.x, y: c.pos.y, o: 1 });
    pts.push({ t: rootStart, x, y: 6, o: 1 });
    pts.push({ t: rootEnd, x, y: window.innerHeight - 30, o: 1 });
    pts.push({ t: rootEnd + T.exit, x: origin.x, y: origin.y, o: 0 });
    c.end = rootEnd + T.exit;
  });

  const total = Math.max(...cursors.map((c) => c.end)) + 100;
  return { cursors, rootStart, total };
}

/* ---------------------------------------------------------------- overlay */

const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.2 2.2 20.6 9.6l-7.4 2.3-2.4 7.6z"/></svg>';

function buildOverlay(areas, plan, from, to) {
  const root = document.createElement('div');
  root.className = 'es-fx';
  root.setAttribute('aria-hidden', 'true');
  root.setAttribute('data-es-theme-ui', '');
  root.style.viewTransitionName = 'es-theme-fx';

  // HUD
  const hud = document.createElement('div');
  hud.className = 'es-fx-hud';
  hud.innerHTML = `
    <div class="es-fx-hud-row">
      <span class="es-fx-hud-dot"></span>
      <b>Repainting EventSphere</b>
      <span class="es-fx-hud-from" style="--c:${from.swatch[1]}">${from.name}</span>
      <span class="es-fx-hud-arrow">→</span>
      <span class="es-fx-hud-to" style="--c:${to.swatch[1]}">${to.name}</span>
      <span class="es-fx-hud-pct">0%</span>
    </div>
    <div class="es-fx-hud-crew">${plan.cursors.map((c) => `<i style="--c:${c.who.color}" title="${c.who.name}">${c.who.name[0]}</i>`).join('')}</div>
    <div class="es-fx-hud-bar"><span style="--c:${to.swatch[1]}"></span></div>
    <div class="es-fx-hud-status">Crew is arriving…</div>
    <div class="es-fx-hud-skip">Esc to skip</div>`;
  root.appendChild(hud);

  const boxes = areas.map((a) => {
    const box = document.createElement('div');
    box.className = 'es-fx-box';
    box.style.cssText = `left:${a.rect.x}px;top:${a.rect.y}px;width:${a.rect.w}px;height:${a.rect.h}px;--c:${a.cursor.color}`;
    const lines = Math.max(2, Math.min(5, Math.floor(a.rect.h / 26)));
    const code = Array.from({ length: lines }, (_, i) =>
      `<i style="width:${Math.round(rand(35, 85))}%;margin-left:${(i % 3) * 8}%"></i>`).join('');
    box.innerHTML = `
      <div class="es-fx-grid"></div>
      <div class="es-fx-code">${code}</div>
      <div class="es-fx-scan"><b></b><b></b><b></b><b></b></div>
      <span class="es-fx-tag">${escapeHtml(a.cursor.name.split(' · ')[0])} · selecting ${escapeHtml(a.label)}</span>
      <span class="es-fx-ripple"></span>`;
    root.appendChild(box);
    return { a, box };
  });

  const sweep = document.createElement('div');
  sweep.className = 'es-fx-sweep';
  sweep.style.setProperty('--c', to.swatch[1]);
  root.appendChild(sweep);

  const cursors = plan.cursors.map((c) => {
    const el = document.createElement('div');
    el.className = 'es-fx-cursor';
    el.style.setProperty('--c', c.who.color);
    el.innerHTML = `${ARROW}<span>${c.who.name}</span>`;
    root.appendChild(el);
    return { c, el };
  });

  return { root, hud, boxes, sweep, cursors, timers: [] };
}

function playOverlay(fx, plan, areas) {
  const at = (ms, fn) => fx.timers.push(setTimeout(fn, ms));
  const pctEl = fx.hud.querySelector('.es-fx-hud-pct');
  const statusEl = fx.hud.querySelector('.es-fx-hud-status');
  const total = plan.total;

  // HUD in / progress / out
  fx.hud.animate([{ transform: 'translate(-50%, -140%)', opacity: 0 }, { transform: 'translate(-50%, 0)', opacity: 1 }],
    { duration: 700, easing: EASE, fill: 'both' });
  fx.hud.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%, -60%)' }],
    { delay: total - 600, duration: 500, easing: 'ease-in', fill: 'forwards' });
  fx.hud.querySelector('.es-fx-hud-bar span').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
    { duration: total - 700, easing: 'linear', fill: 'both' });
  const t0 = performance.now();
  const tick = setInterval(() => {
    pctEl.textContent = `${Math.min(100, Math.round(((performance.now() - t0) / (total - 700)) * 100))}%`;
  }, 80);
  fx.timers.push(tick);

  // Cursors
  for (const { c, el } of fx.cursors) {
    el.animate(c.path.map((p) => ({
      transform: `translate(${p.x}px, ${p.y}px)`, opacity: p.o, offset: Math.min(1, p.t / c.end), easing: EASE,
    })), { duration: c.end, fill: 'both' });
  }

  // Areas
  let done = 0;
  for (const { a, box } of fx.boxes) {
    const grid = box.querySelector('.es-fx-grid');
    const code = box.querySelectorAll('.es-fx-code i');
    const scan = box.querySelector('.es-fx-scan');
    const tag = box.querySelector('.es-fx-tag');
    const ripple = box.querySelector('.es-fx-ripple');
    const who = a.cursor.name.split(' · ')[0];

    ripple.animate([{ transform: 'scale(0)', opacity: 0.9 }, { transform: 'scale(1)', opacity: 0 }],
      { delay: a.arrive - 40, duration: 650, easing: 'ease-out', fill: 'both' });
    box.animate([{ transform: 'scale(0, 0)' }, { transform: 'scale(1, 1)' }],
      { delay: a.arrive, duration: T.select, easing: EASE, fill: 'both' });
    box.animate([{ opacity: 1 }, { opacity: 0 }],
      { delay: a.scanEnd + 200, duration: 600, easing: 'ease-out', fill: 'forwards' });
    grid.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0.6, offset: 0.7 }, { opacity: 0 }],
      { delay: a.arrive, duration: T.select + T.build + T.scan, fill: 'both' });
    code.forEach((line, i) => {
      line.animate([{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 1 }],
        { delay: a.buildStart + i * (T.build / (code.length + 1)), duration: T.build / (code.length + 1) + 120, easing: 'steps(8, end)', fill: 'both' });
      line.animate([{ opacity: 1 }, { opacity: 0 }],
        { delay: a.scanStart + (T.scan * i) / code.length, duration: 300, fill: 'forwards' });
    });
    scan.animate([
      { transform: 'translateY(0)', opacity: 0 },
      { opacity: 1, offset: 0.05 },
      { transform: `translateY(${a.rect.h}px)`, opacity: 1 },
    ], { delay: a.scanStart, duration: T.scan, easing: EASE, fill: 'both' });

    at(a.buildStart, () => { tag.textContent = `${who} · rebuilding ${a.label}`; statusEl.textContent = `${who} is rebuilding ${a.label}`; });
    at(a.scanStart, () => { tag.textContent = `${who} · repainting ${a.label}`; });
    at(a.scanEnd, () => { tag.textContent = `${who} · done ✓`; done += 1; statusEl.textContent = `${done} of ${areas.length} areas repainted`; });
  }

  // Final full-page sweep
  fx.sweep.animate([
    { transform: 'translateY(-10px)', opacity: 0 },
    { opacity: 1, offset: 0.06 },
    { opacity: 1, offset: 0.94 },
    { transform: `translateY(${window.innerHeight + 10}px)`, opacity: 0 },
  ], { delay: plan.rootStart, duration: T.root, easing: EASE, fill: 'both' });
  at(plan.rootStart, () => { statusEl.textContent = 'Final pass · background & 3D scene'; });
  at(plan.rootStart + T.root, () => { statusEl.textContent = 'All done ✨'; });
}

/* --------------------------------------------------- view transition CSS */

function transitionCss(areas, plan, from, to) {
  const lines = [
    `:root.es-repainting::view-transition-old(*){animation:none;filter:${filterFor(from)}}`,
    `:root.es-repainting::view-transition-new(*){animation:none;filter:${filterFor(to)}}`,
    // the page background's snapshot already includes <html>'s own filter, so it gets no extra one
    `:root.es-repainting::view-transition-new(root){filter:none;animation:es-reveal-down ${T.root}ms ${EASE} ${plan.rootStart}ms both}`,
    `:root.es-repainting::view-transition-old(root){filter:none;animation:es-hide-down ${T.root}ms ${EASE} ${plan.rootStart}ms both}`,
    `:root.es-repainting::view-transition-new(es-theme-fx){filter:none;animation:es-hold ${plan.total}ms linear both}`,
  ];
  // Switching between dark and light: each repainted area brings its new page
  // background with it, so dark text never sits on the old black page (or vice versa).
  // #000 is the site's base colour before the filter, so it becomes white in light themes.
  const bg = from.mode !== to.mode ? 'background:#000;' : '';
  for (const a of areas) {
    lines.push(`:root.es-repainting::view-transition-new(${a.name}){${bg}animation:es-reveal-down ${T.scan}ms ${EASE} ${a.scanStart}ms both}`);
  }
  return lines.join('\n');
}

/* ------------------------------------------------------------------- main */

/**
 * Animate the page from its current theme to `toId`.
 * @param {string} toId theme id
 * @param {{ origin?: Element }} opts origin = element the crew starts from (the theme button)
 */
export async function repaintTo(toId, { origin } = {}) {
  const root = document.documentElement;
  const from = getTheme(root.dataset.esTheme);
  const to = getTheme(toId);
  if (running || from.id === to.id) return false;

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduce || document.visibilityState !== 'visible') {
    applyThemeToDocument(to.id);
    return true;
  }

  running = true;
  const ob = origin?.getBoundingClientRect();
  const o = ob ? { x: ob.left + ob.width / 2, y: ob.top + ob.height / 2 } : { x: 40, y: window.innerHeight - 40 };

  const areas = pickAreas();
  const plan = buildPlan(areas, o);
  const fx = buildOverlay(areas, plan, from, to);
  const style = document.createElement('style');
  style.id = 'es-repaint-css';
  let vt = null;
  const onKey = (e) => { if (e.key === 'Escape') vt?.skipTransition(); };

  const cleanup = () => {
    fx.timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
    window.removeEventListener('keydown', onKey);
    areas.forEach((a) => { a.el.style.viewTransitionName = ''; });
    style.remove();
    fx.root.remove();
    root.classList.remove('es-repainting', 'es-theme-fading');
    running = false;
  };

  try {
    if (typeof document.startViewTransition === 'function') {
      style.textContent = transitionCss(areas, plan, from, to);
      document.head.appendChild(style);
      areas.forEach((a) => { a.el.style.viewTransitionName = a.name; });
      root.classList.add('es-repainting');
      window.addEventListener('keydown', onKey);

      vt = document.startViewTransition(() => {
        applyThemeToDocument(to.id);
        document.body.appendChild(fx.root);
      });
      await vt.ready;
      playOverlay(fx, plan, areas);
      await vt.finished;
    } else {
      // Fallback: crew animation, then one smooth whole-page fade
      fx.root.style.viewTransitionName = '';
      document.body.appendChild(fx.root);
      await nextFrame();
      playOverlay(fx, plan, areas);
      await wait(plan.rootStart);
      root.classList.add('es-theme-fading');
      applyThemeToDocument(to.id);
      await wait(plan.total - plan.rootStart);
    }
  } catch (err) {
    console.warn('[theme] animated repaint failed, switching instantly', err);
    applyThemeToDocument(to.id);
  } finally {
    cleanup();
  }
  return true;
}

export const isRepainting = () => running;