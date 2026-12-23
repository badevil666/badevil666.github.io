import '../shared/switcher';
import { initCases } from '../shared/case';
import { $, fillShared, reducedMotion, SKILLS } from '../shared/content';
import * as machines from './machines';
import { Shatter } from './shatter';

fillShared();
initCases();
machines.tally(); machines.decloud(); machines.cctv(); machines.scribe(); machines.socials(); machines.security();

/** Draw the name to fill the hero: two lines, stretched to the full width. */
const layout = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const pad = Math.max(20, w * 0.05), top = 84, foot = w < 900 ? 236 : 196;
  const room = h - top - foot, gap = room * 0.07, line = (room - gap) / 2;
  let y = top;
  return ['TOM', 'CHERIAN'].map((t) => {
    g.font = "400 100px 'Dela Gothic One'";
    const m = g.measureText(t);
    const wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const sx = (w - pad * 2) / wide;
    const sy = Math.min(line / tall, sx * (w < 900 ? 2.9 : 1.6));
    const X = Math.min(sx, sy * 1.75);
    const at = { t, x: pad + m.actualBoundingBoxLeft * X, y: y + m.actualBoundingBoxAscent * sy, sx: X, sy };
    y += sy * tall + gap;
    return at;
  });
};
const name = (fill: string) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  for (const l of layout(g, w, h)) {
    g.save(); g.translate(l.x, l.y); g.scale(l.sx, l.sy); g.fillStyle = fill;
    g.fillText(l.t, 0, 0); g.restore();
  }
};

/** What shows through the holes: the letters again, filled with the stack behind the work. */
function drawUnder() {
  const el = $('.under'), w = el.clientWidth, h = el.clientHeight, d = Math.min(devicePixelRatio, 2);
  const c = document.createElement('canvas');
  c.width = w * d; c.height = h * d;
  const g = c.getContext('2d')!;
  g.scale(d, d);
  name('#ff3a20')(g, w, h);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = '#ffbfd6';
  const words = SKILLS.map((s) => s[1]).join(', ').replaceAll(', ', '  ');
  const size = Math.max(13, w / 78);
  g.font = `700 ${size}px 'Work Sans'`;
  const run = `${words}  `.repeat(4);
  for (let y = size, i = 0; y < h; y += size * 1.45, i++) g.fillText(run, -((i * 173) % 900), y);
  el.replaceChildren(c);
  c.style.cssText = 'width:100%;height:100%';
}

async function hero() {
  await Promise.all([document.fonts.load("400 100px 'Dela Gothic One'", 'TOMCHERIAN'), document.fonts.load("700 20px 'Work Sans'")]).catch(() => undefined);
  const canvas = $<HTMLCanvasElement>('#glass'), mend = $<HTMLButtonElement>('#mend');
  drawUnder();
  const glass = new Shatter(canvas, name('#0d3b2c'));
  glass.onChange = (broken) => { mend.hidden = !broken; };
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; drawUnder(); } });
  let touched = false;
  canvas.addEventListener('pointerdown', (e) => {
    touched = true;
    const r = canvas.getBoundingClientRect();
    glass.hit(e.clientX - r.left, e.clientY - r.top);
  });
  mend.onclick = () => glass.mend();
  // One demonstration hit, so nobody has to guess that it breaks
  if (!reducedMotion) setTimeout(() => { if (!touched && scrollY < 50) glass.hit(canvas.clientWidth * 0.68, canvas.clientHeight * 0.52, 0.75); }, 1100);
}
hero();
