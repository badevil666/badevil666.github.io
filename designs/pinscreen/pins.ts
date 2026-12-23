import * as THREE from 'three';

const TOUCH = matchMedia('(pointer: coarse)').matches;

/** Longest pin travel, in the same units as pin spacing (1). */
const TRAVEL = 11;

const heightGLSL = /* glsl */ `
uniform sampler2D uA, uB, uTouch;
uniform vec2 uGrid;
uniform float uMix, uTime, uTravel;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// Each pin crosses over at its own moment, sweeping left to right with a little scatter.
float heightAt(vec2 uv){
  float delay = uv.x * .42 + (1. - uv.y) * .16 + hash(floor(uv * uGrid)) * .12;
  float m = smoothstep(delay, delay + .3, uMix);
  float a = texture2D(uA, uv).r, b = texture2D(uB, uv).r;
  float h = mix(a, b, m);
  h += sin(m * 3.14159) * .1 * (1. - h);
  float t = texture2D(uTouch, uv).r;
  return max(0., mix(h, 1. - h * .55, t) - .012);
}`;

const vert = /* glsl */ `
${heightGLSL}
attribute vec2 aCell;
varying vec3 vN, vW;
varying float vH;
varying vec2 vUvPin;
void main(){
  vec2 uv = aCell;
  float h = heightAt(uv);
  vH = h; vUvPin = uv;
  vec3 p = position;                    // unit pin: tip at z=0, shaft reaching back
  float z = h * uTravel;
  vec3 c = vec3((uv - .5) * uGrid, 0.);
  p.z = p.z + z;
  vW = p + c;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
  if(h < .006) gl_Position = vec4(2., 2., 2., 1.); // flat pins are invisible: skip them entirely
}`;

const envGLSL = /* glsl */ `
// Studio lighting drawn by formula: two softboxes, a dark floor, and the coloured panel bouncing back.
vec3 studio(vec3 r, vec3 panel){
  vec3 c = mix(vec3(.16, .17, .2), vec3(.88, .9, .95), smoothstep(-.42, .5, r.y));
  c += vec3(1.25) * smoothstep(.12, .3, r.y) * smoothstep(.95, .55, r.y) * smoothstep(.75, .25, abs(r.x + .32));
  c += vec3(.6, .64, .7) * smoothstep(.45, .8, r.x) * smoothstep(-.5, .1, r.y);
  c = mix(c, panel, .5 * smoothstep(.5, -.3, r.z) + .05);
  return c;
}`;

const frag = /* glsl */ `
${heightGLSL}
${envGLSL}
uniform vec3 uPanel, uCamPos;
uniform sampler2D uPhoto;
uniform float uTint;
varying vec3 vN, vW;
varying float vH;
varying vec2 vUvPin;
void main(){
  if(vH < .006) discard;
  vec3 n = normalize(vN), v = normalize(uCamPos - vW), r = reflect(-v, n);
  vec3 c = studio(r, uPanel);
  vec4 ph = texture2D(uPhoto, vUvPin);
  float lit = .62 + .5 * clamp(c.g, 0., 1.2);
  c = mix(c, ph.rgb / max(ph.a, .01) * lit * 1.12, ph.a * uTint);
  // Neighbours taller than this point block its light
  vec2 px = 1. / uGrid;
  vec2 here = vW.xy / uGrid + .5;
  float z = vW.z / uTravel, occ = 0.;
  for(int i = 0; i < 8; i++){
    float a = float(i) * .785;
    occ += clamp((heightAt(here + vec2(cos(a), sin(a)) * px * 1.7) - z) * 3.2, 0., 1.);
  }
  float sh = 0.;
  for(int i = 1; i < 6; i++){
    float k = float(i) * 1.4;
    sh = max(sh, clamp((heightAt(here + vec2(-.62, .78) * px * k) - z - k * .085) * 5., 0., 1.));
  }
  c *= mix(1., .24, occ / 8.) * mix(1., .5, sh);
  c *= .78 + .42 * vH; // taller pins catch more light
  float f = pow(1. - max(dot(n, v), 0.), 4.);
  c += f * .22 * (1. - occ / 8.);
  c = mix(uPanel * .55, c, smoothstep(.006, .05, vH));
  gl_FragColor = vec4(pow(c, vec3(.92)), 1.);
}`;

const panelVert = /* glsl */ `
varying vec3 vW;
void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;

const panelFrag = /* glsl */ `
${heightGLSL}
uniform vec3 uPanel;
uniform float uHole;
varying vec3 vW;
void main(){
  vec2 uv = vW.xy / uGrid + .5;
  vec3 c = uPanel;
  // Perforations, offset row by row to match the pins
  vec2 g = vW.xy + uGrid * .5;
  float row = floor(g.y / .866);
  g.x += mod(row, 2.) * .5;
  vec2 f = vec2(fract(g.x) - .5, (fract(g.y / .866) - .5) * .866);
  float d = length(f), aa = fwidth(vW.x) * 1.2;
  c = mix(c, uPanel * .8, smoothstep(uHole + aa, uHole - aa, d) * .8);
  if(uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.){
    float sh = 0.;
    for(int i = 1; i < 12; i++){
      float k = float(i) * 1.25;
      sh = max(sh, clamp((heightAt(uv + vec2(-.62, .78) * k / uGrid) - k * .085) * 4., 0., 1.) * (1. - float(i) * .055));
    }
    c *= 1. - sh * .42;
  }
  gl_FragColor = vec4(c, 1.);
}`;

export type Painter = (g: CanvasRenderingContext2D, w: number, h: number, t: number, pointer: { x: number; y: number }) => void;

export class PinScreen {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(26, 1, 1, 1000);
  private canvas: HTMLCanvasElement;
  private mesh: THREE.InstancedMesh | null = null;
  private layers: { c: CanvasRenderingContext2D; tex: THREE.CanvasTexture; key: string }[] = [];
  private u: Record<string, THREE.IUniform>;
  private touch = new Float32Array(96 * 64);
  private touchTex: THREE.DataTexture;
  private p = { x: 0, y: 0, sx: 0, sy: 0, down: false, inside: false };
  private touched = -1e9;
  private ratio = Math.min(devicePixelRatio, 2);
  cols = 0; rows = 0;
  private last = 0;
  private slow = 0; private frames = 0; private density = 1;
  still = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.touchTex = new THREE.DataTexture(new Uint8Array(96 * 64), 96, 64, THREE.RedFormat);
    this.touchTex.minFilter = this.touchTex.magFilter = THREE.LinearFilter;
    for (let i = 0; i < 2; i++) {
      const el = document.createElement('canvas');
      const tex = new THREE.CanvasTexture(el);
      tex.colorSpace = THREE.NoColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      this.layers.push({ c: el.getContext('2d', { willReadFrequently: true })!, tex, key: '' });
    }
    this.u = {
      uA: { value: this.layers[0].tex }, uB: { value: this.layers[1].tex }, uTouch: { value: this.touchTex },
      uGrid: { value: new THREE.Vector2(1, 1) }, uMix: { value: 0 }, uTime: { value: 0 }, uTravel: { value: TRAVEL },
      uPanel: { value: new THREE.Vector3(1, .4, .1) }, uCamPos: { value: new THREE.Vector3() }, uHole: { value: .2 }, uPhoto: { value: null }, uTint: { value: 0 },
    };
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.ShaderMaterial({ vertexShader: panelVert, fragmentShader: panelFrag, uniforms: this.u }));
    this.scene.add(panel);
    this.build();
    // Phones fire resize whenever the address bar slides; only a real change is worth rebuilding every pin
    const box = () => `${innerWidth}x${canvas.clientHeight}`;
    let was = box();
    addEventListener('resize', () => { if (box() !== was) { was = box(); this.build(); } });
    const at = (x: number, y: number) => { this.p.x = (x / innerWidth) * 2 - 1; this.p.y = 1 - (y / canvas.clientHeight) * 2; this.p.inside = true; };
    const mouse = (e: PointerEvent) => e.pointerType !== 'touch';
    addEventListener('pointermove', (e) => { if (mouse(e)) at(e.clientX, e.clientY); }, { passive: true });
    addEventListener('pointerdown', (e) => { if (mouse(e)) this.p.down = true; });
    addEventListener('pointerup', () => { this.p.down = false; });
    // touchmove keeps reporting while the page scrolls; pointermove stops
    const finger = (e: TouchEvent) => {
      const first = !this.p.inside;
      at(e.touches[0].clientX, e.touches[0].clientY);
      if (first) { this.p.sx = this.p.x; this.p.sy = this.p.y; } // press where the finger lands, not on the way there
      this.p.down = true; this.touched = performance.now();
    };
    addEventListener('touchstart', finger, { passive: true });
    addEventListener('touchmove', finger, { passive: true });
    for (const type of ['touchend', 'touchcancel'] as const) addEventListener(type, () => { this.p.inside = this.p.down = false; this.touched = performance.now(); });
    document.documentElement.addEventListener('pointerleave', () => { this.p.inside = false; });
  }

  private build() {
    const w = innerWidth, h = this.canvas.clientHeight || innerHeight, aspect = w / h;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    const cols = Math.round((aspect > 1 ? 172 : 84) * this.density);
    // Slight overscan so the tilt never shows the edge of the grid
    this.cols = Math.round(cols * 1.06);
    const height = cols / aspect;
    this.rows = Math.round((height * 1.06) / .866);
    const gx = this.cols, gy = this.rows * .866;
    this.u.uGrid.value.set(gx, gy);
    const dist = height / 2 / Math.tan((this.cam.fov * Math.PI) / 360);
    this.cam.aspect = aspect;
    this.cam.userData.dist = dist;
    this.cam.far = dist * 3;
    this.cam.updateProjectionMatrix();

    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
    // Pin: shaft with a domed cap, tip at z = 0
    const r = .4, pts: THREE.Vector2[] = [];
    const caps = TOUCH ? 2 : 4; // a phone shows each pin about 4px wide, so fewer sides look the same
    for (let i = 0; i <= caps; i++) { const a = (i / caps) * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(.0001, Math.sin(a) * r), Math.cos(a) * .3 - .3)); }
    pts.push(new THREE.Vector2(r, -TRAVEL - 1));
    const geo = new THREE.LatheGeometry(pts.reverse(), TOUCH ? 6 : 10);
    geo.rotateX(Math.PI / 2);
    const n = this.cols * this.rows;
    const cell = new Float32Array(n * 2);
    for (let j = 0, k = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) {
      cell[k++] = (i + (j % 2 ? .01 : .5)) / this.cols;
      cell[k++] = (j + .5) / this.rows;
    }
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2));
    this.mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: this.u }), n);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);

    for (const l of this.layers) {
      l.c.canvas.width = this.cols * 3; l.c.canvas.height = Math.round(gy * 3); l.key = '';
      l.tex.dispose();
    }
  }

  private photoFor = '';
  /** Colour for the pin tips, painted in the same space as the heights. */
  photo(paint: Painter, amount: number) {
    this.u.uTint.value = amount;
    const size = `${this.cols}x${this.rows}`;
    if (this.photoFor === size) return;
    this.photoFor = size;
    const c = document.createElement('canvas');
    c.width = this.cols * 3; c.height = Math.round(this.rows * .866 * 3);
    paint(c.getContext('2d')!, c.width, c.height, 0, { x: 0, y: 0 });
    (this.u.uPhoto.value as THREE.Texture | null)?.dispose();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    this.u.uPhoto.value = t;
  }

  setPanel(rgb: [number, number, number]) { this.u.uPanel.value.set(...rgb); }

  /** Paint heights for the outgoing and incoming scene, then blend between them. */
  scenes(a: Painter, b: Painter, keyA: string, keyB: string, mix: number, t: number) {
    this.u.uMix.value = mix;
    const pointer = { x: this.p.sx, y: this.p.sy };
    ([[a, keyA], [b, keyB]] as const).forEach(([paint, key], i) => {
      const l = this.layers[i];
      const visible = i === 0 ? mix < 1 : mix > 0;
      if (!visible || (this.still && l.key === key)) return;
      const { width: w, height: h } = l.c.canvas;
      l.c.setTransform(1, 0, 0, 1, 0, 0);
      l.c.globalAlpha = 1; l.c.fillStyle = '#000'; l.c.fillRect(0, 0, w, h);
      // Painters work in units where the short visible side is 100
      paint(l.c, w, h, t, pointer);
      l.tex.needsUpdate = true;
      l.key = key;
    });
  }

  render(now: number) {
    const dt = Math.min(.1, (now - this.last) / 1000 || .016);
    this.last = now;
    const p = this.p, k = 1 - Math.exp(-dt * (p.inside ? (TOUCH ? 16 : 6) : 2));
    // Between touches the board tilts slowly, so the metal keeps catching light
    if (TOUCH && !p.inside && now - this.touched > 900) { p.x = Math.sin(now / 2400) * .6; p.y = Math.sin(now / 3300) * .4; }
    p.sx += (p.x - p.sx) * k; p.sy += (p.y - p.sy) * k;
    // A hand behind the board: pins under the pointer invert, then settle
    const W = 96, H = 64, out = this.touchTex.image.data as Uint8Array;
    const cx = (p.sx / 1.06) * .5 + .5, cy = (p.sy / 1.06) * .5 + .5;
    const aspect = this.cam.aspect, R = (p.down ? .17 : .085) * (aspect > 1 ? 1 : aspect * 1.6);
    const decay = Math.exp(-dt * 2.6);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const q = j * W + i;
      const dx = ((i + .5) / W - cx) * aspect, dy = (j + .5) / H - cy;
      const d = Math.sqrt(dx * dx + dy * dy) / R;
      const press = p.inside && !this.still ? Math.max(0, 1 - d * d) : 0;
      this.touch[q] = Math.max(this.touch[q] * decay, press);
      out[q] = this.touch[q] * 255;
    }
    this.touchTex.needsUpdate = true;
    const d = this.cam.userData.dist as number, tilt = this.still ? 0 : 1;
    this.cam.position.set(p.sx * d * .11 * tilt, p.sy * d * .09 * tilt - d * .05, d);
    this.cam.lookAt(0, 0, 0);
    this.u.uCamPos.value.copy(this.cam.position);
    this.renderer.render(this.scene, this.cam);

    this.frames++; if (dt > 1 / 42) this.slow++;
    if (this.frames > 70) {
      if (this.slow > 40 && this.ratio > 1.3) { this.ratio = Math.max(1.3, this.ratio * .8); this.build(); }
      else if (this.slow > 40 && this.density > .55) { this.density *= .82; this.build(); }
      this.frames = this.slow = 0;
    }
  }
}
