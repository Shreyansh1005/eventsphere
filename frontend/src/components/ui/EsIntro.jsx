import { useEffect, useMemo, useState } from 'react';
import letters from '../../assets/es-letters.png';
import './EsIntro.css';

/*
  EventSphere opening animation (about 5 seconds, once per browser session).
  Gold sparks fly in → the two rings draw → the "ES" seal appears with a light sweep →
  the name spells out → progress fills → "Powered by Catalyst Info Media" → fades into the site.
  Click / Esc skips it. People who prefer reduced motion get a short fade instead.
*/
const TOTAL = 5200;
const STEPS = [
  [0, 'Setting the stage'],
  [1500, 'Lighting up events'],
  [3000, 'Opening the doors'],
  [4300, 'Welcome'],
];
const NAME = 'EventSphere';

export function shouldPlayIntro() {
  try { return !sessionStorage.getItem('es_intro_seen'); } catch { return true; }
}

export default function EsIntro({ onDone }) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const total = reduced ? 1400 : TOTAL;
  const [leaving, setLeaving] = useState(false);
  const [pct, setPct] = useState(0);
  const [step, setStep] = useState(STEPS[0][1]);

  // random spark start points (stable for this mount)
  const sparks = useMemo(() => Array.from({ length: 34 }, (_, i) => {
    const a = (i / 34) * Math.PI * 2 + Math.random() * 0.4;
    const d = 38 + Math.random() * 30; // vmin
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, s: 2 + Math.random() * 4, delay: Math.random() * 0.9, dur: 1.1 + Math.random() * 0.7 };
  }), []);

  useEffect(() => {
    try { sessionStorage.setItem('es_intro_seen', '1'); } catch { /* private mode */ }
    let raf; const t0 = performance.now();
    const tick = (now) => {
      const e = now - t0;
      const p = Math.min(1, Math.max(0, (e - 300) / (total - 900)));
      setPct(Math.round((1 - Math.pow(1 - p, 2.2)) * 100));
      const cur = [...STEPS].reverse().find(([at]) => e >= at * (total / TOTAL));
      if (cur) setStep(cur[1]);
      if (e < total) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const out = setTimeout(() => setLeaving(true), total - 550);
    const done = setTimeout(() => onDone?.(), total);
    const skip = (ev) => { if (!ev.key || ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') { setLeaving(true); setTimeout(() => onDone?.(), 450); } };
    window.addEventListener('keydown', skip);
    return () => { cancelAnimationFrame(raf); clearTimeout(out); clearTimeout(done); window.removeEventListener('keydown', skip); };
  }, [onDone, total]);

  return (
    <div className={`esi ${leaving ? 'esi--out' : ''} ${reduced ? 'esi--reduced' : ''}`} role="status" aria-label="Loading EventSphere"
      onClick={() => { setLeaving(true); setTimeout(() => onDone?.(), 450); }}>
      <div className="esi-glow" />
      <div className="esi-grid" />
      <div className="esi-sparks" aria-hidden="true">
        {sparks.map((p, i) => (
          <i key={i} style={{ '--x': `${p.x}vmin`, '--y': `${p.y}vmin`, '--s': `${p.s}px`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }} />
        ))}
      </div>

      <div className="esi-center">
        <div className="esi-seal">
          <span className="esi-wave" /><span className="esi-wave esi-wave--2" />
          <svg viewBox="0 0 100 100" className="esi-rings" aria-hidden="true">
            <defs>
              <linearGradient id="esiG" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ffe9a8" /><stop offset=".5" stopColor="#e0a53f" /><stop offset="1" stopColor="#a4741f" />
              </linearGradient>
            </defs>
            <circle className="esi-ring esi-ring--outer" cx="50" cy="50" r="46" pathLength="100" />
            <circle className="esi-ring esi-ring--inner" cx="50" cy="50" r="37" pathLength="100" />
            <circle className="esi-orbiter" cx="50" cy="4" r="1.6" />
          </svg>
          <img src={letters} alt="" className="esi-letters" />
          <span className="esi-shine" />
        </div>

        <h1 className="esi-name" aria-label={NAME}>
          {NAME.split('').map((c, i) => (
            <span key={i} className={i >= 5 ? 'gold' : ''} style={{ animationDelay: `${2.45 + i * 0.055}s` }}>{c}</span>
          ))}
        </h1>
        <p className="esi-tag">Every event, onstage</p>

        <div className="esi-progress"><span style={{ width: `${pct}%` }} /></div>
        <div className="esi-status"><span>{step}</span><b>{pct}%</b></div>
      </div>

      <p className="esi-powered">Powered by <b>Catalyst Info Media</b></p>
      <p className="esi-skip">Click to skip</p>
    </div>
  );
}