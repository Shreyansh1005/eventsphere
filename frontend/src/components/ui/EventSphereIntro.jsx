import React, { useEffect, useState } from "react";
import "./EventSphereIntro.css";

// Logo is inside: src/assets/logo.png
import eventSphereLogo from "../../assets/es-mark.png";

export function EventSphereIntro({ onComplete }) {
  const [phase, setPhase] = useState("boot");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase("network"), 350),
      setTimeout(() => setPhase("logo"), 950),
      setTimeout(() => setPhase("event"), 1750),
      setTimeout(() => setPhase("active"), 2850),
      setTimeout(() => setPhase("exit"), 4300),
      setTimeout(() => {
        onComplete?.();
      }, 4900),
    ];

    return () => timers.forEach(clearTimeout);
  }, [onComplete]);

  useEffect(() => {
    let frame;
    const start = performance.now();
    const duration = 4650;

    const animate = (now) => {
      const elapsed = now - start;
      const value = Math.min(elapsed / duration, 1);

      setProgress(Math.round(value * 100));

      if (value < 1) {
        frame = requestAnimationFrame(animate);
      }
    };

    frame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div
      className={`es-intro es-intro--${phase}`}
      role="status"
      aria-label="Loading EventSphere"
    >
      {/* =========================================================
          ATMOSPHERE
      ========================================================== */}

      <div className="es-intro-noise" />

      <div className="es-intro-glow es-intro-glow--1" />
      <div className="es-intro-glow es-intro-glow--2" />
      <div className="es-intro-glow es-intro-glow--3" />

      {/* =========================================================
          STAR / EVENT PARTICLES
      ========================================================== */}

      <div className="es-intro-particles">
        {Array.from({ length: 42 }).map((_, index) => (
          <span
            key={index}
            className={`es-intro-particle es-intro-particle--${(index % 6) + 1}`}
            style={{
              "--i": index,
              "--delay": `${(index % 9) * 0.18}s`,
            }}
          />
        ))}
      </div>

      {/* =========================================================
          TOP BRANDING
      ========================================================== */}

      <div className="es-intro-topbar">
        <div className="es-intro-brand-mark">
          <span className="es-intro-brand-dot" />
          <span>EVENT MANAGEMENT PLATFORM</span>
        </div>

        <div className="es-intro-top-status">
          <span className="es-intro-status-dot" />
          <span>INITIALIZING EXPERIENCE</span>
        </div>
      </div>

      {/* =========================================================
          CENTRAL EVENT NETWORK
      ========================================================== */}

      <div className="es-intro-network">

        {/* Large orbital rings */}
        <div className="es-orbit es-orbit--1" />
        <div className="es-orbit es-orbit--2" />
        <div className="es-orbit es-orbit--3" />

        {/* Event management grid */}
        <div className="es-event-grid" />

        {/* Horizontal stage line */}
        <div className="es-stage-line es-stage-line--1" />
        <div className="es-stage-line es-stage-line--2" />

        {/* Vertical stage line */}
        <div className="es-stage-line es-stage-line--3" />

        {/* Scanning beam */}
        <div className="es-scan-beam" />

        {/* =====================================================
            CONNECTED EVENT NODES
        ====================================================== */}

        <div className="es-event-node es-event-node--1">
          <span className="es-node-core" />
          <span className="es-node-ring" />
          <span className="es-node-label">PLAN</span>
        </div>

        <div className="es-event-node es-event-node--2">
          <span className="es-node-core" />
          <span className="es-node-ring" />
          <span className="es-node-label">HOST</span>
        </div>

        <div className="es-event-node es-event-node--3">
          <span className="es-node-core" />
          <span className="es-node-ring" />
          <span className="es-node-label">CONNECT</span>
        </div>

        <div className="es-event-node es-event-node--4">
          <span className="es-node-core" />
          <span className="es-node-ring" />
          <span className="es-node-label">EXPERIENCE</span>
        </div>

        {/* Connecting paths */}
        <svg
          className="es-network-lines"
          viewBox="0 0 1000 700"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            className="es-network-path es-network-path--1"
            d="M80 510 C220 400 250 240 410 330 C550 420 580 170 740 220 C830 250 860 370 940 300"
          />

          <path
            className="es-network-path es-network-path--2"
            d="M110 210 C260 280 300 120 460 200 C610 280 650 470 850 430"
          />

          <path
            className="es-network-path es-network-path--3"
            d="M190 620 C360 540 430 600 550 500 C680 390 760 540 920 470"
          />
        </svg>

        {/* =====================================================
            CENTRAL LOGO PLATFORM
        ====================================================== */}

        <div className="es-logo-stage">

          {/* Outer architectural rings */}
          <div className="es-logo-ring es-logo-ring--outer" />
          <div className="es-logo-ring es-logo-ring--middle" />
          <div className="es-logo-ring es-logo-ring--inner" />

          {/* Four cardinal markers */}
          <span className="es-marker es-marker--top" />
          <span className="es-marker es-marker--right" />
          <span className="es-marker es-marker--bottom" />
          <span className="es-marker es-marker--left" />

          {/* Central glow */}
          <div className="es-logo-aura" />

          {/* IMPORTANT:
              LOGO ITSELF NEVER ROTATES
          */}
          <div className="es-logo-container">
            <div className="es-logo-backplate" />

            <img
              src={eventSphereLogo}
              alt="EventSphere"
              className="es-intro-logo"
            />

            <div className="es-logo-shine" />
          </div>

          {/* Event signal nodes */}
          <div className="es-signal es-signal--1" />
          <div className="es-signal es-signal--2" />
          <div className="es-signal es-signal--3" />
          <div className="es-signal es-signal--4" />
        </div>
      </div>

      {/* =========================================================
          EVENT CATEGORIES AROUND THE NETWORK
      ========================================================== */}

      <div className="es-category es-category--conference">
        <span className="es-category-icon">01</span>
        <span>CONFERENCES</span>
      </div>

      <div className="es-category es-category--corporate">
        <span className="es-category-icon">02</span>
        <span>CORPORATE</span>
      </div>

      <div className="es-category es-category--social">
        <span className="es-category-icon">03</span>
        <span>SOCIAL EVENTS</span>
      </div>

      <div className="es-category es-category--experience">
        <span className="es-category-icon">04</span>
        <span>LIVE EXPERIENCES</span>
      </div>

      {/* =========================================================
          CENTER MESSAGE
      ========================================================== */}

      <div className="es-intro-copy">

        <div className="es-intro-kicker">
          <span />
          THE EVENT OPERATING SYSTEM
          <span />
        </div>

        <div className="es-intro-title">
          <span>EVERY</span>
          <strong>GATHERING</strong>
          <span>HAS A STAGE.</span>
        </div>

        <div className="es-intro-subtitle">
          DISCOVER · CREATE · CONNECT · EXPERIENCE
        </div>
      </div>

      {/* =========================================================
          BOTTOM CONTROL PANEL
      ========================================================== */}

      <div className="es-intro-bottom">

        <div className="es-bottom-label">
          <span className="es-live-dot" />
          EVENTSPHERE NETWORK
        </div>

        <div className="es-progress">
          <div className="es-progress-meta">
            <span>
              {phase === "boot" && "BOOTING SYSTEM"}
              {phase === "network" && "BUILDING EVENT NETWORK"}
              {phase === "logo" && "AUTHENTICATING PLATFORM"}
              {phase === "event" && "CONNECTING EXPERIENCES"}
              {phase === "active" && "EXPERIENCE READY"}
              {phase === "exit" && "ENTERING EVENTSPACE"}
            </span>

            <span>{String(progress).padStart(3, "0")}%</span>
          </div>

          <div className="es-progress-track">
            <div
              className="es-progress-fill"
              style={{ width: `${progress}%` }}
            />

            <div
              className="es-progress-light"
              style={{ left: `${progress}%` }}
            />
          </div>
        </div>

        <div className="es-bottom-coordinates">
          <span>ES / 001</span>
          <span>CONNECTED</span>
        </div>
      </div>

      {/* =========================================================
          EXIT WIPE
      ========================================================== */}

      <div className="es-intro-exit-wipe" />
    </div>
  );
}

export default EventSphereIntro;