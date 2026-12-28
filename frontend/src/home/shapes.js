/**
 * Point-cloud "chapters" for the homepage story. Every shape returns the same number of points
 * so the GPU can morph between them with a single mix() per chapter — no per-frame CPU work.
 */
const TAU = Math.PI * 2;

/** Ch.0 — the spark: a fibonacci sphere with a thin equatorial ring */
export function sphere(n, out) {
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const ring = i % 9 === 0;
    if (ring) {
      const a = Math.random() * TAU;
      const r = 3.2 + (Math.random() - 0.5) * 0.18;
      out.set([Math.cos(a) * r, (Math.random() - 0.5) * 0.05, Math.sin(a) * r], i * 3);
    } else {
      const y = 1 - (i / (n - 1)) * 2;
      const rad = Math.sqrt(1 - y * y);
      const t = g * i;
      const r = 2.15 + (Math.random() - 0.5) * 0.04;
      out.set([Math.cos(t) * rad * r, y * r, Math.sin(t) * rad * r], i * 3);
    }
  }
}

/** Ch.1 — discover: a spiral galaxy of events with bright cluster "cities" */
export function galaxy(n, out) {
  const arms = 4;
  for (let i = 0; i < n; i++) {
    const cluster = i % 7 === 0;
    const arm = i % arms;
    const d = Math.pow(Math.random(), 0.6) * 4.4;
    const a = (arm / arms) * TAU + d * 0.85 + (Math.random() - 0.5) * (cluster ? 0.12 : 0.55);
    const spread = cluster ? 0.08 : 0.35 * (1 - d / 6);
    out.set([
      Math.cos(a) * d + (Math.random() - 0.5) * spread,
      (Math.random() - 0.5) * (0.35 - d * 0.04),
      Math.sin(a) * d + (Math.random() - 0.5) * spread,
    ], i * 3);
  }
}

/** Ch.2 — host: an amphitheatre of seats facing a stage */
export function arena(n, out) {
  const rows = 26;
  const stage = Math.floor(n * 0.08);
  for (let i = 0; i < n; i++) {
    if (i < stage) {
      // glowing stage platform
      out.set([(Math.random() - 0.5) * 2.6, -1.25 + Math.random() * 0.06, 1.6 + (Math.random() - 0.5) * 1.1], i * 3);
      continue;
    }
    const row = Math.floor(Math.random() * rows);
    const r = 1.6 + row * 0.105;
    const a = Math.PI * 1.08 + (Math.random() * Math.PI * 0.84);
    out.set([Math.cos(a) * r, -1.2 + row * 0.085, Math.sin(a) * r + 1.6], i * 3);
  }
}

/** Ch.3 — arrive: a ticket with a notched stub and a QR block */
export function ticket(n, out) {
  const W = 4.6;
  const H = 2.3;
  for (let i = 0; i < n; i++) {
    const k = Math.random();
    let x;
    let y;
    if (k < 0.42) {
      // outline
      const p = Math.random() * (2 * W + 2 * H);
      if (p < W) { x = -W / 2 + p; y = H / 2; }
      else if (p < W + H) { x = W / 2; y = H / 2 - (p - W); }
      else if (p < 2 * W + H) { x = W / 2 - (p - W - H); y = -H / 2; }
      else { x = -W / 2; y = -H / 2 + (p - 2 * W - H); }
      // notches at the perforation
      if (Math.abs(x - 1.0) < 0.25 && Math.abs(Math.abs(y) - H / 2) < 0.01) y -= Math.sign(y) * (0.25 - Math.abs(x - 1.0));
    } else if (k < 0.55) {
      // perforation line
      x = 1.0;
      y = -H / 2 + 0.25 + Math.floor(Math.random() * 14) * ((H - 0.5) / 13);
    } else if (k < 0.82) {
      // QR modules on the stub
      const c = Math.floor(Math.random() * 9);
      const r = Math.floor(Math.random() * 9);
      if ((c * 7 + r * 13) % 3 === 0 && !(c < 3 && r < 3)) { i--; continue; }
      x = 1.3 + c * 0.11 + (Math.random() - 0.5) * 0.05;
      y = -0.5 + r * 0.11 + (Math.random() - 0.5) * 0.05;
    } else {
      // title lines on the body
      const line = Math.floor(Math.random() * 4);
      const len = [3.2, 2.4, 1.6, 2.0][line];
      x = -1.95 + Math.random() * len * 0.85;
      y = 0.7 - line * 0.42;
    }
    out.set([x, y, (Math.random() - 0.5) * 0.12], i * 3);
  }
}

/** Ch.4 — grow: rising analytics columns on a floor grid */
export function bars(n, out) {
  const cols = 11;
  const heights = [0.6, 0.9, 0.8, 1.3, 1.1, 1.7, 1.5, 2.2, 2.0, 2.7, 3.2];
  const floor = Math.floor(n * 0.18);
  for (let i = 0; i < n; i++) {
    if (i < floor) {
      out.set([(Math.random() - 0.5) * 7, -1.5, (Math.random() - 0.5) * 2.4], i * 3);
      continue;
    }
    const c = i % cols;
    const h = heights[c] * Math.random();
    out.set([-2.7 + c * 0.54 + (Math.random() - 0.5) * 0.3, -1.5 + h, (Math.random() - 0.5) * 0.3], i * 3);
  }
}

export const SHAPES = [sphere, galaxy, arena, ticket, bars];
