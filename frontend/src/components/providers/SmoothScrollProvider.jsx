import React, { useEffect } from 'react';
import Lenis from 'lenis';

/**
 * Physics-based smooth scroll (Lenis).
 * Safari-safe defaults: higher lerp, syncTouch disabled.
 * Wrap the entire app once.
 */
export function SmoothScrollProvider({ children }) {
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      // Safari / iOS
      lerp: 0.1,
      syncTouch: false,
      touchMultiplier: 1.5,
    });

    // Expose the instance so other components (e.g. SpatialEvents' nav
    // buttons) can hand their scrollTo calls to Lenis instead of the
    // native API, so nothing fights Lenis's own easing loop.
    window.lenis = lenis;

    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    const id = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(id);
      lenis.destroy();
      delete window.lenis;
    };
  }, []);

  return <>{children}</>;
}