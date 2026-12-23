import Lenis from 'lenis';
import '../shared/switcher';
import { initCases } from '../shared/case';
import { $, $$, fillShared, reducedMotion } from '../shared/content';
import { PinScreen, type Painter } from './pins';
import * as scenes from './scenes';

fillShared();
const lenis = reducedMotion ? null : new Lenis({ lerp: 0.1, anchors: true });
let paused = false;
initCases({ onOpen: () => { paused = true; lenis?.stop(); }, onClose: () => { paused = false; lenis?.start(); } });

const PAINT: Record<string, Painter> = {
  hero: scenes.cover, about: scenes.portrait, tally: scenes.rupee, decloud: scenes.network, localcctv: scenes.lens,
  scribe: scenes.wave, socials: scenes.heart, skills: scenes.brackets, awards: scenes.podium, contact: scenes.mark,
};
const blank: Painter = () => undefined;
const sections = $$('main section');
const rgb = sections.map((s) => [1, 3, 5].map((i) => parseInt(s.dataset.panel!.slice(i, i + 2), 16) / 255) as [number, number, number]);
const inners = sections.map((s) => $('.in', s));
let edges: number[] = [];
const measure = () => { edges = sections.map((s) => s.offsetTop); };
measure();
new ResizeObserver(measure).observe($('main'));

async function start() {
  await Promise.all([document.fonts.load("900 100px 'Archivo'").catch(() => undefined), scenes.loadPortrait().catch(() => undefined)]);
  let pins: PinScreen;
  try {
    pins = new PinScreen($<HTMLCanvasElement>('#pins'));
  } catch {
    $('#hero h1').classList.remove('sr'); // no WebGL: show the name as text
    return;
  }
  pins.still = reducedMotion;
  const t0 = performance.now();
  const count = $('#pin-count');
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    lenis?.raf(now);
    if (paused) return;
    // Scenes change while one section's text hands over to the next
    let i = 0;
    while (i < edges.length - 1 && scrollY > edges[i + 1] - innerHeight * 0.12) i++;
    const j = Math.min(i + 1, sections.length - 1);
    const boundary = edges[j];
    let mix = i === j ? 0 : Math.max(0, Math.min(1, (scrollY - (boundary - innerHeight * 0.98)) / (innerHeight * 0.86)));
    let from = PAINT[sections[i].id], to = PAINT[sections[j].id];
    let keyA = sections[i].id, keyB = sections[j].id;
    const t = reducedMotion ? 2 : now / 1000;
    const c = rgb[i].map((v, k) => v + (rgb[j][k] - v) * (mix * mix * (3 - 2 * mix))) as [number, number, number];
    // First load: the name rises out of a flat board
    const intro = reducedMotion ? 1 : (now - t0) / 1900;
    if (intro < 1 && i === 0 && mix === 0) { to = from; keyB = keyA; from = blank; keyA = 'blank'; mix = Math.max(0, intro); }
    // Copy fades as it leaves, so it never slides under the fixed header
    inners[i].style.opacity = String(Math.max(0, 1 + Math.min(0, inners[i].getBoundingClientRect().top) / (innerHeight * 0.3)));
    if (j !== i) inners[j].style.opacity = '1';
    pins.photo(scenes.coverColour, i === 0 ? 1 - Math.min(1, (intro < 1 ? 0 : mix) * 1.5) : 0);
    pins.setPanel(c);
    pins.scenes(from, to, keyA, keyB, mix, t);
    pins.render(now);
    document.body.classList.toggle('on-dark', sections[scrollY > boundary - innerHeight * 0.5 ? j : i].classList.contains('light'));
    const n = (Math.round((pins.cols * pins.rows) / 100) * 100).toLocaleString('en-IN');
    if (count.textContent !== n) count.textContent = n;
  };
  requestAnimationFrame(frame);
}
start();
