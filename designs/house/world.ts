import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import tomUrl from '../shared/tom-table.webp';
import flowerUrl from '../shared/hydrangea.webp';

/** Rooms sit in a line along -z. Wall i stands at wallZ(i), with an arch in the middle. */
const DEPTH = 11, HALF = 6, TALL = 5.6;
const wallZ = (i: number) => -4 - i * DEPTH;
const TERRACE = wallZ(5);

const TOUCH = matchMedia('(pointer: coarse)').matches;

type Tick = (t: number, pointer: THREE.Vector2) => void;
type Pose = { p: [number, number, number]; look: [number, number, number]; dusk: number };

/** Camera stops, one per page section. Portrait screens aim at the object and tilt down to leave room for copy. */
export function poses(portrait: boolean): Record<string, Pose> {
  const room = (i: number): Pose => ({
    p: [portrait ? 0.8 : 0, 1.75, wallZ(i) - 0.9],
    look: portrait ? [3, 0.35, wallZ(i) - 6.4] : [0, 1.95, wallZ(i) - 8],
    dusk: i * 0.09,
  });
  return {
    hero: { p: portrait ? [-0.72, 1.5, 6.3] : [0, 1.5, 5.25], look: portrait ? [-0.72, 1.85, -4] : [0, innerHeight <= 500 ? 2.25 : 1.72, -4], dusk: 0 },
    tally: room(0), decloud: room(1), localcctv: room(2), scribe: room(3), socials: room(4),
    about: { p: [0, 1.9, TERRACE - 0.8], look: [portrait ? 1 : -1.5, portrait ? 1 : 2.1, TERRACE - 14], dusk: 0.75 },
    skills: { p: [-1.2, 2.0, TERRACE - 2.4], look: [-3.4, portrait ? 1 : 2.3, TERRACE - 14], dusk: 0.85 },
    awards: { p: [portrait ? 1.4 : 0, 1.8, TERRACE - 2.2], look: [portrait ? 3.1 : 1.1, portrait ? 0.6 : 1.9, TERRACE - 9], dusk: 0.92 },
    contact: { p: [0, 2.1, TERRACE - 7.5], look: [0, portrait ? 1.8 : 2.5, TERRACE - 30], dusk: 1 },
  };
}

function canvas(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, colour = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

export class House {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(45, 1, 0.1, 900);
  private sun = new THREE.DirectionalLight('#fff1d6', 3.4);
  private hemi = new THREE.HemisphereLight('#bcdcff', '#d08a62', 1.5);
  private ticks: Tick[] = [];
  private pointer = new THREE.Vector2();
  private smooth = new THREE.Vector2();
  private skyU = { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uDusk: { value: 0 }, uTime: { value: 0 } };
  private plaster: THREE.Texture;
  private grit: THREE.Texture;
  private el: HTMLCanvasElement;
  private touched = -1e9;
  private slow = 0; private frames = 0; private ratio = Math.min(devicePixelRatio, 2); private last = 0;
  portrait = false;
  still = false;
  private tom!: THREE.Mesh;
  private eye = new THREE.PerspectiveCamera();
  private nameWide!: THREE.Mesh; private nameTall!: THREE.Mesh;

  constructor(el: HTMLCanvasElement) {
    this.el = el;
    this.renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    // Hand-trowelled plaster: broad overlapping strokes, used for tone and relief
    let seed = 7;
    const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
    const strokes = (lo: number, hi: number, n: number, alpha: number) => (g: CanvasRenderingContext2D) => {
      g.fillStyle = `rgb(${hi},${hi},${hi})`; g.fillRect(0, 0, 512, 512);
      g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const v = Math.round(lo + rnd() * (255 - lo)), x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.3, l = 30 + rnd() * 90;
        g.strokeStyle = `rgba(${v},${v},${v},${alpha})`; g.lineWidth = 5 + rnd() * 26;
        for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
          g.beginPath(); g.moveTo(x + ox, y + oy);
          g.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5, y + oy + Math.sin(a) * l * 0.5 + 16, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
        }
      }
    };
    this.plaster = canvas(512, 512, strokes(205, 240, 420, 0.16));
    this.grit = canvas(512, 512, strokes(70, 140, 700, 0.2), false);
    for (const t of [this.plaster, this.grit]) t.wrapS = t.wrapT = THREE.RepeatWrapping;

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(TOUCH ? 1024 : 2048);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    const sc = this.sun.shadow.camera;
    sc.left = -12; sc.right = 12; sc.top = 13; sc.bottom = -13; sc.near = 1; sc.far = 60;
    this.scene.add(this.sun, this.sun.target, this.hemi);

    this.sky();
    this.shell();
    this.courtyard();
    this.tally(); this.decloud(); this.cctv(); this.scribe(); this.socials(); this.terrace();
    this.size();
    // Phones fire resize whenever the address bar slides; only a real change is worth a rebuild
    let was = '';
    addEventListener('resize', () => { const is = `${innerWidth}x${this.el.clientHeight}`; if (is !== was) { was = is; this.size(); } });
    const at = (x: number, y: number) => { this.pointer.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2); this.touched = performance.now(); };
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') at(e.clientX, e.clientY); }, { passive: true });
    // touchmove keeps reporting while the page scrolls; pointermove stops
    for (const type of ['touchstart', 'touchmove'] as const) addEventListener(type, (e) => at(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  }

  private size() {
    const w = innerWidth, h = this.el.clientHeight || innerHeight;
    this.portrait = w < h;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.fov = this.portrait ? 62 : 45;
    this.cam.updateProjectionMatrix();
    this.nameWide.visible = !this.portrait; this.nameTall.visible = this.portrait;
    this.seat();
  }

  /**
   * The photo ends mid-table on the left and at the bottom, so it is sized from the opening shot:
   * those two edges always land just outside the screen, and his head just under the name.
   */
  private seat(sx = 0, sy = 0) {
    const { p, look } = poses(this.portrait).hero, D = this.portrait ? 2.1 : 3; // close enough that the floor never cuts into him
    const h = 2 * D * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)), w = h * this.cam.aspect;
    const LEFT = 45, FLOOR = 1500, HEAD = 365;
    const s = Math.min(((this.portrait ? 0.57 : innerHeight <= 500 ? 0.66 : 0.72) * h) / (FLOOR - HEAD), ((this.portrait ? 1 : 0.62) * w) / ((this.portrait ? 940 : 1086) - LEFT));
    const o = this.tom;
    // He moves with the pointer's sway, so the courtyard slides behind him and his edges stay put
    const eye = this.eye;
    eye.position.set(p[0] + sx * 0.22, p[1] + sy * 0.1, p[2]);
    eye.lookAt(look[0] + sx * 0.35, look[1] + sy * 0.16, look[2]);
    o.quaternion.copy(eye.quaternion);
    o.scale.setScalar(s);
    o.position.set(-w / 2 + (566 - LEFT) * s, -h / 2 + (FLOOR - 791) * s, -D).applyQuaternion(o.quaternion).add(eye.position);
  }

  // ---- materials and building blocks
  private mat(color: string, extra: THREE.MeshStandardMaterialParameters = {}) {
    return new THREE.MeshStandardMaterial({ color, map: this.plaster, bumpMap: this.grit, bumpScale: 1.4, roughness: 0.96, ...extra });
  }
  private smoothMat(color: string, roughness = 0.45, metalness = 0) { return new THREE.MeshStandardMaterial({ color, roughness, metalness }); }

  /** Texture scale in metres, whatever the shape of the box. */
  private worldUV(geo: THREE.BufferGeometry, scale = 0.28) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      uv.setXY(i, (ax > 0.7 ? p.getZ(i) : p.getX(i)) * scale, (ay > 0.7 ? p.getZ(i) : p.getY(i)) * scale);
    }
    return geo;
  }
  private add(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D = this.scene) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  private box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D) {
    return this.add(this.worldUV(new THREE.BoxGeometry(w, h, d)), mat, x, y, z, parent);
  }
  private archWall(z: number, mat: THREE.Material, width = HALF * 2 + 1, height = TALL, door = 1.15) {
    const s = new THREE.Shape();
    s.moveTo(-width / 2, 0); s.lineTo(-door, 0); s.lineTo(-door, 2.05);
    s.absarc(0, 2.05, door, Math.PI, 0, true);
    s.lineTo(door, 0); s.lineTo(width / 2, 0); s.lineTo(width / 2, height); s.lineTo(-width / 2, height); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 40 });
    return this.add(this.worldUV(g), mat, 0, 0, z - 0.5);
  }

  private sky() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 uTop, uLow; uniform float uDusk; varying vec3 vD;
        void main(){ vec3 d = normalize(vD); vec3 c = mix(uLow, uTop, pow(clamp(d.y * 1.6 + .04, 0., 1.), .62));
        float s = max(dot(d, normalize(vec3(.12, .1, -1.))), 0.);
        c += uDusk * (vec3(1., .5, .2) * pow(s, 10.) * .5 + vec3(1., .86, .55) * smoothstep(.9965, .9972, s) * 1.6);
        gl_FragColor = vec4(c, 1.);
#include <colorspace_fragment>
        }`,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), m);
    s.frustumCulled = false; s.renderOrder = -1;
    this.scene.add(s);
  }

  private shell() {
    const walls = ['#e2597a', '#efb02e', '#2450c8', '#1c7a5c', '#d98cc0', '#e8573a'];
    const floors = ['#c9724e', '#d99a55', '#8fa6dc', '#7fb39a', '#dcb0cf', '#e39a7b'];
    const tiles = canvas(256, 256, (g) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 232 + ((i * 7 + j * 13) % 5) * 5; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * 64 + 1, j * 64 + 1, 62, 62); }
      g.strokeStyle = 'rgba(60,20,10,.28)'; g.lineWidth = 2;
      for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
    });
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
    const floor = (color: string, z0: number, z1: number) => {
      const g = this.worldUV(new THREE.BoxGeometry(HALF * 2 + 1, 0.3, z0 - z1), 0.42);
      this.add(g, new THREE.MeshStandardMaterial({ color, map: tiles, roughness: 0.75 }), 0, -0.15, (z0 + z1) / 2);
    };
    floor(floors[0], 9, wallZ(0));
    // Each room's side walls and far wall share one colour; the far wall is the next wall in the row
    for (let i = 0; i < 6; i++) {
      this.archWall(wallZ(i), this.mat(walls[i]));
      const z0 = i ? wallZ(i - 1) - 0.5 : 9, z1 = wallZ(i) - 0.5;
      for (const x of [-1, 1]) {
        // Stepped tops, so the sun cuts a different shape in every room
        const drop = (i * 0.7 + (x > 0 ? 0.8 : 0)) % 1.9;
        this.box(0.5, TALL - drop, (z0 - z1) * 0.55, this.mat(walls[i]), x * (HALF + 0.25), (TALL - drop) / 2, z1 + (z0 - z1) * 0.275);
        this.box(0.5, TALL, (z0 - z1) * 0.45, this.mat(walls[i]), x * (HALF + 0.25), TALL / 2, z1 + (z0 - z1) * 0.775);
      }
      if (i) floor(floors[i], wallZ(i - 1), wallZ(i));
    }
  }

  private courtyard() {
    // The name, painted straight on the plaster
    const sign = (lines: string[], w: number, h: number, y: number) => {
      const W = 2048, H = Math.round((W * h) / w);
      const t = canvas(W, H, (g) => {
        g.fillStyle = '#fff3e2'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        lines.forEach((l, i) => {
          g.font = "800 200px 'Unbounded'";
          const m = g.measureText(l), wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, tall = m.actualBoundingBoxAscent;
          const row = H / lines.length;
          g.setTransform((W * 0.99) / wide, 0, 0, (row * 0.86) / tall, W * 0.005 + (m.actualBoundingBoxLeft * W * 0.99) / wide, row * (i + 0.93));
          g.fillText(l, 0, 0);
        });
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.95, bumpMap: this.grit, bumpScale: 1, emissive: '#fff3e2', emissiveMap: t, emissiveIntensity: 0.28 }));
      m.position.set(0, y, wallZ(0) + 0.012); m.receiveShadow = true;
      this.scene.add(m);
      return m;
    };
    this.nameWide = sign(['TOM CHERIAN'], 11.2, 1.55, 4.35);
    this.nameTall = sign(['TOM', 'CHERIAN'], 4.5, 1.9, 4.3);
    this.nameTall.position.x = -0.72;

    // Tom at his own table, straight from the photo. seat() places him.
    const tex = new THREE.TextureLoader().load(tomUrl);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    this.tom = new THREE.Mesh(new THREE.PlaneGeometry(1132, 1582), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.03, toneMapped: false }));
    this.tom.castShadow = true;
    this.tom.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
    this.scene.add(this.tom);

    // White hydrangeas in a pot, like the ones in the photo
    const pot = this.add(new THREE.CylinderGeometry(0.42, 0.3, 0.72, 40), this.mat('#8d959c'), 3.25, 0.36, -1.6);
    const leaf = this.smoothMat('#2e6b3f', 0.7);
    const ft = new THREE.TextureLoader().load(flowerUrl);
    ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8;
    const blooms = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8 * 255 / 290), new THREE.MeshBasicMaterial({ map: ft, transparent: true, alphaTest: 0.05, toneMapped: false }));
    blooms.position.set(-0.05, 1.06, 0.1); blooms.rotation.y = -0.3; blooms.castShadow = true;
    blooms.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: ft, alphaTest: 0.5 });
    pot.add(blooms);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const l = this.add(new THREE.SphereGeometry(0.27, 10, 8), leaf, Math.cos(a + 1) * 0.46, 0.52 + (i % 3) * 0.12, Math.sin(a + 1) * 0.46, pot);
      l.scale.set(1, 0.14, 0.5); l.rotation.set(0.3, -a, 0.6);
    }
  }

  private phone(w: number, h: number, body: string, screen?: THREE.Texture) {
    const g = new THREE.Group(), d = w * 0.09;
    this.add(new RoundedBoxGeometry(w, h, d, 5, d * 0.48), this.smoothMat(body, 0.3, 0.4), 0, 0, 0, g);
    const s = new THREE.Shape(), x = w * 0.46, y = h * 0.478, r = w * 0.09;
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    const geo = new THREE.ShapeGeometry(s, 8), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * x) + 0.5, p.getY(i) / (2 * y) + 0.5);
    const face = new THREE.Mesh(geo, screen ? new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }) : this.smoothMat('#0c1420', 0.12, 0.2));
    face.position.z = d / 2 + 0.002;
    g.add(face);
    return g;
  }

  private tally() {
    const z = wallZ(0) - 7.7;
    const ui = canvas(540, 1130, (g) => {
      g.fillStyle = '#fff8e8'; g.fillRect(0, 0, 540, 1130);
      g.fillStyle = '#2b160c'; g.font = "600 34px 'Figtree'"; g.fillText('Left this month', 44, 130);
      g.font = "800 104px 'Figtree'"; g.fillText('₹8,460', 40, 240);
      g.fillStyle = '#f0dcb4'; g.beginPath(); g.roundRect(44, 284, 452, 26, 13); g.fill();
      g.fillStyle = '#e2597a'; g.beginPath(); g.roundRect(44, 284, 290, 26, 13); g.fill();
      ([['Chai Point', '−₹240'], ['KSRTC bus', '−₹68'], ['Fish market', '−₹410'], ['Acme Labs', '+₹42,000'], ['Mobile bill', '−₹299'], ['Bookshop', '−₹550']] as const).forEach(([a, b], i) => {
        const y = 400 + i * 116;
        g.fillStyle = i === 0 ? '#efb02e' : '#ffffff'; g.beginPath(); g.roundRect(30, y - 40, 480, 100, 24); g.fill();
        g.fillStyle = '#2b160c'; g.font = "600 34px 'Figtree'"; g.textAlign = 'left'; g.fillText(a, 58, y + 22); g.font = "800 34px 'Figtree'"; g.textAlign = 'right'; g.fillText(b, 484, y + 22); g.textAlign = 'left';
      });
    });
    const p = this.phone(1.72, 3.6, '#2b160c', ui);
    p.position.set(3.0, 1.84, z - 0.6); p.rotation.set(-0.11, -0.42, 0);
    this.scene.add(p);
    // Coins, and one that keeps landing on the pile
    const face = canvas(256, 256, (g) => { g.fillStyle = '#ffd77a'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#a8690d'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke(); g.fillStyle = '#a8690d'; g.font = "800 150px 'Figtree'"; g.textAlign = 'center'; g.fillText('₹', 128, 180); });
    const gold = this.smoothMat('#f0b13a', 0.3, 0.55), capM = new THREE.MeshStandardMaterial({ map: face, roughness: 0.32, metalness: 0.45 });
    const coin = new THREE.CylinderGeometry(0.42, 0.42, 0.11, 48);
    const piles = [[1.62, 0.9, 7], [4.55, 1.3, 11], [2.3, 1.9, 3]];
    piles.forEach(([x, dz, n]) => { for (let i = 0; i < n; i++) this.add(coin, [gold, capM, capM], x + Math.sin(i * 2.1) * 0.035, 0.055 + i * 0.112, z + dz + Math.cos(i * 1.7) * 0.03).rotation.y = i; });
    const drop = this.add(coin, [gold, capM, capM], 1.62, 3, z + 0.9);
    this.ticks.push((t) => {
      const k = (t * 0.42) % 1, f = Math.min(1, k * 1.7), y = 0.84 + (1 - f * f) * 3.1;
      drop.position.y = y; drop.rotation.x = (1 - f) * 7; drop.visible = k < 0.96;
    });
  }

  private decloud() {
    const z = wallZ(1) - 7.7;
    const spots = [[1.75, 1.0, 1.1], [4.6, 1.7, 0.7], [2.3, 2.1, -1.9], [4.75, 0.8, -2.0]];
    const white = this.mat('#f4efe6');
    const nodes = spots.map(([x, h, dz], i) => {
      this.box(0.95, h, 0.95, white, x, h / 2, z + dz);
      return this.add(new RoundedBoxGeometry(0.66, 0.66, 0.66, 4, 0.06), this.smoothMat(['#ff8fae', '#ffc83d', '#7fd6ff', '#ff6a3d'][i], 0.35), x, h + 0.55, z + dz);
    });
    // One file in 48 pieces, always travelling between four peers
    const N = 48, chunk = new THREE.InstancedMesh(new RoundedBoxGeometry(0.15, 0.15, 0.15, 2, 0.02), this.smoothMat('#fff6e6', 0.4), N);
    chunk.castShadow = true; chunk.frustumCulled = false;
    this.scene.add(chunk);
    const o = new THREE.Object3D();
    this.ticks.push((t) => {
      nodes.forEach((n, i) => { n.rotation.y = t * 0.4 + i; n.rotation.x = Math.sin(t * 0.5 + i) * 0.25; });
      for (let i = 0; i < N; i++) {
        const a = nodes[i % 4].position, b = nodes[(i + 1 + (i >> 2) % 3) % 4].position;
        const raw = (t * 0.16 + i / N * 3.7) % 1, k = raw * raw * (3 - 2 * raw);
        o.position.lerpVectors(a, b, k);
        o.position.y += Math.sin(k * Math.PI) * (0.9 + (i % 5) * 0.16);
        o.rotation.set(t + i, t * 0.7 + i, 0);
        o.scale.setScalar(Math.min(1, Math.sin(raw * Math.PI) * 4));
        o.updateMatrix(); chunk.setMatrixAt(i, o.matrix);
      }
      chunk.instanceMatrix.needsUpdate = true;
    });
  }

  private cctv() {
    const z = wallZ(2) - 7.6, heads: THREE.Group[] = [];
    const lens = this.smoothMat('#0a0f14', 0.08, 0.3), ring = this.smoothMat('#d6dde0', 0.25, 0.8), pole = this.smoothMat('#22332d', 0.5, 0.4);
    const red = new THREE.MeshBasicMaterial({ color: '#ff3b2f', toneMapped: false });
    ([[1.7, 1.9, 1.5], [3.1, 1.25, 1.9], [4.7, 1.75, 1.3], [2.3, 2.9, -0.2], [3.75, 2.35, 0], [5.1, 3.2, -0.6], [1.6, 3.7, -2], [3.2, 3.6, -1.8], [4.5, 4.1, -2.3]] as const).forEach(([x, h, dz], i) => {
      this.add(new THREE.CylinderGeometry(0.035, 0.05, h, 12), pole, x, h / 2, z + dz);
      this.add(new THREE.CylinderGeometry(0.26, 0.3, 0.06, 28), pole, x, 0.03, z + dz);
      const head = this.phone(0.58, 1.02, ['#f4efe6', '#ffc83d', '#ff8fae'][i % 3]);
      const back = new THREE.Group(); // the camera side faces the visitor
      this.add(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 36), ring, 0, 0.2, 0.06, back).rotation.x = Math.PI / 2;
      this.add(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 36), lens, 0, 0.2, 0.065, back).rotation.x = Math.PI / 2;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), red); dot.position.set(0.18, 0.41, 0.035); back.add(dot);
      const glint = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshBasicMaterial({ color: '#fff' })); glint.position.set(-0.045, 0.25, 0.117); back.add(glint);
      head.add(back);
      head.position.set(x, h + 0.42, z + dz);
      this.scene.add(head); heads.push(head);
      this.ticks.push((t) => { dot.visible = Math.sin(t * 5 + i) > -0.3; });
    });
    const target = new THREE.Vector3(), probe = new THREE.Object3D();
    this.ticks.push((t, p) => {
      heads.forEach((h, i) => {
        target.set(p.x * 5.5 + Math.sin(t * 0.6 + i) * 0.25, 1.8 + p.y * 2.6, z + 4.6);
        probe.position.copy(h.position); probe.lookAt(target);
        h.quaternion.slerp(probe.quaternion, 0.05 + (i % 3) * 0.025);
      });
    });
  }

  private scribe() {
    const z = wallZ(3) - 6.8, cols: THREE.Mesh[] = [], N = 15;
    const tones = ['#fff1e4', '#7a2350', '#ffb347'];
    for (let i = 0; i < N; i++) {
      const g = new THREE.CapsuleGeometry(0.15, 1, 8, 24);
      cols.push(this.add(g, this.smoothMat(tones[i % 5 === 2 ? 2 : i % 2], 0.6), 1.25 + (i / (N - 1)) * 4.2, 2, z - Math.sin((i / (N - 1)) * Math.PI) * 1.7));
    }
    this.ticks.push((t) => cols.forEach((c, i) => {
      const e = 0.35 + 0.65 * Math.sin(((i + 0.5) / N) * Math.PI);
      const v = 0.12 + Math.abs(Math.sin(i * 0.9 + t * 1.9) * Math.sin(i * 0.37 - t * 1.25)) * e;
      c.scale.y = 0.3 + v * 2.5;
      c.position.y = 2.05;
    }));
  }

  private socials() {
    const z = wallZ(4) - 7.4;
    const heart = new THREE.Shape();
    heart.moveTo(0, -0.3); heart.bezierCurveTo(-0.52, 0.05, -0.28, 0.42, 0, 0.16); heart.bezierCurveTo(0.28, 0.42, 0.52, 0.05, 0, -0.3);
    const heartGeo = new THREE.ExtrudeGeometry(heart, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 24 });
    const tail = new THREE.ConeGeometry(0.16, 0.36, 4);
    const items: { g: THREE.Group; x: number; z: number; o: number; s: number }[] = [];
    const colors = ['#fff6ea', '#2450c8', '#efb02e', '#1c7a5c', '#fff6ea', '#d98cc0', '#fff6ea', '#2450c8', '#efb02e'];
    colors.forEach((c, i) => {
      const g = new THREE.Group(), m = this.smoothMat(c, 0.4), ink = this.smoothMat(c === '#fff6ea' ? '#e8573a' : '#fff6ea', 0.4);
      this.add(new RoundedBoxGeometry(1.3, 0.92, 0.24, 6, 0.12), m, 0, 0, 0, g);
      const t = this.add(tail, m, -0.32, -0.55, 0, g); t.rotation.set(Math.PI, 0.78, 0.25); t.scale.z = 0.7;
      if (i % 3 !== 1) this.add(heartGeo, ink, 0, 0, 0.09, g).scale.setScalar(0.95);
      else [0.18, 0, -0.18].forEach((y, k) => this.add(new RoundedBoxGeometry(k === 2 ? 0.5 : 0.86, 0.085, 0.05, 2, 0.02), ink, k === 2 ? -0.18 : 0, y, 0.13, g));
      this.scene.add(g);
      items.push({ g, x: 1.6 + ((i * 1.7) % 3.6), z: z + ((i * 1.3) % 3.4) - 1.6, o: i / colors.length, s: 0.68 + (i % 3) * 0.2 });
    });
    // Posts drift up and out over the wall, one after another
    this.ticks.push((t) => items.forEach(({ g, x, z: zz, o, s }, i) => {
      const k = (o + t * 0.035) % 1;
      g.position.set(x + Math.sin(t * 0.5 + i) * 0.16, 0.3 + k * 7.4, zz);
      g.rotation.set(Math.sin(t * 0.4 + i) * 0.1, -0.3 + Math.sin(t * 0.33 + i * 2) * 0.24, Math.sin(t * 0.6 + i) * 0.07);
      g.scale.setScalar(s * Math.min(1, k * 9));
    }));
  }

  private terrace() {
    const pale = this.mat('#f2b79a'), z0 = TERRACE - 0.5;
    this.box(HALF * 2 + 9, 0.3, 13, this.mat('#e6a07f'), 0, -0.15, z0 - 6.5);
    this.box(HALF * 2 + 9, 0.62, 0.45, pale, 0, 0.31, z0 - 12.8);
    // An arcade on the left frames the sea
    for (let i = 0; i < 3; i++) { const a = this.archWall(0, this.mat('#e2597a'), 3.9, 4.4, 1.05); a.rotation.y = Math.PI / 2; a.position.set(-7, 0, z0 - 2.3 - i * 3.9); }
    // Four prizes, four plinths
    const gold = this.smoothMat('#ffc647', 0.3, 0.05);
    [0.7, 1.35, 1.1, 2.1].forEach((h, i) => {
      const x = 1.55 + i * 1.12, z = z0 - 7.6;
      this.box(0.9, h, 0.9, this.mat(['#efb02e', '#2450c8', '#1c7a5c', '#e8573a'][i]), x, h / 2, z);
      const b = this.add(new THREE.SphereGeometry(0.31, 40, 28), gold, x, h + 0.31, z);
      this.ticks.push((t) => { b.position.y = h + 0.31 + Math.abs(Math.sin(t * 1.3 + i * 0.7)) * 0.3; });
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 800), new THREE.ShaderMaterial({
      uniforms: this.skyU,
      vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
      fragmentShader: `uniform vec3 uTop, uLow; uniform float uTime, uDusk; varying vec3 vP;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){ vec3 v = vP - cameraPosition; float d = length(v); vec3 r = v / d;
          float w = n(vP.xz * vec2(.32, 1.1) + uTime * vec2(.1, .55)) + .5 * n(vP.xz * vec2(1.1, 3.4) - uTime * .6);
          vec3 c = mix(uTop * vec3(.25, .42, .5), uLow, clamp(.12 + d / 420. + (w - .75) * .34, 0., 1.));
          float az = abs(r.x / max(-r.z, .01) - .12);
          c += vec3(1., .62, .3) * uDusk * smoothstep(.16, 0., az) * smoothstep(.74, 1.15, w) * 1.1;
          gl_FragColor = vec4(mix(c, uLow, smoothstep(150., 620., d)), 1.);
#include <colorspace_fragment>
        }`,
    }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, -4, TERRACE - 412);
    this.scene.add(sea);
  }

  render(now: number, a: Pose, b: Pose, k: number) {
    const t = this.still ? 3 : now / 1000, dt = Math.min(0.1, (now - this.last) / 1000 || 0.016);
    this.last = now;
    // With no finger on the glass, let the view drift so the rooms stay alive on a phone
    if (TOUCH && now - this.touched > 1600) this.pointer.set(Math.sin(now / 2600) * 0.6, Math.sin(now / 3700) * 0.35);
    const s = this.smooth.lerp(this.still ? new THREE.Vector2() : this.pointer, 1 - Math.exp(-dt * 3));
    const mix = (i: 0 | 1 | 2, f: 'p' | 'look') => a[f][i] + (b[f][i] - a[f][i]) * k;
    this.cam.position.set(mix(0, 'p') + s.x * 0.22, mix(1, 'p') + s.y * 0.1, mix(2, 'p'));
    // Step round the table on the way out of the courtyard
    const z = this.cam.position.z;
    this.cam.position.x += 1.25 * Math.exp(-(((z - 2.4) / 1.5) ** 2)) * (a.p[2] > 4 && k > 0 ? 1 : 0) * Math.min(1, k * 6);
    this.cam.lookAt(mix(0, 'look') + s.x * 0.35, mix(1, 'look') + s.y * 0.16, mix(2, 'look'));

    const dusk = a.dusk + (b.dusk - a.dusk) * k, late = Math.max(0, (dusk - 0.36) / 0.64);
    this.skyU.uTop.value.set('#0f58c4').lerp(new THREE.Color('#2c3c86'), late);
    this.skyU.uLow.value.set('#8cc8f5').lerp(new THREE.Color('#ff8a55'), late);
    this.skyU.uDusk.value = late; this.skyU.uTime.value = t;
    this.sun.color.set('#fff0d4').lerp(new THREE.Color('#ff9a5c'), late);
    this.sun.intensity = 3.5 - late * 0.9;
    this.hemi.color.set('#bcdcff').lerp(new THREE.Color('#ffb59a'), late);
    this.hemi.groundColor.set('#d08a62').lerp(new THREE.Color('#8a5a7a'), late);
    this.hemi.intensity = 1.55 + late * 1.35;
    // Sun comes from the right, matching the light on Tom's face, and swings seaward by evening
    const cz = z - 6;
    this.sun.position.set(9 + late * 3, 15 - late * 6, cz + 9 - late * 17);
    this.sun.target.position.set(0, 0, cz);

    if (a.p[2] > 4) this.seat(s.x, s.y);
    for (const f of this.ticks) f(t, s);
    this.renderer.render(this.scene, this.cam);

    this.frames++; if (dt > 1 / 42) this.slow++;
    if (this.frames > 60) {
      if (this.slow > 34 && this.ratio > 0.8) { this.ratio = Math.max(0.8, this.ratio * 0.8); this.size(); }
      this.frames = this.slow = 0;
    }
  }
}
