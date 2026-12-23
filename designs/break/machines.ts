import { $, reducedMotion } from '../shared/content';
import { parseSms } from './sms';
import { sha256 } from './sha256';

export function tally() {
  const samples: [string, string][] = [
    ['Payment', 'Rs.240.00 debited from A/c XX4821 to CHAI POINT on 14-11. UPI Ref 4471.'],
    ['Card abroad', 'AED 86.50 spent on card ending 0911 at CARREFOUR on 02-12.'],
    ['Salary', 'INR 42,000.00 credited to A/c XX4821 from ACME LABS on 01-12.'],
    ['Password', 'Your OTP for a payment of Rs.999 is 553201. Do not share it with anyone.'],
    ['Advert', 'Hurry! Pre-approved loan of Rs.5,00,000 waiting for you. Apply now.'],
  ];
  const box = $<HTMLTextAreaElement>('#sms'), out = $('#sms-out'), picks = $('#sms-picks');
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
  const run = () => {
    const r = parseSms(box.value);
    out.dataset.kind = r.kind;
    out.innerHTML = r.kind === 'logged'
      ? `<span>${esc(r.merchant)}</span><span>${r.out ? '−' : '+'}${esc(r.amount)}</span><small>${r.out ? 'Logged as spending' : 'Logged as income'}</small>`
      : `<span>${r.kind === 'ignored' ? 'Ignored' : 'You got me'}</span><small>${r.why}</small>`;
    if (!box.value.trim()) out.innerHTML = `<span>Nothing yet</span><small>${r.kind === 'missed' ? r.why : ''}</small>`;
    [...picks.children].forEach((b, i) => b.setAttribute('aria-pressed', String(samples[i][1] === box.value)));
  };
  samples.forEach(([label, text]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.onclick = () => { box.value = text; run(); };
    picks.append(b);
  });
  box.value = samples[0][1];
  box.oninput = run;
  run();
}

export function decloud() {
  const ORIGINAL = 'Grandma’s fish curry: two spoons of chilli, one coconut, a fistful of curry leaves, and never, ever tell your aunt what the secret is.';
  const file = $<HTMLTextAreaElement>('#file'), svg = $<SVGSVGElement>('#tree'), out = $('#tree-out'), fix = $<HTMLButtonElement>('#tree-fix');
  const levels = (text: string) => {
    const n = Math.max(1, Math.ceil(ORIGINAL.length / 8));
    const parts = Array.from({ length: 8 }, (_, i) => text.slice(i * n, i === 7 ? undefined : (i + 1) * n));
    const all = [parts.map(sha256)];
    while (all[all.length - 1].length > 1) {
      const l = all[all.length - 1];
      all.push(Array.from({ length: l.length / 2 }, (_, i) => sha256(l[i * 2] + l[i * 2 + 1])));
    }
    return all;
  };
  const truth = levels(ORIGINAL);
  const pos = (lv: number, i: number) => ({ x: (800 / truth[lv].length) * (i + 0.5), y: 292 - lv * 86 });
  svg.innerHTML = truth.map((l, lv) => l.map((_, i) => {
    if (lv === 3) return '';
    const a = pos(lv, i), b = pos(lv + 1, i >> 1);
    return `<path data-n="${lv}-${i}" d="M${a.x} ${a.y - 18}C${a.x} ${a.y - 52} ${b.x} ${b.y + 52} ${b.x} ${b.y + 18}"/>`;
  }).join('')).join('') + truth.map((l, lv) => l.map((_, i) => {
    const { x, y } = pos(lv, i), w = lv === 3 ? 270 : 88;
    return `<g data-n="${lv}-${i}"><rect x="${x - w / 2}" y="${y - 20}" width="${w}" height="40" rx="${lv === 3 ? 20 : 5}"/><text x="${x}" y="${y + 6}"></text></g>`;
  }).join('')).join('');
  const run = () => {
    const now = levels(file.value);
    let bad = 0;
    now.forEach((l, lv) => l.forEach((h, i) => {
      const wrong = h !== truth[lv][i];
      if (wrong && lv === 0) bad++;
      svg.querySelectorAll<SVGElement>(`[data-n="${lv}-${i}"]`).forEach((el) => {
        // Damage climbs one level at a time
        el.style.transitionDelay = reducedMotion ? '0s' : `${lv * 0.11}s`;
        el.querySelectorAll('rect').forEach((r) => { r.style.transitionDelay = el.style.transitionDelay; });
        el.classList.toggle('bad', wrong);
        const t = el.querySelector('text');
        if (t) t.textContent = lv === 3 ? `Root ${h.slice(0, 16)}` : h.slice(0, 6);
      });
    }));
    out.textContent = bad ? `Caught. ${bad} of 8 pieces ${bad === 1 ? 'does' : 'do'} not match, so the root is wrong and the peer holding ${bad === 1 ? 'it' : 'them'} loses their deposit.` : 'Every piece matches the recorded root.';
    fix.hidden = !bad;
  };
  fix.onclick = () => { file.value = ORIGINAL; run(); file.focus(); };
  file.value = ORIGINAL;
  file.oninput = run;
  run();
}

const SCENES = [
  '<rect width="200" height="110" fill="#7fd6a4"/><path d="M0 86h200v24H0z" fill="#1c5d47"/><path d="M76 20h48v66H76z" fill="#0d3b2c"/><circle cx="115" cy="56" r="3" fill="#ffbfd6"/>',
  '<rect width="200" height="110" fill="#ffbfd6"/><path d="M0 78h200v32H0z" fill="#1c5d47"/><g fill="#0d3b2c"><ellipse cx="98" cy="74" rx="25" ry="15"/><circle cx="122" cy="58" r="10"/><path d="m113 52 3-12 7 8zM123 48l9-7 1 13z"/><path d="M75 72c-16-3-16-20-7-26" fill="none" stroke="#0d3b2c" stroke-width="5" stroke-linecap="round"/></g>',
  '<rect width="200" height="110" fill="#d8f2e2"/><path d="M0 92h200v18H0z" fill="#7fd6a4"/><path d="M80 88h40l-5 20H85z" fill="#ffbfd6"/><path d="M100 90C62 74 56 40 66 18c26 14 40 42 34 72zM100 90c-4-40 14-68 40-76 6 32-8 62-40 76z" fill="#0d3b2c"/>',
];
export function cctv() {
  const room = $('#room'), wires = $<SVGGElement>('#wires'), feeds = $('#feeds');
  const names = ['Front door', 'Cat', 'Balcony'];
  const start = [[26, 34], [76, 40], [42, 76]];
  names.forEach((label, i) => {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    wires.append(line);
    const cam = document.createElement('button');
    cam.type = 'button'; cam.className = 'cam'; cam.textContent = String(i + 1);
    cam.setAttribute('aria-label', `Camera ${i + 1}, ${label}. Drag, or use the arrow keys, to move it`);
    room.append(cam);
    const feed = document.createElement('div');
    feed.className = 'feed';
    feed.innerHTML = `<svg viewBox="0 0 200 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SCENES[i]}</svg><p role="status"></p>`;
    feeds.append(feed);
    const say = $('p', feed);
    let [x, y] = start[i], live = true, timer = 0, tries = 0;
    const inRange = () => {
      const r = room.getBoundingClientRect();
      return Math.hypot((x - 50) / 100 * r.width, (y - 50) / 100 * r.height) < Math.hypot(r.width, r.height) / Math.SQRT2 * 0.36;
    };
    const show = () => {
      cam.style.left = `${x}%`; cam.style.top = `${y}%`;
      line.setAttribute('x1', '50%'); line.setAttribute('y1', '50%'); line.setAttribute('x2', `${x}%`); line.setAttribute('y2', `${y}%`);
      cam.classList.toggle('off', !live); feed.classList.toggle('off', !live); line.classList.toggle('off', !live);
    };
    // Exponential backoff, like the real app: wait 1, 2, 4, then 8 seconds between tries
    const retry = () => {
      const wait = Math.min(8, 2 ** tries);
      let left = wait;
      say.textContent = `Signal lost. Trying again in ${left} s`;
      const tick = () => {
        left--;
        if (left > 0) { say.textContent = `Signal lost. Trying again in ${left} s`; timer = window.setTimeout(tick, 1000); return; }
        if (inRange()) { live = true; tries = 0; say.textContent = `${i + 1}. ${label}`; show(); } else { tries++; retry(); }
      };
      timer = window.setTimeout(tick, 1000);
    };
    const move = (nx: number, ny: number) => {
      x = Math.max(7, Math.min(93, nx)); y = Math.max(9, Math.min(91, ny));
      if (live && !inRange()) { live = false; tries = 0; clearTimeout(timer); retry(); }
      else if (!live && inRange() && tries > 0) { clearTimeout(timer); tries = 0; retry(); }
      show();
    };
    cam.onpointerdown = (e) => cam.setPointerCapture(e.pointerId);
    cam.onpointermove = (e) => {
      if (!cam.hasPointerCapture(e.pointerId)) return;
      const r = room.getBoundingClientRect();
      move(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
    };
    cam.onkeydown = (e) => {
      const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
      if (d) { e.preventDefault(); move(x + d[0], y + d[1]); }
    };
    say.textContent = `${i + 1}. ${label}`;
    show();
  });
}

export function scribe() {
  const cv = $<HTMLCanvasElement>('#wave'), rate = $<HTMLInputElement>('#rate'), n = $('#rate-n'), out = $('#wave-out'), play = $<HTMLButtonElement>('#play');
  const N = 384;
  const wave = Float32Array.from({ length: N }, (_, i) => { const t = i / N; return (Math.sin(t * Math.PI * 2 * 7) * 0.5 + Math.sin(t * Math.PI * 2 * 17 + 1) * 0.28) * Math.sin(t * Math.PI) ** 0.6; });
  const sampled = () => {
    const k = Number(rate.value);
    return Float32Array.from({ length: N }, (_, i) => wave[Math.min(N - 1, Math.floor((Math.floor((i / N) * k) + 0.5) * (N / k)))]);
  };
  const draw = () => {
    const d = Math.min(devicePixelRatio, 2), w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext('2d')!;
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    const s = sampled(), k = Number(rate.value);
    let err = 0, sum = 0;
    for (let i = 0; i < N; i++) { err += (s[i] - wave[i]) ** 2; sum += wave[i] ** 2; }
    const loss = Math.sqrt(err / Math.max(sum, 1e-6)), broken = loss > 0.62;
    const y = (v: number) => h / 2 - v * h * 0.44;
    g.fillStyle = broken ? '#ff3a20' : '#7fd6a4';
    for (let i = 0; i < k; i++) { const v = s[Math.min(N - 1, Math.floor(((i + 0.5) / k) * N))], x = (i / k) * w; g.fillRect(x + 1, Math.min(h / 2, y(v)), w / k - 2, Math.max(3, Math.abs(y(v) - h / 2))); }
    g.strokeStyle = '#0d3b2c'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath();
    for (let i = 0; i < N; i++) g.lineTo((i / (N - 1)) * w, y(wave[i]));
    g.stroke();
    n.textContent = String(k);
    out.textContent = broken ? 'Broken. The bars no longer follow the voice, so the words are gone.' : 'Still readable. Small enough to process, close enough to understand.';
  };
  let prev: [number, number] | null = null;
  const put = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    const i = Math.max(0, Math.min(N - 1, Math.round(((e.clientX - r.left) / r.width) * (N - 1)))), v = Math.max(-1, Math.min(1, (r.height / 2 - (e.clientY - r.top)) / (r.height * 0.44)));
    const [pi, pv] = prev ?? [i, v];
    for (let q = Math.min(pi, i); q <= Math.max(pi, i); q++) wave[q] = pi === i ? v : pv + ((v - pv) * (q - pi)) / (i - pi);
    prev = [i, v];
    draw();
  };
  cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); prev = null; put(e); };
  cv.onpointermove = (e) => { if (cv.hasPointerCapture(e.pointerId)) put(e); };
  rate.oninput = draw;
  let ctx: AudioContext | null = null;
  play.onclick = async () => {
    ctx ??= new AudioContext();
    await ctx.resume();
    play.disabled = true;
    const once = (data: Float32Array, at: number) => {
      const buf = ctx!.createBuffer(1, N, ctx!.sampleRate); buf.getChannelData(0).set(data);
      const src = ctx!.createBufferSource(), amp = ctx!.createGain();
      src.buffer = buf; src.loop = true; src.playbackRate.value = 0.24;
      amp.gain.setValueAtTime(0, at); amp.gain.linearRampToValueAtTime(0.16, at + 0.04); amp.gain.setValueAtTime(0.16, at + 0.8); amp.gain.linearRampToValueAtTime(0, at + 0.9);
      src.connect(amp).connect(ctx!.destination); src.start(at); src.stop(at + 0.95);
    };
    once(wave, ctx.currentTime + 0.05); once(sampled(), ctx.currentTime + 1.15);
    out.textContent = 'Playing your wave, then the thinned copy.';
    setTimeout(() => { play.disabled = false; draw(); }, 2200);
  };
  new ResizeObserver(draw).observe(cv);
}

export function socials() {
  const MAX = 5;
  let tokens = MAX, queue = 0, sent = 0, rejected = 0;
  const post = $('#post'), limiter = $<HTMLInputElement>('#limiter'), out = $('#bucket-out');
  const draw = () => {
    $('#tokens').innerHTML = Array.from({ length: MAX }, (_, i) => `<i class="${i < tokens ? '' : 'used'}"></i>`).join('');
    $('#queue').innerHTML = '<i></i>'.repeat(Math.min(queue, 14));
    $('#sent').textContent = String(sent); $('#rejected').textContent = String(rejected);
    out.textContent = !limiter.checked
      ? (rejected ? 'Too fast. The network is throwing your posts away.' : 'Limiter off. Post more than five in a hurry.')
      : queue ? `${queue} waiting. One goes out each second, and none are lost.` : 'Ready. Five at once, then one a second.';
  };
  post.addEventListener('click', () => {
    if (tokens > 0 && !queue) { tokens--; sent++; }
    else if (limiter.checked) queue = Math.min(99, queue + 1);
    else rejected++;
    draw();
  });
  limiter.onchange = () => { if (!limiter.checked) { rejected += queue; queue = 0; } else rejected = 0; draw(); };
  setInterval(() => {
    if (queue) { queue--; sent++; } else if (tokens < MAX) tokens++; else return;
    draw();
  }, 1000);
  draw();
}

export function security() {
  const names = ['Meera', 'Arjun', 'Fathima', 'Jose', 'Lakshmi', 'Nikhil', 'Anu', 'Rahul'], things = ['a second-hand trombone', 'forty metres of fairy lights', 'one very large jackfruit', 'a self-help book about sleeping', 'nine identical umbrellas', 'a cat costume, for a dog'];
  const form = $<HTMLFormElement>('#idor'), who = $<HTMLInputElement>('#who'), guard = $<HTMLInputElement>('#guard'), out = $('#idor-out');
  const ask = () => {
    const id = Number(who.value), mine = id === 1042;
    out.className = '';
    if (!/^\d{4}$/.test(who.value) || id < 1000) out.innerHTML = '<b>No such customer</b><span>Try a number from 1000 to 9999.</span>';
    else if (mine) out.innerHTML = '<b>Your order</b><span>One rain jacket, medium. Arriving Friday.</span>';
    else if (guard.checked) out.innerHTML = '<b>Refused</b><span>That order isn’t yours. One missing check was the whole bug.</span>';
    else { out.className = 'leak'; out.innerHTML = `<b>${names[id % names.length]} ordered ${things[(id * 7) % things.length]}</b><span>You were never meant to see that. The server trusted the number and never asked who you were.</span>`; }
  };
  form.onsubmit = (e) => { e.preventDefault(); ask(); };
  guard.onchange = ask;
  ask();
}
