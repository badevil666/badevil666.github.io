// Compares the designs at /designs/. Never shows on the home page.
const VERSIONS = [['', 'All'], ['descent', 'Descent'], ['pinscreen', 'Pinscreen'], ['stripes', 'Stripes'], ['house', 'House']];
const nav = document.createElement('nav');
nav.className = 'switcher';
nav.setAttribute('aria-label', 'Compare designs');
nav.innerHTML = VERSIONS.map(([path, label]) => {
  const here = path && location.pathname.includes(`/${path}/`) ? ' aria-current="page"' : '';
  return `<a href="/designs/${path ? path + '/' : ''}"${here}>${label}</a>`;
}).join('');
if (import.meta.env.DEV && location.pathname.startsWith('/designs/')) document.body.append(nav);

export {};
