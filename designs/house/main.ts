import Lenis from 'lenis';
import '../shared/switcher';
import { initCases } from '../shared/case';
import { $, $$, fillShared, reducedMotion } from '../shared/content';
import { House, poses } from './world';

fillShared();
const lenis = reducedMotion ? null : new Lenis({ lerp: 0.075, anchors: true });
let paused = false;
initCases({ onOpen: () => { paused = true; lenis?.stop(); }, onClose: () => { paused = false; lenis?.start(); } });

const sections = $$('main section');
const inners = sections.map((s) => $('.in', s));
let edges: number[] = [];
const measure = () => { edges = sections.map((s) => s.offsetTop); };
measure();
new ResizeObserver(measure).observe($('main'));

async function start() {
  await Promise.all([document.fonts.load("800 100px 'Unbounded'", 'TOMCHERIAN'), document.fonts.load("800 34px 'Figtree'"), document.fonts.load("600 34px 'Figtree'")]).catch(() => undefined);
  let house: House;
  try { house = new House($<HTMLCanvasElement>('#house')); } catch (e) { console.error(e); $('h1').classList.remove('sr'); return; }
  house.still = reducedMotion;
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    lenis?.raf(now);
    if (paused) return;
    const vh = innerHeight, P = poses(house.portrait);
    let i = 0;
    while (i < edges.length - 1 && scrollY >= edges[i + 1]) i++;
    const j = Math.min(i + 1, edges.length - 1);
    // Hold still while a section is being read, then walk to the next one
    const raw = i === j ? 0 : clamp((scrollY - edges[i] - vh * 0.35) / (edges[j] - edges[i] - vh * 0.35));
    const k = raw * raw * (3 - 2 * raw);
    house.render(now, P[sections[i].id], P[sections[j].id], k);
    inners.forEach((el, n) => {
      const o = n === i ? 1 - clamp(raw * 3.2) : n === j ? clamp((raw - 0.72) * 3.6) : 0;
      el.style.opacity = String(o);
      el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
    });
    const here = sections[raw > 0.6 ? j : i];
    document.body.classList.toggle('ink', here.classList.contains('dark'));
  };
  requestAnimationFrame(frame);
}
start();
