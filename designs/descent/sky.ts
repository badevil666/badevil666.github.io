import * as THREE from 'three';
import tomUrl from '../shared/tom.png';
import { cloudFrag, sceneFrag, vert } from './shaders';
import { noiseTexture, shoreTexture, textTexture } from './textures';

export type Key = {
  y: number; pitch: number; zenith: string; horizon: string; sun: string; shade: string;
  hill: string; water: string; sunDir: [number, number, number]; night: number; fog: number; dim: number;
};

/** One camera and light setting per section. Scrolling blends between neighbours. */
export const KEYS: Record<string, Key> = {
  hero:      { y: 2.25, pitch: -.03, zenith: '#1f74d1', horizon: '#a9d5f7', sun: '#ffffff', shade: '#6d9bd0', hill: '#3f7396', water: '#4d8fbc', sunDir: [-.55, .75, -.1], night: 0, fog: 0, dim: 0 },
  why:       { y: 1.95, pitch: -.02, zenith: '#3a90e2', horizon: '#d5ecfb', sun: '#ffffff', shade: '#95b8db', hill: '#3f7396', water: '#4d8fbc', sunDir: [-.5, .75, 0], night: 0, fog: 0, dim: 0 },
  socials:   { y: 1.5,  pitch: .02,  zenith: '#4a9be4', horizon: '#dcf0fb', sun: '#ffffff', shade: '#9fbfdd', hill: '#3f7396', water: '#4d8fbc', sunDir: [-.45, .72, .1], night: 0, fog: .05, dim: 0 },
  decloud:   { y: .62,  pitch: .03,  zenith: '#bcd6ea', horizon: '#e9f3f8', sun: '#f7fbfd', shade: '#b9cfdf', hill: '#4c7284', water: '#668d9f', sunDir: [-.4, .7, .2], night: 0, fog: .5, dim: 0 },
  localcctv: { y: -1.0, pitch: -.02, zenith: '#39687c', horizon: '#a9c4c4', sun: '#cfdcd9', shade: '#41616c', hill: '#0e3a3d', water: '#1f5257', sunDir: [.25, .5, .75], night: 0, fog: 0, dim: .5 },
  scribe:    { y: -2.0, pitch: .0,   zenith: '#2f5d74', horizon: '#e0b48a', sun: '#ffd9a8', shade: '#3a5564', hill: '#0f3438', water: '#1c4650', sunDir: [.34, .26, .85], night: 0, fog: 0, dim: .5 },
  tally:     { y: -2.95, pitch: .03, zenith: '#28506b', horizon: '#f0955a', sun: '#ffc27d', shade: '#49485a', hill: '#122c34', water: '#1c3c49', sunDir: [.3, .1, .9], night: .05, fog: 0, dim: .5 },
  about:     { y: -3.5, pitch: .06,  zenith: '#1c3d58', horizon: '#d9764f', sun: '#ff9d61', shade: '#3b3c50', hill: '#0d222b', water: '#14303d', sunDir: [.26, .02, .95], night: .3, fog: 0, dim: .5 },
  skills:    { y: -3.66, pitch: .1,  zenith: '#123049', horizon: '#8c5a5b', sun: '#d98460', shade: '#223047', hill: '#091a22', water: '#0e2531', sunDir: [.22, -.06, .97], night: .65, fog: 0, dim: .45 },
  awards:    { y: -3.7, pitch: .3,   zenith: '#0a2036', horizon: '#3d5266', sun: '#7e93a6', shade: '#14263a', hill: '#06141b', water: '#0a1c27', sunDir: [.2, -.2, .97], night: 1, fog: 0, dim: .1 },
  contact:   { y: -3.72, pitch: .07, zenith: '#091d31', horizon: '#3a5265', sun: '#7e93a6', shade: '#122336', hill: '#051118', water: '#091a24', sunDir: [.2, -.2, .97], night: 1, fog: 0, dim: .2 },
};

const COLORS = ['zenith', 'horizon', 'sun', 'shade', 'hill', 'water'] as const;
const NUMS = ['y', 'pitch', 'night', 'fog', 'dim'] as const;

export class Sky {
  private renderer: THREE.WebGLRenderer;
  private target = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, count: 2 });
  private camera = new THREE.Camera();
  private cloudScene = new THREE.Scene();
  private finalScene = new THREE.Scene();
  private u: Record<string, THREE.IUniform>;
  private clearW = 128; private clearH = 64;
  private clear = new Float32Array(128 * 64);
  private clearTex: THREE.DataTexture;
  private pointer = { x: 0, y: 0, sx: 0, sy: 0, has: false };
  private scale = 0.5;
  private slow = 0; private fast = 0; private last = 0;
  private portrait = false;
  private font: string;
  private canvas: HTMLCanvasElement;
  ambient = true;

  constructor(canvas: HTMLCanvasElement, font: string) {
    this.canvas = canvas;
    this.font = font;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // colours are authored in display space
    this.clearTex = new THREE.DataTexture(new Uint8Array(this.clear.length), this.clearW, this.clearH, THREE.RedFormat);
    this.clearTex.minFilter = this.clearTex.magFilter = THREE.LinearFilter;
    const v3 = () => ({ value: new THREE.Vector3() });
    this.u = {
      uCam: v3(), uPitch: { value: 0 }, uYaw: { value: 0 }, uAspect: { value: 1 }, uFov: { value: .5 }, uTime: { value: 0 },
      uSun: v3(), uZenith: v3(), uHorizon: v3(), uSunCol: v3(), uShade: v3(), uHill: v3(), uWater: v3(),
      uNight: { value: 0 }, uFog: { value: 0 }, uDim: { value: 0 },
      uNoise: { value: noiseTexture() }, uText: { value: null }, uClear: { value: this.clearTex }, uShore: { value: shoreTexture() },
      uClouds: { value: this.target.textures[0] }, uCloudsBack: { value: this.target.textures[1] }, uFig: { value: new THREE.Vector4(-1.3, .62, 4, 3.6) },
      uTom: { value: new THREE.TextureLoader().load(tomUrl, (t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; }) }, uTextPos: { value: new THREE.Vector3(0, 2.55, 6) }, uTextSize: { value: new THREE.Vector2(8, 2) },
      uTextOn: { value: 1 }, uSteps: { value: 44 },
    };
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mat = (fragmentShader: string) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader, uniforms: this.u, depthTest: false, depthWrite: false });
    for (const [scene, frag] of [[this.cloudScene, cloudFrag], [this.finalScene, sceneFrag]] as const) {
      const m = new THREE.Mesh(geo, mat(frag));
      m.frustumCulled = false;
      scene.add(m);
    }
    this.resize();
    // Phones fire resize whenever the address bar slides; only a real change is worth a rebuild
    const box = () => `${innerWidth}x${canvas.clientHeight}`;
    let was = box();
    addEventListener('resize', () => { if (box() !== was) { was = box(); this.resize(); } });
    const move = (x: number, y: number) => {
      const p = this.pointer;
      const nx = (x / innerWidth) * 2 - 1, ny = 1 - (y / (canvas.clientHeight || innerHeight)) * 2;
      if (p.has) this.sweep(p.x, p.y, nx, ny);
      p.x = nx; p.y = ny; p.has = true;
    };
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') move(e.clientX, e.clientY); }, { passive: true });
    // Fingers: touchmove keeps reporting while the page scrolls, and each touch starts a fresh stroke
    addEventListener('touchstart', (e) => { this.pointer.has = false; move(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    addEventListener('touchmove', (e) => move(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  }

  resize() {
    // clientHeight of the fixed canvas ignores the mobile URL bar collapsing
    const w = innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(w, h, false);
    this.target.setSize(Math.max(2, Math.round(w * this.scale)), Math.max(2, Math.round(h * this.scale)));
    const aspect = w / h;
    this.portrait = aspect < 1;
    this.u.uAspect.value = aspect;
    this.u.uFov.value = this.portrait ? .62 : .48;
    const halfW = 6 * this.u.uFov.value * aspect;
    const boxAspect = this.portrait ? 1.75 : 2.15;
    const bw = halfW * (this.portrait ? 1.98 : 1.06);
    const old = this.u.uText.value as THREE.Texture | null;
    old?.dispose();
    this.u.uText.value = textTexture(this.portrait ? ['TOM', 'CHERIAN'] : ['TOM', 'CHERIAN'], this.font, boxAspect);
    this.u.uTextSize.value.set(bw, bw / boxAspect);
    this.u.uTextPos.value.y = this.portrait ? 4.02 : 3.15;
    this.u.uTextPos.value.x = this.portrait ? 0 : halfW * .4;
    if (this.portrait) this.u.uFig.value.set(0, .55, 4, 2.85); else this.u.uFig.value.set(-.88 * aspect, .4, 4, 3.75);
  }

  /** Clear cloud along the pointer's path across the plane the letters hang in. */
  private sweep(x0: number, y0: number, x1: number, y1: number) {
    const f = this.u.uFov.value, a = this.u.uAspect.value, cam = this.u.uCam.value, tp = this.u.uTextPos.value, ts = this.u.uTextSize.value;
    const pitch = this.u.uPitch.value, yaw = this.u.uYaw.value;
    const map = (x: number, y: number) => [
      (cam.x + 6 * (x * a * f + yaw) - tp.x) / ts.x + .5,
      (cam.y + 6 * Math.tan(Math.atan(y * f) + pitch) - tp.y) / ts.y + .5,
    ];
    const [ax, ay] = map(x0, y0), [bx, by] = map(x1, y1);
    const speed = Math.min(1, Math.hypot(x1 - x0, y1 - y0) * 9 + .25);
    const rw = .3 / ts.x, rh = .3 / ts.y;
    for (let j = 0; j < this.clearH; j++) for (let i = 0; i < this.clearW; i++) {
      const u = (i + .5) / this.clearW, v = (j + .5) / this.clearH;
      const dx = (bx - ax) / rw, dy = (by - ay) / rh, px = (u - ax) / rw, py = (v - ay) / rh;
      const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy + 1e-6)));
      const d = Math.hypot(px - dx * t, py - dy * t);
      if (d < 1) { const k = j * this.clearW + i; this.clear[k] = Math.min(1, this.clear[k] + (1 - d * d) * speed * .7); }
    }
  }

  /** Blend two keys. t runs 0..1. */
  set(a: Key, b: Key, t: number) {
    const c1 = new THREE.Color(), c2 = new THREE.Color();
    const names = { zenith: 'uZenith', horizon: 'uHorizon', sun: 'uSunCol', shade: 'uShade', hill: 'uHill', water: 'uWater' };
    for (const k of COLORS) {
      c1.setStyle(a[k], THREE.LinearSRGBColorSpace); c2.setStyle(b[k], THREE.LinearSRGBColorSpace);
      c1.lerp(c2, t);
      this.u[names[k]].value.set(c1.r, c1.g, c1.b);
    }
    const n = {} as Record<(typeof NUMS)[number], number>;
    for (const k of NUMS) n[k] = a[k] + (b[k] - a[k]) * t;
    this.u.uCam.value.y = n.y;
    // Upright phones look a little lower in the opening shot, which lifts Tom clear of the copy
    this.u.uPitch.value = n.pitch - (this.portrait ? .06 * Math.max(0, Math.min(1, (n.y - 1.95) / .3)) : 0);
    this.u.uNight.value = n.night; this.u.uFog.value = n.fog; this.u.uDim.value = n.dim;
    this.u.uSun.value.set(...a.sunDir).lerp(new THREE.Vector3(...b.sunDir), t).normalize();
    this.u.uTextOn.value = Math.max(0, Math.min(1, (n.y - 2.02) / .18));
  }

  render(now: number) {
    const dt = Math.min(.1, (now - this.last) / 1000 || .016);
    this.last = now;
    if (this.ambient) this.u.uTime.value = now / 1000;
    const p = this.pointer;
    p.sx += (p.x - p.sx) * (1 - Math.exp(-dt * 2.5));
    p.sy += (p.y - p.sy) * (1 - Math.exp(-dt * 2.5));
    if (this.ambient) { this.u.uYaw.value = p.sx * .035; this.u.uPitch.value += p.sy * .015; this.u.uCam.value.x = p.sx * .12; }
    if (this.u.uTextOn.value > 0) {
      const out = this.clearTex.image.data as Uint8Array;
      const k = Math.exp(-dt * .55);
      for (let i = 0; i < out.length; i++) { this.clear[i] *= k; out[i] = this.clear[i] * 255; }
      this.clearTex.needsUpdate = true;
    }
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.cloudScene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.finalScene, this.camera);
    this.adapt(dt);
  }

  /** Trade cloud resolution for frame rate on slower GPUs. */
  private adapt(dt: number) {
    if (dt > 1 / 42) this.slow++; else this.fast++;
    if (this.slow + this.fast < 50) return;
    if (this.slow > 28 && this.scale > .2) {
      this.scale = Math.max(.2, this.scale * .78);
      this.u.uSteps.value = Math.max(26, this.u.uSteps.value - 6);
      this.target.setSize(Math.round(innerWidth * this.scale), Math.round((this.canvas.clientHeight || innerHeight) * this.scale));
    }
    this.slow = this.fast = 0;
  }
}
