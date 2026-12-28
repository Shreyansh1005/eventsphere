import React, { useEffect, useState } from 'react';
import { ChevronDown, ArrowRight, Sparkles } from 'lucide-react';
import { EventGlobe } from './ui/EventGlobe.jsx';
import './hero.css';

/**
 * Full-viewport WebGL (no boxed canvas).
 * Camera frames the globe on the RIGHT; copy is HTML on the LEFT.
 */
export const Hero = () => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <section className="es-hero es-hero--stage" id="discover">
      {/* Full viewport canvas — only sphere pixels are visible */}
      <div className="es-stage-globe" aria-hidden="true">
        <EventGlobe layout="right" />
      </div>

      <div className={`es-stage-ui ${ready ? 'is-on' : ''}`}>
        <div className="es-stage-copy">
          <p className="es-split-eyebrow">
            <span className="es-split-eyebrow-line" />
            EventSphere Platform
          </p>
          <h1 className="es-split-title">
            <span className="es-split-line es-split-line--1">
              <span className="es-gold">Powering</span>
            </span>
            <span className="es-split-line es-split-line--2">Extraordinary</span>
            <span className="es-split-line es-split-line--3">
              <span className="es-gold">Events</span>
            </span>
          </h1>
          <p className="es-split-lead">
            Plan, host, and elevate every gathering — from intimate meetups to
            global spectacles — on one cinematic stage.
          </p>
          <div className="es-split-actions">
            <a href="#event-grid-section" className="es-btn-gold">
              Explore events
              <ArrowRight className="w-4 h-4" />
            </a>
            <a href="#features" className="es-btn-ghost">
              <Sparkles className="w-3.5 h-3.5" />
              See features
            </a>
          </div>
          <p className="es-split-hint">Double-click globe · hold & drag to spin · release to auto-revolve</p>
        </div>
      </div>

      <div className="es-split-scroll">
        <span>Scroll to explore</span>
        <ChevronDown className="w-4 h-4" />
      </div>
    </section>
  );
};

export default Hero;
