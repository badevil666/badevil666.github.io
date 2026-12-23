const rot = (x: number, n: number) => (x >>> n) | (x << (32 - n));
const K: number[] = [], H0: number[] = [];
for (let n = 2; K.length < 64; n++) {
  let prime = true;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
  if (!prime) continue;
  const frac = (v: number) => ((v - Math.floor(v)) * 2 ** 32) | 0;
  if (H0.length < 8) H0.push(frac(Math.sqrt(n)));
  K.push(frac(Math.cbrt(n)));
}

/** SHA-256 in plain JS, so it also runs where crypto.subtle is unavailable (http on a LAN). */
export function sha256(text: string): string {
  const b = new TextEncoder().encode(text);
  const m = new Uint8Array(((b.length + 8) >> 6) * 64 + 64);
  m.set(b); m[b.length] = 0x80;
  new DataView(m.buffer).setUint32(m.length - 4, b.length * 8);
  const v = new DataView(m.buffer), h = [...H0], w = new Int32Array(64);
  for (let o = 0; o < m.length; o += 64) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = v.getInt32(o + i * 4);
      else {
        const x = w[i - 15], y = w[i - 2];
        w[i] = (w[i - 16] + (rot(x, 7) ^ rot(x, 18) ^ (x >>> 3)) + w[i - 7] + (rot(y, 17) ^ rot(y, 19) ^ (y >>> 10))) | 0;
      }
    }
    let [a, bb, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    [a, bb, c, d, e, f, g, hh].forEach((x, i) => { h[i] = (h[i] + x) | 0; });
  }
  return h.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
