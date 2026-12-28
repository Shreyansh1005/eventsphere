import * as THREE from 'three';
import { SHAPES } from './shapes';

const VERT = /* glsl */ `
  attribute vec3 aP1; attribute vec3 aP2; attribute vec3 aP3; attribute vec3 aP4;
  attribute float aRand;
  uniform float uMorph; uniform float uTime; uniform float uPixel; uniform float uSize;
  varying float vRand; varying float vGlow;

  float step01(float x) { return smoothstep(0.0, 1.0, clamp(x * 1.35 - aRand * 0.35, 0.0, 1.0)); }

  void main() {
    vec3 p = position;
    float t1 = step01(uMorph - 0.0);
    float t2 = step01(uMorph - 1.0);
    float t3 = step01(uMorph - 2.0);
    float t4 = step01(uMorph - 3.0);
    p = mix(p, aP1, t1);
    p = mix(p, aP2, t2);
    p = mix(p, aP3, t3);
    p = mix(p, aP4, t4);

    // particles swirl while travelling between chapters, then settle
    float travel = sin(t1 * 3.14159) + sin(t2 * 3.14159) + sin(t3 * 3.14159) + sin(t4 * 3.14159);
    float a = aRand * 6.2831 + uTime * 0.6;
    p += vec3(cos(a), sin(a * 1.3), sin(a)) * travel * (0.35 + aRand * 0.6);
    // gentle idle breathing
    p += vec3(sin(uTime * 0.7 + aRand * 20.0), cos(uTime * 0.5 + aRand * 13.0), 0.0) * 0.018;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float twinkle = 0.75 + 0.25 * sin(uTime * 2.2 + aRand * 40.0);
    gl_PointSize = uSize * uPixel * (0.55 + aRand * 0.9) * twinkle * (6.0 / -mv.z);
    vRand = aRand;
    vGlow = travel;
  }
`;

const FRAG = /* glsl */ `
  varying float vRand; varying float vGlow;
  uniform float uFade;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.0, d);
    vec3 deep = vec3(0.72, 0.45, 0.12);
    vec3 gold = vec3(0.97, 0.78, 0.37);
    vec3 cream = vec3(1.0, 0.93, 0.76);
    vec3 col = mix(deep, gold, smoothstep(0.1, 0.7, vRand));
    col = mix(col, cream, smoothstep(0.85, 1.0, vRand) + vGlow * 0.15);
    gl_FragColor = vec4(col, core * core * uFade);
  }
`;

/** Per-chapter camera framing: [x, y, z, lookY, groupTiltX] */
const CAMERA = [
  [0, 0.2, 9.2, 0, 0.12],
  [0, 4.4, 9.0, -0.4, 0.0],
  [0, 1.8, 8.6, 0, 0.0],
  [0, 0, 8.0, 0, 0.0],
  [0, 0.8, 8.8, 0.2, 0.0],
];

/**
 * One renderer, one draw call for the story cloud, one for the star dust.
 * The page drives it with setProgress(0..1); everything else happens on the GPU.
 */
export class StoryScene {
  constructor(canvas, { mobile = false, reduced = false } = {}) {
    this.reduced = reduced;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.group = new THREE.Group();
    this.scene.add(this.group);

    const n = mobile ? 7000 : 16000;
    const geo = new THREE.BufferGeometry();
    const arrays = SHAPES.map(() => new Float32Array(n * 3));
    SHAPES.forEach((fn, i) => fn(n, arrays[i]));
    const rand = new Float32Array(n);
    for (let i = 0; i < n; i++) rand[i] = Math.random();
    geo.setAttribute('position', new THREE.BufferAttribute(arrays[0], 3));
    ['aP1', 'aP2', 'aP3', 'aP4'].forEach((k, i) => geo.setAttribute(k, new THREE.BufferAttribute(arrays[i + 1], 3)));
    geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));

    this.uniforms = {
      uMorph: { value: 0 },
      uTime: { value: 0 },
      uPixel: { value: this.dpr },
      uSize: { value: mobile ? 10 : 8.5 },
      uFade: { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, this.material);
    this.group.add(this.points);

    // distant dust for depth
    const sn = mobile ? 500 : 1200;
    const sp = new Float32Array(sn * 3);
    for (let i = 0; i < sn; i++) sp.set([(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 36, -8 - Math.random() * 30], i * 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xe0a53f, size: 0.06, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
    this.stars = new THREE.Points(sg, this.starMat);
    this.scene.add(this.stars);

    this.target = 0;
    this.morph = 0;
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.cam = new THREE.Vector3(...CAMERA[0].slice(0, 3));
    this.look = new THREE.Vector3();
    this.clock = new THREE.Clock();
    this.running = false;
    this.visible = true;
    this._loop = this._loop.bind(this);
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // pull back on portrait screens so shapes stay in frame
    this.camera.fov = w / h < 0.8 ? 58 : 42;
    this.portrait = w / h < 0.8;
    // phones: shrink the cloud and lift it above the chapter copy
    this.group.scale.setScalar(this.portrait ? 0.68 : 1);
    this.group.position.y = this.portrait ? 1.25 : 0;
    this.camera.updateProjectionMatrix();
    this.wide = w > 900;
  }

  /** p in [0,1] across the whole story */
  setProgress(p) {
    this.target = Math.max(0, Math.min(1, p)) * (SHAPES.length - 1);
  }

  setPointer(x, y) {
    this.pointer.tx = x;
    this.pointer.ty = y;
  }

  setVisible(v) {
    this.visible = v;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.clock.start();
    if (this.reduced) {
      this.uniforms.uFade.value = 1;
      this._frame(0.016, 1);
      this.running = false;
      return;
    }
    requestAnimationFrame(this._loop);
  }

  _loop() {
    if (!this.running) return;
    requestAnimationFrame(this._loop);
    if (!this.visible || document.hidden) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this._frame(dt, this.clock.elapsedTime);
  }

  _frame(dt, t) {
    const u = this.uniforms;
    u.uTime.value = t;
    u.uFade.value = Math.min(1, u.uFade.value + dt * 0.8);
    // critically-damped follow so scrubbing feels cinematic, not jumpy
    this.morph += (this.target - this.morph) * (this.reduced ? 1 : Math.min(1, dt * 3.2));
    u.uMorph.value = this.morph;

    const p = this.pointer;
    p.x += (p.tx - p.x) * 0.05;
    p.y += (p.ty - p.y) * 0.05;

    // interpolate camera framing between chapters
    const i = Math.min(CAMERA.length - 2, Math.floor(this.morph));
    const f = this.morph - i;
    const s = f * f * (3 - 2 * f);
    const a = CAMERA[i];
    const b = CAMERA[i + 1];
    const lerp = (k) => a[k] + (b[k] - a[k]) * s;
    // on wide screens the hero sphere sits right of the copy
    const shift = this.wide ? -2.5 : 0;
    this.cam.set(lerp(0) + shift + p.x * 0.6, lerp(1) + p.y * 0.4, lerp(2));
    this.camera.position.copy(this.cam);
    this.look.set(shift, lerp(3), 0);
    this.camera.lookAt(this.look);

    // free spin for sphere/galaxy/arena; ease to face-on for the ticket & chart chapters
    this.spin = ((this.spin || 0) + dt * (this.morph < 1 ? 0.14 : 0.06)) % (Math.PI * 2);
    const wrapped = this.spin > Math.PI ? this.spin - Math.PI * 2 : this.spin;
    const face = this.morph > 2.4 ? Math.max(0, 1 - (this.morph - 2.4) * 1.4) : 1;
    this.group.rotation.y = wrapped * face + p.x * 0.15;
    this.group.rotation.x = lerp(4);
    this.stars.rotation.y = t * 0.004;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.running = false;
    this.points.geometry.dispose();
    this.material.dispose();
    this.stars.geometry.dispose();
    this.starMat.dispose();
    this.renderer.dispose();
  }
}
