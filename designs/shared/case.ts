import './case.css';
import { project, type Id } from './content';

/** Full case study in a native dialog. Each version restyles it with CSS variables. */
export function initCases(hooks: { onOpen?: () => void; onClose?: () => void } = {}) {
  const dlg = document.createElement('dialog');
  dlg.className = 'case';
  dlg.setAttribute('data-lenis-prevent', '');
  document.body.append(dlg);

  const clean = (s: string) => s.replaceAll(' · ', ', ');
  const open = (id: Id) => {
    const p = project(id);
    const live = p.link !== '#'
      ? `<a class="case-btn" href="${p.link}" target="_blank" rel="noopener noreferrer">${p.link.includes('play.google') ? 'Get it on Google Play' : 'Open the live site'}</a>`
      : '';
    dlg.setAttribute('aria-label', `${p.title} case study`);
    dlg.innerHTML = `
      <div class="case-top"><h2>${p.title}</h2><button class="case-close" type="button">Close</button></div>
      <article>
        <p class="case-lede">${p.description}</p>
        <dl class="case-facts">
          <div><dt>Role</dt><dd>${clean(p.role)}</dd></div>
          <div><dt>Time</dt><dd>${clean(p.duration)}</dd></div>
          <div><dt>Status</dt><dd>${p.status}</dd></div>
          <div><dt>Built with</dt><dd>${p.tech.map((t) => t.name).join(', ')}</dd></div>
        </dl>
        <h3>What was hard</h3>
        <div class="case-hard">${p.challenges.map((c) => `<section><h4>${c.title}</h4><p>${c.description}</p></section>`).join('')}</div>
        <h3>How it works</h3>
        <p>${p.overview}</p>
        <h3>What it does</h3>
        <ul>${p.features.map((f) => `<li>${f}</li>`).join('')}</ul>
        <p class="case-links">${live}<a class="case-btn" href="${p.github}" target="_blank" rel="noopener noreferrer">See the code on GitHub</a></p>
      </article>`;
    dlg.querySelector('button')!.onclick = () => dlg.close();
    dlg.showModal();
    dlg.scrollTop = 0;
    document.documentElement.style.overflow = 'hidden';
    hooks.onOpen?.();
  };
  dlg.addEventListener('close', () => {
    document.documentElement.style.overflow = '';
    hooks.onClose?.();
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-case]');
    if (b) open(b.dataset.case as Id);
  });
}
