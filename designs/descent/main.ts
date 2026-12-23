import Lenis from 'lenis';
import '../shared/switcher';
import { initCases } from '../shared/case';
import { $, $$, fillShared, reducedMotion } from '../shared/content';
import { KEYS, Sky } from './sky';

fillShared();
const lenis = reducedMotion ? null : new Lenis({ lerp: 0.085, anchors: true });
let paused = false;
initCases({ onOpen: () => { paused = true; lenis?.stop(); }, onClose: () => { paused = false; lenis?.start(); } });

const sections = $$('main section');
const alts = sections.map((s) => Number(s.dataset.alt));
let centers: number[] = [];
const measure = () => { centers = sections.map((s) => s.offsetTop + s.offsetHeight / 2); };
measure();
new ResizeObserver(measure).observe($('main'));

const altOut = $('#alt-now');
const altLinks = $$<HTMLAnchorElement>('.alt a');

// --- small scene objects -------------------------------------------------
const chunks = $('#chunks');
chunks.innerHTML = '<i></i>'.repeat(36);
const chunkEls = $$('i', chunks);
const chunkSec = $('#decloud');
/** Chunks sit packed as one file, then part into four peers as the section passes. */
function drawChunks() {
  const r = chunkSec.getBoundingClientRect();
  const p = Math.max(0, Math.min(1, (innerHeight * 0.62 - (r.top + r.height / 2) + innerHeight * 0.1) / (innerHeight * 0.5)));
  const e = p * p * (3 - 2 * p);
  chunkEls.forEach((el, i) => {
    const x = (i % 6) - 2.5, y = Math.floor(i / 6) - 2.5;
    const peer = (i * 7 + Math.floor(i / 6)) % 4;
    const slot = Math.floor(i / 4);
    const px = (peer % 2 ? 1 : -1) * 2.35 + ((slot % 3) - 1), py = (peer > 1 ? 1 : -1) * 2.35 + (Math.floor(slot / 3) - 1);
    el.style.translate = `${(x + (px - x) * e) * 112}% ${(y + (py - y) * e) * 112}%`;
  });
}

const barsEl = $('#bars');
barsEl.innerHTML = '<i></i>'.repeat(38);
const bars = $$('i', barsEl);
const LINE = 'Remind me to call the bank on Monday, and pick up rice on the way home.';
const said = $('#said');
said.textContent = LINE;
function drawVoice(t: number) {
  const cycle = (t / 1000) % 9;
  const n = Math.min(LINE.length, Math.floor(Math.max(0, cycle - 0.8) * 16));
  const text = LINE.slice(0, n);
  if (said.textContent !== text) said.textContent = text;
  const speaking = cycle > 0.4 && cycle < 5.4 ? 1 : 0.08;
  bars.forEach((b, i) => {
    const s = t / 1000;
    const v = Math.abs(Math.sin(i * 0.55 + s * 5.1) * Math.sin(i * 0.21 - s * 3.3) * Math.sin(s * 2.2 + i * 0.07));
    b.style.transform = `scaleY(${0.05 + v * speaking * 0.95})`;
  });
}

const near = (el: Element) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

// --- frame ----------------------------------------------------------------
async function start() {
  await document.fonts.load('800 100px "Rethink Sans"').catch(() => undefined);
  let sky: Sky | null = null;
  try {
    sky = new Sky($<HTMLCanvasElement>('#sky'), '"Rethink Sans", sans-serif');
    sky.ambient = !reducedMotion;
  } catch {
    document.documentElement.classList.add('no-gl'); // static gradient and a visible h1 take over
    $('#hero h1').classList.remove('sr');
  }
  let lastAlt = '';
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    lenis?.raf(now);
    if (paused) return;
    const mid = scrollY + innerHeight / 2;
    let i = 0;
    while (i < centers.length - 2 && mid > centers[i + 1]) i++;
    const raw = Math.max(0, Math.min(1, (mid - centers[i]) / (centers[i + 1] - centers[i])));
    const t = raw * raw * (3 - 2 * raw);
    sky?.set(KEYS[sections[i].id], KEYS[sections[i + 1].id], t);
    sky?.render(now);

    const alt = `${Math.round(alts[i] + (alts[i + 1] - alts[i]) * t).toLocaleString('en-IN')} m`;
    if (alt !== lastAlt) {
      altOut.textContent = lastAlt = alt;
      const here = sections[raw > 0.5 ? i + 1 : i].id;
      document.body.classList.toggle('top', here === 'hero');
      document.body.classList.toggle('below', !sections[raw > 0.55 ? i + 1 : i].classList.contains('ink'));
      altLinks.forEach((a) => (a.hash === `#${here}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    } else if (alt === '0 m') {
      const here = sections[raw > 0.5 ? i + 1 : i].id;
      altLinks.forEach((a) => (a.hash === `#${here}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    }
    if (near(chunkSec)) drawChunks();
    if (!reducedMotion) {
      if (near(barsEl)) drawVoice(now);
      const a = $('#awards').getBoundingClientRect();
      if (a.top < innerHeight && a.bottom > 0) {
        const p = Math.max(0, Math.min(1, (innerHeight - a.top) / (a.height * 0.85) - 0.25));
        document.documentElement.style.setProperty('--draw', String(Math.max(0, 1 - p * 1.5)));
      }
    }
  };
  requestAnimationFrame(frame);
}
start();
