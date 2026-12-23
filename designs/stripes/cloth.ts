import * as THREE from 'three';

type Painter = (g: CanvasRenderingContext2D, w: number, h: number, t: number, pointer: { x: number; y: number }) => void;
/** a is the ground, b the stripe, calm fades stripes out behind copy, letters inverts them inside shapes. */
export type Look = { a: string; b: string; calm: number; letters: number };
export type Scene = { paint: Painter; look: Look };

const frag = /* glsl */ `
precision highp float;
uniform sampler2D uA, uB;
uniform vec2 uRes, uPtr;
uniform float uMix, uTime, uCount, uCalm, uLetters, uPortrait, uFlow, uPtrV;
uniform vec3 uCa, uCb;
varying vec2 vUv;
float h1(vec2 p){ return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
float tap(vec2 uv){
  float m = smoothstep(uv.x * .5, uv.x * .5 + .5, uMix);
  return mix(texture2D(uA, uv).r, texture2D(uB, uv).r, m);
}
// Softened height, so stripes bend round a shape instead of snapping
float shape(vec2 uv){
  vec2 e = vec2(.008 * uRes.y / uRes.x, .008);
  return (tap(uv) * 2. + tap(uv + vec2(e.x, 0.)) + tap(uv - vec2(e.x, 0.)) + tap(uv + vec2(0., e.y)) + tap(uv - vec2(0., e.y))) / 6.;
}
float cloth(vec2 p){
  float t = uTime * .22;
  // Long travelling folds, plus a gust while one picture hands over to the next
  float f = sin(p.x * 1.7 - t * 3. + n2(p * vec2(.9, 1.3) + t) * 4.2) * .5;
  f += sin(p.x * 3.9 + p.y * 1.4 - t * 4.6 + n2(p * 1.8 - t) * 3.) * .22;
  return f * (1. + uFlow * 2.2);
}
float height(vec2 uv){
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float d = distance(p, vec2(uPtr.x * asp, uPtr.y));
  return cloth(p) * .038 + shape(uv) * .085 * (1. - uLetters) - exp(-d * d * 26.) * uPtrV * .11;
}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x / uRes.y;
  float h = height(uv);
  vec2 grad = vec2(height(uv + vec2(.0035 / asp, 0.)) - h, height(uv + vec2(0., .0035)) - h) / .0035;
  float s = (uv.y + h) * uCount;
  // The knit of the shirt: each stripe has a beaded edge
  float bead = sin(uv.x * asp * uCount * 5.5 + floor(s) * 1.7) * .035;
  float calm = uCalm * mix(smoothstep(.6, .39, uv.x), smoothstep(.52, .4, uv.y), uPortrait);
  float width = mix(.5, -.06, calm) + bead * (1. - calm) + shape(uv) * .16 * (1. - uLetters) * (1. - calm);
  float k = abs(fract(s) - .5) * 2.;
  float aa = fwidth(uv.y * uCount) * 1.6 + .02;
  float line = 1. - smoothstep(width - aa, width + aa, k);
  float ink = smoothstep(.45, .55, tap(uv)) * uLetters;
  // Inside the letters the brown closes up completely
  line = mix(line, 1., ink);
  vec3 c = mix(uCa, uCb, line);
  // Fold lighting
  vec3 n = normalize(vec3(-grad * 1.15, 1.));
  float shade = clamp(.42 + dot(n, normalize(vec3(-.45, .6, .75))) * .78, .34, 1.22);
  c *= mix(shade, 1., calm * .85);
  // Letters lift off the cloth with a soft shadow
  float sh = smoothstep(.2, .9, tap(uv + vec2(-.011 / asp, .014)));
  c *= 1. - sh * (1. - ink) * uLetters * .16;
  gl_FragColor = vec4(c, 1.);
}`;

export class Cloth {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.Camera();
  private u: Record<string, THREE.IUniform>;
  private layers: { g: CanvasRenderingContext2D; tex: THREE.CanvasTexture; key: string }[] = [];
  private ptr = { x: 0.7, y: 0.5, sx: 0.7, sy: 0.5, v: 0 };
  private canvas: HTMLCanvasElement;
  private last = 0;
  still = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    for (let i = 0; i < 2; i++) {
      const c = document.createElement('canvas');
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
      this.layers.push({ g: c.getContext('2d')!, tex, key: '' });
    }
    this.u = {
      uA: { value: this.layers[0].tex }, uB: { value: this.layers[1].tex }, uRes: { value: new THREE.Vector2(1, 1) },
      uMix: { value: 0 }, uTime: { value: 0 }, uCount: { value: 34 }, uCalm: { value: 0 }, uLetters: { value: 1 }, uPortrait: { value: 0 }, uFlow: { value: 0 },
      uCa: { value: new THREE.Vector3() }, uCb: { value: new THREE.Vector3() }, uPtr: { value: new THREE.Vector2() }, uPtrV: { value: 0 },
    };
    const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, fragmentShader: frag, vertexShader, depthTest: false }));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.size();
    addEventListener('resize', () => this.size());
    addEventListener('pointermove', (e) => { this.ptr.x = e.clientX / innerWidth; this.ptr.y = 1 - e.clientY / innerHeight; this.ptr.v = 1; }, { passive: true });
  }

  private size() {
    const w = innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.r.setSize(w, h, false);
    this.u.uRes.value.set(w, h);
    this.u.uPortrait.value = w < h ? 1 : 0;
    this.u.uCount.value = w < h ? 44 : 34;
    for (const l of this.layers) {
      l.g.canvas.width = w > h ? 960 : 540;
      l.g.canvas.height = Math.round((l.g.canvas.width * h) / w);
      l.key = '';
      l.tex.dispose();
    }
  }

  draw(now: number, a: Scene & { key: string }, b: Scene & { key: string }, mix: number) {
    const dt = Math.min(0.1, (now - this.last) / 1000 || 0.016);
    this.last = now;
    const p = this.ptr, k = 1 - Math.exp(-dt * 5);
    p.sx += (p.x - p.sx) * k; p.sy += (p.y - p.sy) * k; p.v *= Math.exp(-dt * 0.9);
    this.u.uPtr.value.set(p.sx, p.sy);
    this.u.uPtrV.value += ((this.still ? 0 : p.v) - this.u.uPtrV.value) * k;
    this.u.uTime.value = this.still ? 4 : now / 1000;
    [a, b].forEach((s, i) => {
      const l = this.layers[i];
      if ((i ? mix <= 0 : mix >= 1) || (this.still && l.key === s.key)) return;
      const { width: w, height: h } = l.g.canvas;
      l.g.setTransform(1, 0, 0, 1, 0, 0);
      l.g.fillStyle = '#000'; l.g.fillRect(0, 0, w, h);
      s.paint(l.g, w, h, this.still ? 2 : now / 1000, { x: p.sx * 2 - 1, y: p.sy * 2 - 1 });
      l.tex.needsUpdate = true;
      l.key = s.key;
    });
    const t = mix * mix * (3 - 2 * mix), c1 = new THREE.Color(), c2 = new THREE.Color();
    for (const [u, f] of [['uCa', 'a'], ['uCb', 'b']] as const) {
      c1.setStyle(a.look[f], THREE.LinearSRGBColorSpace).lerp(c2.setStyle(b.look[f], THREE.LinearSRGBColorSpace), t);
      this.u[u].value.set(c1.r, c1.g, c1.b);
    }
    this.u.uMix.value = mix;
    this.u.uCalm.value = a.look.calm + (b.look.calm - a.look.calm) * t;
    this.u.uLetters.value = a.look.letters + (b.look.letters - a.look.letters) * t;
    this.u.uFlow.value = Math.sin(mix * Math.PI);
    this.r.render(this.scene, this.cam);
  }
}
