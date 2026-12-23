import projects, { type Project } from '../../src/data/projects';

export type Id = 'tally' | 'decloud' | 'localcctv' | 'scribe' | 'socials';

export const project = (id: Id): Project => {
  const p = projects.find((x) => x.title.toLowerCase() === id);
  if (!p) throw new Error(`No project called ${id}`);
  return p;
};

export const SKILLS: [string, string][] = [
  ['Languages', 'C, C++, Python, Java, JavaScript, TypeScript, Dart'],
  ['Backend', 'Node.js, Express.js, FastAPI, REST APIs'],
  ['Mobile and frontend', 'Flutter, React, HTML, CSS'],
  ['Databases', 'PostgreSQL, MySQL, ClickHouse'],
  ['Security', 'Burp Suite, Nmap, Metasploit'],
  ['Tools', 'Git, Docker, Cloudflare'],
];

export const AWARDS = [
  { year: '2020', title: "Principal's Trophy", what: "Best student in computer science, St Mary's HSS Pattom" },
  { year: '2022', title: 'First place, RIT Hackathon', what: 'Supermarket inventory and billing system' },
  { year: '2024', title: 'Second place, inter-college hackathon', what: 'UniMate, a student assistant app' },
  { year: '2026', title: 'Best B.Tech final-year project', what: 'DeCloud, a peer-to-peer storage network' },
];

export const LINKS = {
  email: 'ctom71718@gmail.com',
  github: 'https://github.com/badevil666',
  linkedin: 'https://www.linkedin.com/in/tom-cherian-a599ba373/',
  upwork: 'https://www.upwork.com/freelancers/~01504aced8c8c9471d',
  play: 'https://play.google.com/store/apps/details?id=com.mybudget.tally',
};

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document): T => {
  const el = root.querySelector<T>(s);
  if (!el) throw new Error(`Missing element ${s}`);
  return el;
};
export const $$ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => [...root.querySelectorAll<T>(s)];

/** Fill the parts every version shares, so copy lives in one place. */
export function fillShared() {
  $$('[data-skills]').forEach((el) => {
    el.innerHTML = SKILLS.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  });
  $$('[data-awards]').forEach((el) => {
    el.innerHTML = AWARDS.map((a) => `<li><time>${a.year}</time><h3>${a.title}</h3><p>${a.what}</p></li>`).join('');
  });
  $$<HTMLAnchorElement>('a[data-link]').forEach((a) => {
    const k = a.dataset.link as keyof typeof LINKS;
    a.href = k === 'email' ? `mailto:${LINKS.email}` : LINKS[k];
    if (a.hasAttribute('data-fill')) a.textContent = LINKS[k];
    if (k !== 'email') { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  });
}
