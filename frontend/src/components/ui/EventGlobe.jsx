import React, { useEffect, useRef } from 'react';

/**
 * Golden dense particle Earth.
 * - Load: particles fly in from screen edges → form continents
 * - Subtle outer rim so sphere silhouette stays visible on black
 */
export function EventGlobe({ className = '', layout = 'center' }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let disposed = false;
    let THREE, renderer, scene, camera, globe, points, raf;
    const start = performance.now();

    const rot = { x: 0.2, y: 0.8, vx: 0, vy: 0 };
    let grabReady = false; // after double-click
    let dragging = false;  // pointer held
    const autoY = 0.05;
    const pointer = { nx: 0, ny: 0, lastX: 0, lastY: 0 };

    // land target + start positions for intro
    let targetPos = null;
    let startPos = null;
    let currPos = null;
    let introDone = false;
    const api = { geo: null, THREE: null };
    // Ripple: origin on sphere + time; particles thump then settle
    let ripple = null; // { origin: Vector3, t0: number }
    const RIPPLE_DUR = 1.15;

    const MAP_URLS = [
      {
        url: 'https://cdn.jsdelivr.net/npm/three-globe@2.31.1/example/img/earth-water.png',
        mode: 'water',
      },
      {
        url: 'https://unpkg.com/three-globe@2.31.1/example/img/earth-water.png',
        mode: 'water',
      },
      {
        url: 'https://cdn.jsdelivr.net/npm/three-globe@2.31.1/example/img/earth-dark.jpg',
        mode: 'dark',
      },
    ];

    const onResize = () => {
      if (!camera || !renderer) return;
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const loadImage = (url) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = url;
      });

    const loadMap = async () => {
      for (const entry of MAP_URLS) {
        try {
          const img = await loadImage(entry.url);
          return { img, mode: entry.mode };
        } catch {
          /* next */
        }
      }
      return null;
    };

    const sampleLand = (img, mode, R) => {
      const maxW = 1024;
      const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
      const W = Math.round(img.naturalWidth * scale);
      const H = Math.round(img.naturalHeight * scale);
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, W, H);
      const data = ctx.getImageData(0, 0, W, H).data;
      const positions = [];
      const step = 1;

      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          const i = (y * W + x) * 4;
          const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
          let isLand = false;
          if (mode === 'water') isLand = lum < 90;
          else if (mode === 'dark') isLand = lum > 28;
          else isLand = lum > 35;
          if (!isLand) continue;

          const jx = x + (Math.random() - 0.5) * 0.8;
          const jy = y + (Math.random() - 0.5) * 0.8;
          const lon = (jx / W) * 360 - 180;
          const lat = 90 - (jy / H) * 180;
          const phi = (90 - lat) * (Math.PI / 180);
          const theta = (lon + 180) * (Math.PI / 180);
          const rad = R * (1.0 + Math.random() * 0.0015);
          positions.push(
            -rad * Math.sin(phi) * Math.cos(theta),
            rad * Math.cos(phi),
            rad * Math.sin(phi) * Math.sin(theta)
          );
        }
      }
      return new Float32Array(positions);
    };

    const dotTex = (THREE) => {
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 32;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(16, 16, 0, 16, 16, 14);
      grd.addColorStop(0, 'rgba(255,250,220,1)');
      grd.addColorStop(0.3, 'rgba(242,214,144,1)');
      grd.addColorStop(0.65, 'rgba(212,175,106,0.7)');
      grd.addColorStop(1, 'rgba(164,128,31,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 32, 32);
      return new THREE.CanvasTexture(c);
    };

    const onDblClick = (e) => {
      e.preventDefault();
      grabReady = !grabReady;
      dragging = false;
      el.style.cursor = grabReady ? 'grab' : 'default';
      el.title = grabReady
        ? 'Hold and drag to rotate · release to auto-spin · double-click to exit'
        : 'Double-click to grab the globe';
    };

    const onPointerDown = (e) => {
      if (!grabReady) return;
      dragging = true;
      el.style.cursor = 'grabbing';
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      pointer.lastX = cx;
      pointer.lastY = cy;
      rot.vx = 0;
      rot.vy = 0;
    };

    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      el.style.cursor = grabReady ? 'grab' : 'default';
      // release → auto-revolve resumes (gentle inertia fades)
    };

    const onMove = (e) => {
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      const rect = el.getBoundingClientRect();
      pointer.nx = ((cx - rect.left) / rect.width) * 2 - 1;
      pointer.ny = -(((cy - rect.top) / rect.height) * 2 - 1);

      if (dragging && grabReady) {
        const dx = cx - pointer.lastX;
        const dy = cy - pointer.lastY;
        pointer.lastX = cx;
        pointer.lastY = cy;
        // drag like file drag-and-drop: direct control while held
        rot.y += dx * 0.005;
        rot.x += dy * 0.004;
        rot.x = Math.max(-1.05, Math.min(1.05, rot.x));
        rot.vy = dx * 0.0005;
        rot.vx = dy * 0.0004;
      }
    };

    const onClickRipple = (e) => {
      // ignore click that ends a drag
      if (dragging || !api.THREE || !globe || !targetPos || !introDone) return;
      const rect = el.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      const r2 = nx * nx + ny * ny;
      if (r2 > 1.15) return;
      const z = Math.sqrt(Math.max(0, 1 - Math.min(1, r2)));
      const origin = new api.THREE.Vector3(nx, ny, z).normalize();
      origin.applyEuler(new api.THREE.Euler(-rot.x, -rot.y, 0, 'YXZ'));
      ripple = { origin, t0: performance.now() };
    };

    (async () => {
      THREE = await import('three');
      if (disposed) return;

      const w = el.clientWidth || 400;
      const h = el.clientHeight || 400;
      const R = 1;

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 50);
      camera.position.set(0, 0.05, 3.05);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      renderer.setClearColor(0x000000, 0);
      el.appendChild(renderer.domElement);
      requestAnimationFrame(onResize);

      globe = new THREE.Group();
      scene.add(globe);
      // Frame globe on the right of full-viewport canvas (no boxed panel)
      if (layout === 'right') {
        globe.position.set(0.85, 0.12, 0);
      }

      const map = await loadMap();
      if (disposed) return;

      if (map) {
        targetPos = sampleLand(map.img, map.mode, R);
      } else {
        const n = 20000;
        const arr = [];
        const golden = Math.PI * (3 - Math.sqrt(5));
        for (let i = 0; i < n; i++) {
          const y = 1 - (i / (n - 1)) * 2;
          const rad = Math.sqrt(Math.max(0, 1 - y * y));
          const th = golden * i;
          arr.push(Math.cos(th) * rad * R, y * R, Math.sin(th) * rad * R);
        }
        targetPos = new Float32Array(arr);
      }

      const nFloats = targetPos.length;
      startPos = new Float32Array(nFloats);
      currPos = new Float32Array(nFloats);

      // Scatter near final land points (not across whole canvas — avoids square dust cloud)
      for (let i = 0; i < nFloats; i += 3) {
        const tx = targetPos[i];
        const ty = targetPos[i + 1];
        const tz = targetPos[i + 2];
        const len = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
        const burst = 1.8 + Math.random() * 1.4;
        startPos[i] = (tx / len) * burst + (Math.random() - 0.5) * 0.3;
        startPos[i + 1] = (ty / len) * burst + (Math.random() - 0.5) * 0.3;
        startPos[i + 2] = (tz / len) * burst + (Math.random() - 0.5) * 0.3;
        currPos[i] = startPos[i];
        currPos[i + 1] = startPos[i + 1];
        currPos[i + 2] = startPos[i + 2];
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(currPos, 3));
      api.geo = geo;
      api.THREE = THREE;

      points = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          map: dotTex(THREE),
          color: 0xf2d690, // golden
          size: 0.015,
          transparent: true,
          opacity: 0.98,
          depthWrite: false,
          depthTest: true,
          sizeAttenuation: true,
          blending: THREE.AdditiveBlending,
        })
      );
      globe.add(points);

      // Very soft rim only (must not fill canvas corners)
      globe.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(R * 1.008, 64, 64),
          new THREE.MeshBasicMaterial({
            color: 0xd4af6a,
            transparent: true,
            opacity: 0.06,
            side: THREE.BackSide,
            depthWrite: false,
          })
        )
      );

      // Tiny city pins
      const cities = [
        [28.61, 77.21],
        [40.71, -74],
        [51.5, -0.12],
        [35.68, 139.69],
        [-33.87, 151.21],
        [1.35, 103.82],
      ];
      const hubMat = new THREE.MeshBasicMaterial({ color: 0xffe6a8 });
      cities.forEach(([lat, lon], i) => {
        const phi = (90 - lat) * (Math.PI / 180);
        const theta = (lon + 180) * (Math.PI / 180);
        const r = R * 1.014;
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(0.012, 8, 8),
          hubMat
        );
        m.position.set(
          -r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta)
        );
        m.userData.pulse = i;
        // hide hubs until intro mostly done
        m.visible = false;
        globe.add(m);
      });

      // ── Spiral arcs rising from focus hub (smooth, not angular) ──
      const sphVec = (lat, lon, r) => {
        const phi = (90 - lat) * (Math.PI / 180);
        const theta = (lon + 180) * (Math.PI / 180);
        return new THREE.Vector3(
          -r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta)
        );
      };

      const focus = cities[0];
      const focusPos = sphVec(focus[0], focus[1], R * 1.012);

      /**
       * Smooth spiral from hub into space, then down to destination.
       * Uses many samples so lines never look polygonal.
       */
      const makeSpiralArc = (A, B, turns = 0.65, peakLift = 0.55) => {
        const start = sphVec(A[0], A[1], R * 1.012);
        const end = sphVec(B[0], B[1], R * 1.012);
        const startN = start.clone().normalize();
        const endN = end.clone().normalize();

        // Orthonormal basis at start for spiral plane
        let up = new THREE.Vector3(0, 1, 0);
        if (Math.abs(startN.dot(up)) > 0.9) up = new THREE.Vector3(1, 0, 0);
        const tangent = new THREE.Vector3().crossVectors(up, startN).normalize();
        const bitangent = new THREE.Vector3().crossVectors(startN, tangent).normalize();

        const pts = [];
        const steps = 120;
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const ease = t * t * (3 - 2 * t); // smoothstep

          // Height profile: rise then settle to destination radius
          const lift = Math.sin(t * Math.PI) * peakLift;
          const baseDir = new THREE.Vector3().lerpVectors(startN, endN, ease).normalize();

          // Spiral offset around the path
          const angle = turns * Math.PI * 2 * t;
          const spiralAmp = Math.sin(t * Math.PI) * 0.12; // tighter spiral
          const spiral =
            tangent.clone().multiplyScalar(Math.cos(angle) * spiralAmp)
              .add(bitangent.clone().multiplyScalar(Math.sin(angle) * spiralAmp));

          const dir = baseDir.add(spiral).normalize();
          const rad = R * (1.012 + lift);
          pts.push(dir.multiplyScalar(rad));
        }
        // Force exact end on destination
        pts[pts.length - 1] = end.clone();
        pts[0] = start.clone();
        return pts;
      };

      const arcMat = new THREE.LineBasicMaterial({
        color: 0xe8c878,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      });

      // Spirals from focus to each other city
      cities.slice(1).forEach((dest, idx) => {
        const turns = 0.45 + idx * 0.12;
        const lift = 0.16 + (idx % 3) * 0.05;
        const curvePts = makeSpiralArc(focus, dest, turns, lift);
        const lg = new THREE.BufferGeometry().setFromPoints(curvePts);
        const line = new THREE.Line(lg, arcMat.clone());
        line.userData.isArc = true;
        line.material.opacity = 0;
        globe.add(line);
      });

      // A couple of cross links with gentler spiral
      [[1, 3], [2, 5], [3, 4]].forEach(([ia, ib], idx) => {
        const curvePts = makeSpiralArc(cities[ia], cities[ib], 0.3 + idx * 0.06, 0.18 + idx * 0.04);
        const lg = new THREE.BufferGeometry().setFromPoints(curvePts);
        const line = new THREE.Line(lg, arcMat.clone());
        line.userData.isArc = true;
        line.material.opacity = 0;
        globe.add(line);
      });

      globe.scale.setScalar(0.58);

      el.addEventListener('dblclick', onDblClick);
      el.addEventListener('click', onClickRipple);
      el.addEventListener('mousedown', onPointerDown);
      el.addEventListener('mouseup', onPointerUp);
      el.addEventListener('mouseleave', onPointerUp);
      el.addEventListener('mousemove', onMove, { passive: true });
      el.addEventListener('touchstart', onPointerDown, { passive: true });
      el.addEventListener('touchend', onPointerUp);
      el.addEventListener('touchmove', onMove, { passive: true });
      window.addEventListener('resize', onResize);
      el.title = 'Double-click to grab · hold & drag to rotate · release to auto-spin';

      const INTRO = 2.0;

      const animate = () => {
        if (disposed) return;
        raf = requestAnimationFrame(animate);
        const t = (performance.now() - start) / 1000;

        // Particle assemble intro
        if (!introDone) {
          const p = Math.min(1, t / INTRO);
          const ease = 1 - Math.pow(1 - p, 3);
          for (let i = 0; i < nFloats; i++) {
            currPos[i] = startPos[i] + (targetPos[i] - startPos[i]) * ease;
          }
          geo.attributes.position.needsUpdate = true;
          // fade material in
          points.material.opacity = 0.3 + ease * 0.68;
          if (p > 0.55) {
            const a = (p - 0.55) / 0.45;
            globe.children.forEach((ch) => {
              if (ch.userData.isArc) ch.material.opacity = a * 0.5;
            });
          }
          if (p >= 1) {
            introDone = true;
            currPos.set(targetPos);
            geo.attributes.position.needsUpdate = true;
            points.material.opacity = 0.98;
            globe.children.forEach((ch) => {
              if (ch.userData.pulse !== undefined) ch.visible = true;
              if (ch.userData.isArc) ch.material.opacity = 0.5;
            });
          }
        }

        // Particle ripple wave (thump then return)
        if (introDone && targetPos && currPos) {
          if (ripple) {
            const elapsed = (performance.now() - ripple.t0) / 1000;
            const n = targetPos.length / 3;
            const ox = ripple.origin.x;
            const oy = ripple.origin.y;
            const oz = ripple.origin.z;
            for (let i = 0; i < n; i++) {
              const i3 = i * 3;
              const px = targetPos[i3];
              const py = targetPos[i3 + 1];
              const pz = targetPos[i3 + 2];
              // geodesic-ish distance on unit sphere
              const plen = Math.sqrt(px * px + py * py + pz * pz) || 1;
              const dot = Math.max(-1, Math.min(1, (px * ox + py * oy + pz * oz) / plen));
              const dist = Math.acos(dot); // 0..PI
              // traveling wave
              const wave = Math.sin(dist * 8 - elapsed * 14);
              const envelope = Math.exp(-dist * 2.2) * Math.exp(-elapsed * 2.4);
              const amp = wave * envelope * 0.085;
              const s = 1 + amp;
              currPos[i3] = px * s;
              currPos[i3 + 1] = py * s;
              currPos[i3 + 2] = pz * s;
            }
            if (api.geo) api.geo.attributes.position.needsUpdate = true;
            if (elapsed > RIPPLE_DUR) {
              currPos.set(targetPos);
              if (api.geo) api.geo.attributes.position.needsUpdate = true;
              ripple = null;
            }
          }
        }

        if (dragging) {
          // rotation applied in onMove
        } else {
          // auto-revolve + light inertia after release
          rot.y += autoY * 0.016 + rot.vy;
          rot.x += (0.18 - rot.x) * 0.02 + rot.vx;
          rot.vy *= 0.92;
          rot.vx *= 0.92;
          rot.x = Math.max(-1.05, Math.min(1.05, rot.x));
        }

        globe.rotation.order = 'YXZ';
        globe.rotation.y = rot.y;
        globe.rotation.x = rot.x;

        globe.children.forEach((ch) => {
          if (ch.userData.pulse !== undefined && ch.visible) {
            ch.scale.setScalar(1 + Math.sin(t * 2.4 + ch.userData.pulse) * 0.2);
          }
        });

        renderer.render(scene, camera);
      };
      animate();
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      el.removeEventListener('dblclick', onDblClick);
      el.removeEventListener('click', onClickRipple);
      el.removeEventListener('mousedown', onPointerDown);
      el.removeEventListener('mouseup', onPointerUp);
      el.removeEventListener('mouseleave', onPointerUp);
      el.removeEventListener('mousemove', onMove);
      el.removeEventListener('touchstart', onPointerDown);
      el.removeEventListener('touchend', onPointerUp);
      el.removeEventListener('touchmove', onMove);
      window.removeEventListener('resize', onResize);
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement?.parentNode === el) el.removeChild(renderer.domElement);
      }
    };
  }, [layout]);

  return (
    <div
      ref={mountRef}
      className={`event-globe ${className}`.trim()}
      aria-hidden="true"
      style={{ width: '100%', height: '100%' }}
    />
  );
}
