import { $, $$, calm } from './util';

// Used by both the project gallery and the timeline
for (const bar of $$('[data-filters]')) {
  const section = bar.closest('section')!;
  const list = $('[data-filter-list]', section)!;
  const status = $('[data-filter-status]', section)!;
  const items = $$('[data-kind]', list);
  const buttons = $$<HTMLButtonElement>('[data-filter]', bar);

  for (const button of buttons) button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    const kind = button.dataset.filter!;
    const before = new Map(items.filter((i) => !i.hidden).map((i) => [i, i.getBoundingClientRect()]));
    items.forEach((i) => { i.classList.add('seen'); i.hidden = kind !== 'All' && i.dataset.kind !== kind; });
    const shown = items.filter((i) => !i.hidden);
    status.textContent = `Showing ${shown.length} of ${items.length}`;
    list.dispatchEvent(new Event('filtered'));
    if (calm()) return;
    // Remaining items glide to their new place, and returning ones fade in
    for (const item of shown) {
      const old = before.get(item);
      const now = item.getBoundingClientRect();
      const frames = old
        ? [{ transform: `translate(${old.left - now.left}px, ${old.top - now.top}px)` }, { transform: 'none' }]
        : [{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }];
      item.animate(frames, { duration: 420, easing: 'cubic-bezier(0.22, 0.7, 0.2, 1)' });
    }
  });
}

/** Clears the project filter when it's hiding something a link or the Back button points to. */
export function showItem(target: Element | null) {
  const item = target?.closest<HTMLElement>('[data-kind][hidden]');
  item?.closest('section')?.querySelector<HTMLElement>('[data-filter="All"]')?.click();
}
document.addEventListener('click', (e) => {
  const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
  if (link) showItem(document.getElementById(link.hash.slice(1)));
}, { capture: true });
