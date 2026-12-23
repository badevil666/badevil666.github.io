import Lenis from 'lenis';
import '../shared/switcher';
import { initCases } from '../shared/case';
import { $, $$, fillShared, reducedMotion } from '../shared/content';
import * as scenes from '../pinscreen/scenes';
import { Cloth, type Scene } from './cloth';

fillShared();
const lenis = reducedMotion ? null : new Lenis({ lerp: 0.09, anchors: true });
let paused = false;
initCases({ onOpen: () => { paused = true; lenis?.stop(); }, onClose: () => { paused = false; lenis?.start(); } });

type Painter = Scene['paint'];
/** The name splits around Tom's head on wide screens and stacks above him on phones. */
const name: Painter = (g, w, h) => {
  g.fillStyle = '#fff';
  g.font = "400 100px 'Bowlby One'";
  const word = (t: string, x: number, y: number, width: number, height: number) => {
    const m = g.measureText(t);
    g.setTransform(width / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft), 0, 0, height / m.actualBoundingBoxAscent, x, y + height);
    g.fillText(t, m.actualBoundingBoxLeft, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
  };
  if (w > h) { word('TOM', w * 0.035, h * 0.2, w * 0.25, h * 0.36); word('CHERIAN', w * 0.475, h * 0.2, w * 0.49, h * 0.36); }
  else { word('TOM', w * 0.06, h * 0.1, w * 0.88, h * 0.12); word('CHERIAN', w * 0.06, h * 0.235, w * 0.88, h * 0.09); }
};
const none: Painter = () => undefined;
const S = (paint: Painter, a: string, b: string, calm = 1, letters = 0): Scene => ({ paint, look: { a, b, calm, letters } });
// Hero colours are sampled from the shirt
const SCENE: Record<string, Scene> = {
  hero: S(name, '#e9dccb', '#74432f', 0, 1),
  about: S(none, '#1d4a36', '#e9dccb'),
  tally: S(scenes.rupee, '#f0b429', '#5b2a1c'),
  decloud: S(scenes.network, '#123c8c', '#f4c9d6'),
  localcctv: S(scenes.lens, '#b5301f', '#ffe3c2'),
  scribe: S(scenes.wave, '#f3c3d3', '#7a1f3d'),
  socials: S(scenes.heart, '#7cc4a4', '#143d33'),
  skills: S(scenes.brackets, '#e9dccb', '#1d4a36'),
  awards: S(scenes.podium, '#5b2a1c', '#f0b429'),
  contact: S(none, '#74432f', '#e9dccb', 0),
};
const sections = $$('main section');
const inners = sections.map((s) => $('.in', s));
let edges: number[] = [];
const measure = () => { edges = sections.map((s) => s.offsetTop); };
measure();
new ResizeObserver(measure).observe($('main'));

async function start() {
  await document.fonts.load("400 100px 'Bowlby One'", 'TOMCHERIAN').catch(() => undefined);
  let cloth: Cloth;
  try { cloth = new Cloth($<HTMLCanvasElement>('#cloth')); } catch { $('h1').classList.remove('sr'); return; }
  cloth.still = reducedMotion;
  const tom = $('#tom');
  let mx = 0, tx = 0;
  addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - 0.5; }, { passive: true });
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    lenis?.raf(now);
    if (paused) return;
    let i = 0;
    while (i < edges.length - 1 && scrollY > edges[i + 1] - innerHeight * 0.1) i++;
    const j = Math.min(i + 1, edges.length - 1);
    const mix = i === j ? 0 : Math.max(0, Math.min(1, (scrollY - (edges[j] - innerHeight * 0.98)) / (innerHeight * 0.88)));
    const A = sections[i].id, B = sections[j].id;
    cloth.draw(now, { ...SCENE[A], key: A }, { ...SCENE[B], key: B }, mix);
    // Copy fades as it leaves, so it never slides under the header
    for (const k of [i, j]) inners[k].style.opacity = String(Math.max(0, 1 + Math.min(0, inners[k].getBoundingClientRect().top) / (innerHeight * 0.32)));
    mx += (tx - mx) * 0.06;
    const p = Math.min(1.4, scrollY / innerHeight);
    if (p < 1.35 && !reducedMotion) tom.style.transform = `translate3d(${mx * -26}px, ${-p * p * 8}vh, 0) scale(${1 + p * 0.12})`;
  };
  requestAnimationFrame(frame);
}
start();
