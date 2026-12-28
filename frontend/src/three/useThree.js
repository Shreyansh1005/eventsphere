import { useEffect, useRef } from 'react';

/**
 * Small helper that mounts a three.js scene into a container, handles resize, DPR, visibility pausing,
 * reduced-motion and disposal. `setup(THREE, ctx)` returns { update(t, dt), dispose() }.
 */
export function useThreeScene(setup, deps = []) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let disposed = false;
    let raf = 0;
    let renderer;
    let api;
    let ro;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    (async () => {
      const THREE = await import('three');
      if (disposed) return;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      } catch {
        return; // WebGL unavailable — the CSS backdrop still looks fine
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setClearColor(0x000000, 0);
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
      const size = () => {
        const w = el.clientWidth || 1;
        const h = el.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      size();
      ro = new ResizeObserver(size);
      ro.observe(el);
      window.addEventListener('pointermove', onMove, { passive: true });
      api = setup(THREE, { scene, camera, renderer, pointer, el });

      const clock = new THREE.Clock();
      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (document.hidden) return;
        const dt = Math.min(clock.getDelta(), 0.05);
        pointer.x += (pointer.tx - pointer.x) * 0.04;
        pointer.y += (pointer.ty - pointer.y) * 0.04;
        api?.update?.(clock.elapsedTime, dt);
        renderer.render(scene, camera);
      };
      if (reduce) {
        api?.update?.(1, 0);
        renderer.render(scene, camera);
      } else loop();
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      ro?.disconnect();
      api?.dispose?.();
      if (renderer) {
        renderer.dispose();
        renderer.domElement?.remove();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ref;
}

export function glowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,240,200,1)');
  grd.addColorStop(0.25, 'rgba(247,198,95,.85)');
  grd.addColorStop(0.6, 'rgba(224,165,63,.18)');
  grd.addColorStop(1, 'rgba(224,165,63,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
