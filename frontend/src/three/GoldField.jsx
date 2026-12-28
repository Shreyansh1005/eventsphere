import React from 'react';
import { useThreeScene, glowTexture } from './useThree';

/** Ambient drifting gold dust behind the portals — cheap: one Points object, additive blending */
export function GoldField({ density = 1 }) {
  const ref = useThreeScene((THREE, { scene, camera, pointer }) => {
    camera.position.set(0, 0, 14);
    const count = Math.round((window.innerWidth < 768 ? 260 : 620) * density);
    const pos = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 34;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 20;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 16;
      speed[i] = 0.15 + Math.random() * 0.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const tex = glowTexture(THREE);
    const mat = new THREE.PointsMaterial({ size: 0.16, map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xf7c65f, opacity: 0.55, sizeAttenuation: true });
    const points = new THREE.Points(geo, mat);
    scene.add(points);

    return {
      update(t, dt) {
        const a = geo.attributes.position.array;
        for (let i = 0; i < count; i++) {
          a[i * 3 + 1] += speed[i] * dt * 0.6;
          a[i * 3] += Math.sin(t * 0.3 + i) * dt * 0.05;
          if (a[i * 3 + 1] > 10) a[i * 3 + 1] = -10;
        }
        geo.attributes.position.needsUpdate = true;
        points.rotation.y = pointer.x * 0.08;
        points.rotation.x = -pointer.y * 0.05;
        mat.opacity = 0.45 + Math.sin(t * 0.8) * 0.08;
      },
      dispose() {
        geo.dispose();
        mat.dispose();
        tex.dispose();
      },
    };
  });
  return <div ref={ref} className="absolute inset-0" aria-hidden="true" />;
}
