import React from 'react';
import { useThreeScene, glowTexture } from './useThree';

/**
 * A sphere of gold "seats". `fill` (0–1) lights that share of the points — used as a live
 * capacity / sell-through visual. Orbit rings + pointer parallax give it the stage feel.
 */
export function GoldOrb({ fill = 0.6, points = 1600, rings = 3, className = '', distance = 6.2, offsetX = 0, spin = 0.12 }) {
  const ref = useThreeScene(
    (THREE, { scene, camera, pointer }) => {
      camera.position.set(0, 0, distance);
      const group = new THREE.Group();
      group.position.x = offsetX;
      scene.add(group);

      const n = Math.round(window.innerWidth < 768 ? points * 0.6 : points);
      const pos = new Float32Array(n * 3);
      const col = new Float32Array(n * 3);
      const lit = new THREE.Color('#ffd27a');
      const dim = new THREE.Color('#6a4f22');
      const golden = Math.PI * (3 - Math.sqrt(5));
      const litCount = Math.round(n * Math.max(0, Math.min(1, fill)));
      for (let i = 0; i < n; i++) {
        const y = 1 - (i / (n - 1)) * 2;
        const r = Math.sqrt(1 - y * y);
        const th = golden * i;
        pos[i * 3] = Math.cos(th) * r * 1.9;
        pos[i * 3 + 1] = y * 1.9;
        pos[i * 3 + 2] = Math.sin(th) * r * 1.9;
        const c = i < litCount ? lit : dim;
        col[i * 3] = c.r;
        col[i * 3 + 1] = c.g;
        col[i * 3 + 2] = c.b;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const tex = glowTexture(THREE);
      const mat = new THREE.PointsMaterial({ size: 0.075, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const sphere = new THREE.Points(geo, mat);
      group.add(sphere);

      // inner glow core
      const coreMat = new THREE.SpriteMaterial({ map: tex, color: 0xe0a53f, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false });
      const core = new THREE.Sprite(coreMat);
      core.scale.set(5.2, 5.2, 1);
      group.add(core);

      const ringObjs = [];
      for (let i = 0; i < rings; i++) {
        const curve = new THREE.EllipseCurve(0, 0, 2.5 + i * 0.42, 2.5 + i * 0.42, 0, Math.PI * 2);
        const g = new THREE.BufferGeometry().setFromPoints(curve.getPoints(160));
        const m = new THREE.LineBasicMaterial({ color: 0xe0a53f, transparent: true, opacity: 0.28 - i * 0.06 });
        const line = new THREE.LineLoop(g, m);
        line.rotation.x = Math.PI / 2 + (i - 1) * 0.35;
        line.rotation.y = i * 0.6;
        // a satellite on each ring
        const sat = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffe9a8, blending: THREE.AdditiveBlending, depthWrite: false }));
        sat.scale.set(0.35, 0.35, 1);
        line.add(sat);
        group.add(line);
        ringObjs.push({ line, sat, r: 2.5 + i * 0.42, speed: 0.35 + i * 0.18, g, m });
      }

      return {
        update(t) {
          sphere.rotation.y = t * spin;
          group.rotation.x = 0.18 + pointer.y * 0.18;
          group.rotation.y = pointer.x * 0.35;
          core.material.opacity = 0.15 + Math.sin(t * 1.4) * 0.04;
          for (const o of ringObjs) {
            const a = t * o.speed;
            o.sat.position.set(Math.cos(a) * o.r, Math.sin(a) * o.r, 0);
          }
        },
        dispose() {
          geo.dispose();
          mat.dispose();
          tex.dispose();
          coreMat.dispose();
          ringObjs.forEach((o) => {
            o.g.dispose();
            o.m.dispose();
            o.sat.material.dispose();
          });
        },
      };
    },
    [fill, points, rings, distance, offsetX, spin]
  );
  return <div ref={ref} className={className} aria-hidden="true" />;
}
