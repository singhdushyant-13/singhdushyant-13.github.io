import { $, $$ } from './util';

// Sections ease in once, the first time they're scrolled to
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); }
}, { rootMargin: '0px 0px -8% 0px' });
$$('.reveal').forEach((el) => seen.observe(el));

// Skills: point at, focus or tap one to see where it was used
for (const group of $$('[data-skills]')) {
  const where = $('[data-where]', group)!;
  const buttons = $$<HTMLButtonElement>('[data-skill]', group);
  let kept: HTMLButtonElement | null = null;
  const show = (button: HTMLButtonElement | null) => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    where.textContent = button?.dataset.skill ?? '';
  };
  for (const b of buttons) {
    b.addEventListener('click', () => { kept = kept === b ? null : b; show(kept); });
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(b); });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) show(b); });
    b.addEventListener('blur', () => show(kept));
  }
  group.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') show(kept); });
}

// Timeline
const timeline = $('[data-timeline]')!;
const items = $$('li', timeline);
const expand = $('[data-expand]')!;
const setOpen = (li: HTMLElement, open: boolean) => { li.classList.toggle('open', open); $('button', li)!.setAttribute('aria-expanded', String(open)); };
const label = () => {
  const all = items.filter((li) => !li.hidden).every((li) => li.classList.contains('open'));
  expand.textContent = all ? 'Collapse all' : 'Expand all';
  expand.setAttribute('aria-pressed', String(all));
};
items.forEach((li) => $('button', li)!.addEventListener('click', () => { setOpen(li, !li.classList.contains('open')); label(); }));
expand.addEventListener('click', () => { const open = expand.getAttribute('aria-pressed') !== 'true'; items.forEach((li) => { if (!li.hidden) setOpen(li, open); }); label(); });
timeline.addEventListener('filtered', label);
