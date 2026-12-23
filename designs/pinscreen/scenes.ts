import tomUrl from '../shared/tom.png';
import type { Painter } from './pins';

type G = CanvasRenderingContext2D;
const gray = (v: number) => { const n = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${n},${n},${n})`; };

/** Where the picture sits: right side on wide screens, upper part on phones. s is its size. */
function stage(g: G, w: number, h: number) {
  const wide = w > h;
  const s = wide ? Math.min(h * 0.74, w * 0.46) : Math.min(w * 0.8, h * 0.42);
  g.translate(wide ? w * 0.715 : w * 0.5, wide ? h * 0.5 : h * 0.3);
  g.scale(s / 100, s / 100); // now drawing in a box from -50 to 50
}
function dome(g: G, x: number, y: number, r: number, top: number, base = 0) {
  const d = g.createRadialGradient(x, y, 0, x, y, r);
  for (let i = 0; i <= 6; i++) { const k = i / 6; d.addColorStop(k, gray(base + (top - base) * Math.sqrt(Math.max(0, 1 - k * k)))); }
  g.fillStyle = d; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
const disc = (g: G, x: number, y: number, r: number, v: number) => { g.fillStyle = gray(v); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const poly = (g: G, pts: number[], v: number) => { g.fillStyle = gray(v); g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };

const FACE = "900 100px 'Archivo'";
const type = (g: G) => { g.font = FACE; if ('fontStretch' in g) (g as unknown as { fontStretch: string }).fontStretch = 'expanded'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; };

// The cutout, plus a relief made from it: brightness becomes height, with a floor so dark hair stands off the board.
let tom: HTMLImageElement | null = null;
let relief: HTMLCanvasElement | null = null;
export async function loadPortrait() {
  const img = new Image();
  img.src = tomUrl;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, c.width, c.height), d = px.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] * 0.42 + d[i + 1] * 0.45 + d[i + 2] * 0.13) / 255;
    const tone = Math.pow(Math.max(0, Math.min(1, (lum - 0.04) / 0.72)), 0.8);
    d[i] = d[i + 1] = d[i + 2] = (0.18 + tone * 0.82) * 255;
  }
  g.putImageData(px, 0, 0);
  relief = c;
  tom = img;
}
/** Where the photo lands on the board: x, y and width. */
const place = (w: number, h: number, cover: boolean) => {
  const wide = w > h;
  const s = cover ? (wide ? h * 1.34 : w * 1.62) : (wide ? h * 1.32 : w * 1.75);
  const cx = cover ? (wide ? 0.63 : 0.5) : (wide ? 0.72 : 0.5), top = cover ? (wide ? 0.075 : 0.13) : (wide ? 0.1 : 0.09);
  return [w * cx - s * 0.53, h * top - s * 0.2, s] as const;
};
/** Baseline of the name on phones, as a share of the height; the portrait ends there too. */
const PHONE_BASE = 0.73;
/** With `gap`, pins around each letter drop flat, so the name reads clearly against the shirt. */
function letters(g: G, w: number, h: number, fill: string, gap = '') {
  type(g);
  g.lineJoin = 'round'; g.lineWidth = w > h ? 5 : 13; g.strokeStyle = gap;
  g.textAlign = 'left';
  g.fillStyle = fill;
  const wide = w > h, fit = (w * 0.88) / g.measureText('CHERIAN').width, cap = 69 * fit;
  const sy = wide ? Math.min(1.05, (h * 0.27) / cap) : 1.7, base = wide ? h * 0.925 : h * PHONE_BASE;
  g.setTransform(fit, 0, 0, fit * sy, w * 0.06, base);
  if (gap) g.strokeText('CHERIAN', 0, 0);
  const cherian = g.getTransform();
  g.setTransform(fit, 0, 0, fit * sy, w * 0.06, base - cap * sy * 1.13);
  if (gap) g.strokeText('TOM', 0, 0);
  g.fillText('TOM', 0, 0);
  g.setTransform(cherian);
  g.fillText('CHERIAN', 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
}
/** A magazine cover: the portrait with the name standing proud in front of it. */
export const cover: Painter = (g, w, h) => {
  if (relief) {
    const [x, y, s] = place(w, h, true);
    g.save(); g.beginPath(); g.rect(0, 0, w, w > h ? h : h * PHONE_BASE); g.clip();
    g.globalAlpha = 0.62; g.drawImage(relief, x, y, s, (s * relief.height) / relief.width);
    g.restore();
  }
  letters(g, w, h, gray(0.96), '#000');
};
/** Photo colour for the cover, with the letters punched out so they stay chrome. */
export const coverColour: Painter = (g, w, h) => {
  if (tom) { const [x, y, s] = place(w, h, true); g.drawImage(tom, x, y, s, (s * tom.height) / tom.width); }
  g.globalCompositeOperation = 'destination-out';
  letters(g, w, h, '#000');
  g.globalCompositeOperation = 'source-over';
};
export const portrait: Painter = (g, w, h) => {
  if (!relief) return;
  const [x, y, s] = place(w, h, false);
  g.drawImage(relief, x, y, s, (s * relief.height) / relief.width);
  const tall = w < h;
  const f = tall ? g.createLinearGradient(0, h * 0.42, 0, h * 0.54) : g.createLinearGradient(w * 0.5, 0, w * 0.42, 0);
  f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000');
  g.fillStyle = f;
  if (tall) g.fillRect(0, h * 0.42, w, h); else g.fillRect(0, 0, w * 0.5, h);
};

export const rupee: Painter = (g, w, h, t) => {
  stage(g, w, h);
  disc(g, 0, 0, 50, 0.3);
  // The rim fills like a budget being spent
  g.lineWidth = 7; g.strokeStyle = gray(0.48); g.beginPath(); g.arc(0, 0, 45, 0, 7); g.stroke();
  const p = (t * 0.09) % 1;
  g.strokeStyle = gray(0.95); g.beginPath(); g.arc(0, 0, 45, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); g.stroke();
  g.fillStyle = g.strokeStyle = gray(0.92);
  g.lineWidth = 8; g.lineCap = 'butt'; g.lineJoin = 'miter';
  g.beginPath(); g.moveTo(-20, -23); g.lineTo(21, -23); g.moveTo(-20, -8); g.lineTo(21, -8); g.stroke();
  g.beginPath(); g.moveTo(-20, -23); g.lineTo(-7, -23); g.bezierCurveTo(14, -23, 14, 7, -7, 7); g.lineTo(-17, 7); g.lineTo(12, 31); g.stroke();
};

export const network: Painter = (g, w, h, t) => {
  stage(g, w, h);
  const n: [number, number, number][] = [[-34, -32, 14], [35, -26, 12], [30, 34, 15], [-32, 30, 11]];
  const links = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  g.lineWidth = 3.4; g.strokeStyle = gray(0.3);
  links.forEach(([a, b]) => { g.beginPath(); g.moveTo(n[a][0], n[a][1]); g.lineTo(n[b][0], n[b][1]); g.stroke(); });
  links.forEach(([a, b], i) => {
    for (const o of [0, 0.5]) {
      const k = (t * 0.22 + i * 0.17 + o) % 1, dir = i % 2 ? k : 1 - k;
      dome(g, n[a][0] + (n[b][0] - n[a][0]) * dir, n[a][1] + (n[b][1] - n[a][1]) * dir, 4.2, 0.85, 0.3);
    }
  });
  n.forEach(([x, y, r], i) => { const s = r * (1 + 0.06 * Math.sin(t * 2 + i * 1.7)); disc(g, x, y, s + 3, 0.34); dome(g, x, y, s, 1, 0.55); });
};

export const lens: Painter = (g, w, h, t, p) => {
  stage(g, w, h);
  // Camera housing with a lens that watches the pointer
  g.fillStyle = gray(0.3); g.beginPath(); g.roundRect(-50, -36, 100, 76, 14); g.fill();
  g.beginPath(); g.roundRect(-20, -46, 40, 14, 5); g.fill();
  disc(g, 0, 2, 33, 0.95); disc(g, 0, 2, 27, 0.55); disc(g, 0, 2, 23, 0.12);
  const cx = Math.max(-1, Math.min(1, p.x - (w > h ? 0.43 : 0))) * 11, cy = 2 - Math.max(-1, Math.min(1, p.y)) * 9;
  dome(g, cx, cy, 11.5, 1, 0.45);
  disc(g, 40, -26, 4, Math.sin(t * 4) > 0 ? 0.95 : 0.4);
};

export const wave: Painter = (g, w, h, t) => {
  const wide = w > h;
  const x0 = wide ? w * 0.44 : w * 0.06, x1 = wide ? w * 0.97 : w * 0.94, cy = wide ? h * 0.5 : h * 0.3;
  const n = wide ? 15 : 13, step = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const env = Math.sin(((i + 0.5) / n) * Math.PI);
    const v = 0.14 + 0.86 * Math.abs(Math.sin(i * 0.9 + t * 1.9) * Math.sin(i * 0.37 - t * 1.25));
    const bh = env * v * (wide ? h * 0.72 : h * 0.4) + step;
    const bw = step * 0.62;
    const lg = g.createLinearGradient(0, cy - bh / 2, 0, cy + bh / 2);
    lg.addColorStop(0, gray(0.25)); lg.addColorStop(0.5, gray(0.35 + v * 0.65)); lg.addColorStop(1, gray(0.25));
    g.fillStyle = lg; g.beginPath(); g.roundRect(x0 + step * (i + 0.19), cy - bh / 2, bw, bh, bw / 2); g.fill();
  }
};

export const heart: Painter = (g, w, h, t) => {
  stage(g, w, h);
  g.fillStyle = gray(0.34); g.beginPath(); g.roundRect(-50, -44, 100, 74, 16); g.fill();
  poly(g, [-28, 28, -28, 49, -4, 28], 0.34);
  const beat = 1 + 0.1 * Math.pow(Math.max(0, Math.sin(t * 2.6)), 6);
  for (let i = 0; i < 7; i++) {
    const s = beat * (1 - i * 0.11);
    g.save(); g.translate(0, -5); g.scale(s, s);
    g.fillStyle = gray(0.55 + i * 0.075);
    g.beginPath(); g.moveTo(0, 25); g.bezierCurveTo(-44, -4, -24, -34, 0, -13); g.bezierCurveTo(24, -34, 44, -4, 0, 25); g.fill();
    g.restore();
  }
};

export const brackets: Painter = (g, w, h, t) => {
  stage(g, w, h);
  if (w > h) { g.translate(7, 0); g.scale(0.82, 0.82); }
  g.lineWidth = 11; g.lineJoin = 'miter'; g.strokeStyle = gray(0.85);
  g.beginPath(); g.moveTo(-26, -30); g.lineTo(-46, 0); g.lineTo(-26, 30); g.stroke();
  g.beginPath(); g.moveTo(26, -30); g.lineTo(46, 0); g.lineTo(26, 30); g.stroke();
  g.strokeStyle = gray(0.55 + 0.4 * Math.sin(t * 1.6)); g.beginPath(); g.moveTo(10, -38); g.lineTo(-10, 38); g.stroke();
};

export const podium: Painter = (g, w, h, t) => {
  stage(g, w, h);
  if (w < h) { g.translate(0, -12); g.scale(0.8, 0.72); }
  [22, 48, 38, 78].forEach((height, i) => {
    const x = -49 + i * 25.5;
    const lg = g.createLinearGradient(0, 44 - height, 0, 44);
    lg.addColorStop(0, gray(0.4 + height / 130)); lg.addColorStop(1, gray(0.26));
    g.fillStyle = lg; g.fillRect(x, 44 - height, 22, height);
    dome(g, x + 11, 44 - height - 10 - Math.abs(Math.sin(t * 1.4 + i * 0.7)) * 4, 7.5, 1, 0.4);
  });
};

export const mark: Painter = (g, w, h) => {
  stage(g, w, h);
  g.scale(0.205, 0.205); g.translate(-318, -388);
  poly(g, [276, 268, 468, 268, 388, 350, 394, 392], 0.2);
  poly(g, [97, 273, 205, 177, 567, 177, 465, 273], 0.92);
  poly(g, [290, 288, 390, 385, 390, 592, 290, 494], 0.7);
  poly(g, [392, 380, 463, 444, 463, 552, 416, 600, 392, 590], 0.4);
};
