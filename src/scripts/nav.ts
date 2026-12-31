import { $, $$, calm, lock } from './util';

// Mobile menu
const root = document.documentElement;
const menu = $<HTMLButtonElement>('[data-menu]')!;
const sidebar = $('#sidebar')!;
const wide = matchMedia('(min-width: 1200px)');

function setMenu(open: boolean, focus = true) {
  if (root.classList.contains('menu-open') === open) return;
  root.classList.toggle('menu-open', open);
  lock(open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  for (const el of $$('main, .page-footer, .skip, [data-corner]')) el.inert = open;
  if (focus) (open ? $('a', sidebar) : menu)?.focus({ preventScroll: true });
}
menu.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
$('[data-shade]')!.addEventListener('click', () => setMenu(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
wide.addEventListener('change', () => setMenu(false, false));
sidebar.addEventListener('click', (e) => { if ((e.target as Element).closest('a[href^="#"], [data-ask-open]')) setMenu(false, false); });

// Highlight the section being read
const links = $$<HTMLAnchorElement>('[data-nav]');
const sections = links.map((a) => document.getElementById(a.hash.slice(1))!);
const corner = $('[data-corner]')!;
const name = $('[data-hero] h1')!;
let queued = false;
let last = scrollY;
let rising = true;
function update() {
  queued = false;
  // Keep short sections active on tall screens.
  const line = Math.min(innerHeight * 0.35, 230);
  let current = sections.findLastIndex((s) => s.getBoundingClientRect().top <= line);
  if (scrollY + innerHeight >= root.scrollHeight - 4) {
    // Two links can land at the same scroll position if both sections fit.
    const target = links.findIndex((link) => link.hash === location.hash);
    current = target >= 0 && sections[target].getBoundingClientRect().top >= -4
      ? target : sections.length - 1;
  }
  links.forEach((a, i) => (i === Math.max(current, 0) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  root.classList.toggle('past-name', name.getBoundingClientRect().bottom < 50);
  // On small screens the floating buttons step aside while reading down, and return on the way up.
  if (Math.abs(scrollY - last) > 6) { rising = scrollY < last; last = scrollY; }
  const end = scrollY + innerHeight >= root.scrollHeight - 80;
  corner.classList.toggle('show', scrollY > innerHeight * 0.6 && (wide.matches || rising || end));
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
addEventListener('hashchange', queue);
update();

$('[data-top]')!.addEventListener('click', () => {
  scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
  history.replaceState(null, '', location.pathname);
});
