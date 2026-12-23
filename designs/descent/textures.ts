import * as THREE from 'three';

/** Tileable 3D noise: inverted cellular noise in three octaves, which billows the way cumulus does. */
export function noiseTexture(size = 48): THREE.Data3DTexture {
  const data = new Uint8Array(size ** 3);
  const octaves = [4, 8, 16].map((cells, k) => {
    const pts = new Float32Array(cells ** 3 * 3);
    let seed = 1337 + k * 977;
    for (let i = 0; i < pts.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      pts[i] = seed / 4294967296;
    }
    return { cells, pts, amp: [0.6, 0.27, 0.13][k] };
  });
  const cellular = (o: (typeof octaves)[0], x: number, y: number, z: number) => {
    const n = o.cells;
    const px = x * n, py = y * n, pz = z * n;
    const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
    let best = 9;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
      const i = (((ix + a + n) % n) + ((iy + b + n) % n) * n + ((iz + c + n) % n) * n * n) * 3;
      const dx = ix + a + o.pts[i] - px, dy = iy + b + o.pts[i + 1] - py, dz = iz + c + o.pts[i + 2] - pz;
      best = Math.min(best, dx * dx + dy * dy + dz * dz);
    }
    return 1 - Math.min(1, Math.sqrt(best));
  };
  let i = 0;
  for (let z = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0;
    for (const o of octaves) v += cellular(o, x / size, y / size, z / size) * o.amp;
    data[i++] = Math.max(0, Math.min(255, (v - 0.22) * 1.65 * 255));
  }
  const t = new THREE.Data3DTexture(data, size, size, size);
  t.format = THREE.RedFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** The name, softened so the shader can treat brightness as cloud thickness. */
export function textTexture(lines: string[], font: string, aspect: number): THREE.DataTexture {
  const w = 768, h = Math.round(w / aspect);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  if ('letterSpacing' in g) g.letterSpacing = '22px';
  let size = 400;
  g.font = `800 ${size}px ${font}`;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  size = Math.min((size * w * 0.92) / widest, (h * 1.16) / lines.length);
  g.font = `800 ${size}px ${font}`;
  if ('letterSpacing' in g) g.letterSpacing = `${size * 0.055}px`;
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const lh = size * 0.84;
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + size * 0.36 + (i - (lines.length - 1) / 2) * lh));
  const src = g.getImageData(0, 0, w, h).data;
  let a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = src[i * 4] / 255;
  const r = Math.max(2, Math.round(size * 0.024));
  for (let pass = 0; pass < 2; pass++) {
    for (const [step, len, lines2, stride] of [[1, w, h, w], [w, h, w, 1]]) {
      const b = new Float32Array(w * h);
      for (let l = 0; l < lines2; l++) {
        let sum = 0;
        const o = l * stride;
        for (let k = -r; k < len; k++) {
          if (k + r < len) sum += a[o + (k + r) * step];
          if (k - r - 1 >= 0) sum -= a[o + (k - r - 1) * step];
          if (k >= 0) b[o + k * step] = sum / (2 * r + 1);
        }
      }
      a = b;
    }
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[(h - 1 - y) * w + x] = Math.min(255, a[y * w + x] * 255);
  const t = new THREE.DataTexture(out, w, h, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** Shoreline: coconut palms, undergrowth, a few tiled-roof houses. Red is silhouette, green is lit windows. */
export function shoreTexture(): THREE.CanvasTexture {
  const W = 4096, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  let s = 42;
  const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.fillStyle = g.strokeStyle = '#f00';
  g.lineCap = 'round';

  // How tall the bank grows: open water in the middle, dense at both sides
  const bank = (x: number) => {
    const u = Math.abs(x / W - 0.53) * 2;
    return Math.min(1, Math.max(0, (u - 0.06) / 0.42));
  };
  g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += 5) {
    const b = bank(x);
    g.lineTo(x, H - 5 - b * 62 - rnd() * 9 * (0.3 + b) - Math.sin(x * 0.021) * 9 * b - Math.sin(x * 0.057) * 7 * b);
  }
  g.lineTo(W, H); g.fill();

  const palm = (x: number, height: number, lean: number) => {
    const base = H - 6 - bank(x) * 45;
    const tx = x + lean, ty = base - height;
    const thick = 3 + height * 0.012;
    g.lineWidth = thick;
    g.beginPath(); g.moveTo(x, base + 40);
    g.bezierCurveTo(x + lean * 0.1, base - height * 0.4, x + lean * 0.75, base - height * 0.7, tx, ty); g.stroke();
    const n = 15, L = 44 + height * 0.14;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 1.12 + (i / (n - 1)) * Math.PI * 1.24 + (rnd() - 0.5) * 0.22;
      const len = L * (0.8 + rnd() * 0.35);
      const mx = tx + Math.cos(a) * len * 0.6, my = ty + Math.sin(a) * len * 0.62;
      const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * 0.55 + len * 0.58;
      g.lineWidth = 2; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(mx, my, ex, ey); g.stroke();
      g.lineWidth = 1.5;
      for (let k = 0.14; k < 1; k += 0.055) {
        const q = 1 - k;
        const bx = q * q * tx + 2 * q * k * mx + k * k * ex, by = q * q * ty + 2 * q * k * my + k * k * ey;
        const ll = len * 0.27 * Math.sin(Math.PI * Math.min(1, k * 0.8 + 0.2)) + 3;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * ll * 0.45 - 2, by + ll); g.stroke();
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * ll * 0.45 + 3, by + ll * 0.9); g.stroke();
      }
    }
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(tx - 7 + i * 4.5, ty + 5 + (i % 2) * 4, 4, 0, 7); g.fill(); }
  };
  for (let i = 0; i < 58; i++) {
    const x = rnd() * W, b = bank(x);
    if (b < 0.16) continue;
    palm(x, (120 + rnd() * 215) * (0.45 + b * 0.62), (rnd() - 0.5) * 60 - (x / W > 0.53 ? 26 : -26));
  }
  const lit: [number, number, number, number][] = [];
  for (const hx of [0.2, 0.335, 0.7, 0.83]) {
    const x = hx * W, y = H - 12 - bank(x) * 46, w = 92, h = 34;
    g.fillStyle = '#f00';
    g.fillRect(x - w / 2, y - h, w, h + 50);
    g.beginPath(); g.moveTo(x - w * 0.66, y - h + 3); g.lineTo(x - w * 0.3, y - h - 34); g.lineTo(x + w * 0.3, y - h - 34); g.lineTo(x + w * 0.66, y - h + 3); g.fill();
    lit.push([x - 27, y - 24, 11, 14], [x + 13, y - 24, 11, 14]);
  }
  g.fillStyle = '#ff0';
  lit.forEach((r) => g.fillRect(...r));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}
