import { reducedMotion } from '../shared/content';

type Pt = [number, number];
type Shard = { img: HTMLCanvasElement; hx: number; hy: number; w: number; h: number; x: number; y: number; r: number; vx: number; vy: number; vr: number; loose: boolean; size: number };

/** Clip a convex polygon to the side of the bisector nearer to a than b. */
function clip(poly: Pt[], a: Pt, b: Pt): Pt[] {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1];
  const side = (p: Pt) => (p[0] - mx) * nx + (p[1] - my) * ny;
  const out: Pt[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp * sq < 0) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return out;
}

/** Text as a pane of glass. Hit it and it breaks along Voronoi cells; mend it and every piece flies home. */
export class Shatter {
  private g: CanvasRenderingContext2D;
  private shards: Shard[] = [];
  private mending = false;
  private raf = 0;
  private last = 0;
  private w = 0; private h = 0; private dpr = 1;
  private canvas: HTMLCanvasElement;
  private paint: (g: CanvasRenderingContext2D, w: number, h: number) => void;
  onChange: (broken: boolean) => void = () => undefined;

  constructor(canvas: HTMLCanvasElement, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
    this.canvas = canvas;
    this.paint = paint;
    this.g = canvas.getContext('2d')!;
    this.build();
    let width = innerWidth;
    addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; this.build(); } });
  }

  private build() {
    this.dpr = Math.min(devicePixelRatio, 2);
    this.w = this.canvas.clientWidth; this.h = this.canvas.clientHeight;
    this.canvas.width = this.w * this.dpr; this.canvas.height = this.h * this.dpr;
    const src = document.createElement('canvas');
    src.width = this.canvas.width; src.height = this.canvas.height;
    const s = src.getContext('2d')!;
    s.scale(this.dpr, this.dpr);
    this.paint(s, this.w, this.h);
    const cell = Math.max(34, Math.min(74, this.w / 19));
    const pts: Pt[] = [];
    for (let y = -cell / 2; y < this.h + cell; y += cell) for (let x = -cell / 2; x < this.w + cell; x += cell) pts.push([x + (Math.random() - 0.5) * cell * 1.15, y + (Math.random() - 0.5) * cell * 1.15]);
    this.shards = [];
    for (const a of pts) {
      const R = cell * 2.2;
      let poly: Pt[] = [[a[0] - R, a[1] - R], [a[0] + R, a[1] - R], [a[0] + R, a[1] + R], [a[0] - R, a[1] + R]];
      for (const b of pts) if (b !== a && Math.abs(b[0] - a[0]) < R * 2 && Math.abs(b[1] - a[1]) < R * 2) poly = clip(poly, a, b);
      if (poly.length < 3) continue;
      const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
      const x0 = Math.floor(Math.min(...xs)) - 1, y0 = Math.floor(Math.min(...ys)) - 1;
      const w = Math.ceil(Math.max(...xs)) + 1 - x0, h = Math.ceil(Math.max(...ys)) + 1 - y0;
      const img = document.createElement('canvas');
      img.width = w * this.dpr; img.height = h * this.dpr;
      const g = img.getContext('2d', { willReadFrequently: true })!;
      g.scale(this.dpr, this.dpr); g.translate(-x0, -y0);
      g.beginPath(); poly.forEach((p) => g.lineTo(p[0], p[1])); g.closePath(); g.clip();
      g.drawImage(src, 0, 0, this.w, this.h);
      const d = g.getImageData(0, 0, img.width, img.height).data;
      let ink = false;
      for (let i = 3; i < d.length; i += 28) if (d[i] > 20) { ink = true; break; }
      if (!ink) continue;
      const hx = x0 + w / 2, hy = y0 + h / 2;
      this.shards.push({ img, hx, hy, w, h, x: hx, y: hy, r: 0, vx: 0, vy: 0, vr: 0, loose: false, size: Math.min(w, h) });
    }
    this.source = src;
    this.draw();
    this.onChange(false);
  }
  private source!: HTMLCanvasElement;

  hit(cx: number, cy: number, force = 1) {
    this.mending = false;
    const R = Math.max(this.w * 0.2, 130) * (0.8 + force * 0.4);
    for (const s of this.shards) {
      const dx = s.x - cx, dy = s.y - cy, d = Math.hypot(dx, dy) || 1;
      if (d > R) continue;
      const k = (1 - d / R) * force;
      s.loose = true;
      s.vx += (dx / d) * k * 950 + (Math.random() - 0.5) * 220;
      s.vy += (dy / d) * k * 700 - 260 * Math.random() - 140;
      s.vr += (Math.random() - 0.5) * 11 * k;
    }
    this.onChange(true);
    this.run();
  }
  mend() { this.mending = true; this.run(); }
  get broken() { return this.shards.some((s) => s.loose); }

  private run() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.step); } }
  private step = (now: number) => {
    const dt = Math.min(0.032, (now - this.last) / 1000);
    this.last = now;
    let moving = false;
    const floor = this.h - 6;
    for (const s of this.shards) {
      if (!s.loose) continue;
      if (this.mending) {
        if (reducedMotion) { s.x = s.hx; s.y = s.hy; s.r = 0; }
        s.r = Math.atan2(Math.sin(s.r), Math.cos(s.r));
        s.vx += ((s.hx - s.x) * 120 - s.vx * 17) * dt; s.vy += ((s.hy - s.y) * 120 - s.vy * 17) * dt; s.vr += (-s.r * 120 - s.vr * 17) * dt;
        if (Math.abs(s.hx - s.x) + Math.abs(s.hy - s.y) < 0.4 && Math.abs(s.r) < 0.01) { Object.assign(s, { x: s.hx, y: s.hy, r: 0, vx: 0, vy: 0, vr: 0, loose: false }); continue; }
      } else {
        s.vy += 2100 * dt;
        if (s.y + s.size * 0.4 > floor) {
          s.y = floor - s.size * 0.4;
          if (s.vy > 0) s.vy *= -0.3;
          s.vx *= 0.8; s.vr *= 0.72;
          if (Math.abs(s.vy) < 40) s.vy = 0;
        }
        if (s.x < 10 || s.x > this.w - 10) { s.vx *= -0.6; s.x = Math.max(10, Math.min(this.w - 10, s.x)); }
      }
      s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt;
      if (Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vr) * 10 > 3 || this.mending) moving = true;
    }
    this.draw();
    if (!this.broken) { this.mending = false; this.onChange(false); }
    this.raf = moving && this.broken ? requestAnimationFrame(this.step) : 0;
  };

  private draw() {
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    if (!this.broken) { g.drawImage(this.source, 0, 0, this.w, this.h); return; }
    for (const pass of [false, true]) for (const s of this.shards) {
      if (s.loose !== pass) continue;
      const c = Math.cos(s.r) * this.dpr, n = Math.sin(s.r) * this.dpr;
      g.setTransform(c, n, -n, c, s.x * this.dpr, s.y * this.dpr);
      g.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
    }
  }
}
