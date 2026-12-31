import { showItem } from './filters';
import { $, $$, calm, lock } from './util';

// Project pop-ups. Each has its own address, e.g. /#project-eduflow, so it can be shared.
// Opening one adds a step to the browser history, so Back closes it.
const projects = new Map($$<HTMLDialogElement>('[data-project]').map((d) => [d.dataset.project!, d]));
let opener: HTMLElement | null = null;
let added = false;
let place = 0;

const onProject = () => location.hash.startsWith('#project-');
/** Leaves the project's address: back one step if we added it, otherwise just tidy the address bar. */
const leave = () => {
  if (!onProject()) return;
  if (added) history.back();
  else history.replaceState(null, '', location.pathname + location.search);
};

export function openProject(id: string, from?: HTMLElement | null) {
  const dialog = projects.get(id);
  if (!dialog || dialog.open) return false;
  const already = [...projects.values()].find((d) => d.open);
  if (already) { already.dataset.swap = '1'; already.close(); } else {
    opener = from ?? $(`[data-open="${id}"]`);
    added = false;
    place = scrollY;
  }
  if (location.hash !== `#project-${id}`) {
    if (already) history.replaceState(history.state, '', `#project-${id}`);
    else { history.pushState(null, '', `#project-${id}`); added = true; }
  }
  dialog.showModal();
  lock(true);
  $('.body', dialog)!.scrollTop = 0;
  $('h2', dialog)!.focus({ preventScroll: true });
  return true;
}

for (const [, dialog] of projects) {
  dialog.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const go = target.closest<HTMLElement>('[data-go]');
    if (target === dialog || target.closest('[data-close]')) dialog.close();
    else if (go) openProject(go.dataset.go!);
    else if (target.closest('a[href^="#"]')) { opener = null; dialog.close(); }
  });
  dialog.addEventListener('close', () => {
    $$('video', dialog).forEach((v) => (v as HTMLVideoElement).pause());
    if (dialog.dataset.swap) { delete dialog.dataset.swap; return; }
    const target = opener;
    const back = () => {
      if (!target || $('dialog[open]')) return;
      showItem(target);
      target.focus({ preventScroll: true });
    };
    // Stepping back to an address such as /#projects makes the browser move focus and
    // sometimes the page, so put both back once it has finished.
    if (target && added && onProject()) {
      const y = place;
      addEventListener('popstate', () => setTimeout(() => {
        if (document.activeElement !== target) back();
        if (Math.abs(scrollY - y) > 4 && !$('dialog[open]')) scrollTo({ top: y, behavior: 'instant' });
      }), { once: true });
    }
    leave();
    lock(false);
    back();
  });
  const gallery = $('[data-gallery]', dialog);
  if (gallery) {
    const images = $$(':scope > img', gallery);
    const thumbs = $$('[data-thumb]', gallery);
    thumbs.forEach((t, n) => t.addEventListener('click', () => {
      images.forEach((img, i) => img.classList.toggle('on', i === n));
      thumbs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
    }));
  }
}
$$('[data-open]').forEach((b) => b.addEventListener('click', () => openProject(b.dataset.open!, b)));
// Context links open in place so closing a case study returns to the source link.
$$<HTMLAnchorElement>('a[href^="#project-"]').forEach((a) => a.addEventListener('click', (e) => {
  if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
  if (openProject(a.hash.substring(9), a)) e.preventDefault();
}));
const fromHash = () => {
  const m = /^#project-(.+)$/.exec(location.hash);
  if (m) openProject(m[1]);
  else [...projects.values()].find((d) => d.open)?.close(); // The Back button
};
addEventListener('hashchange', fromHash);
if (onProject()) {
  (document.getElementById(location.hash.slice(1)) ?? $('#projects')!).scrollIntoView({ behavior: 'instant' as ScrollBehavior });
  fromHash();
}

// Full-size viewer for certificates and events
const light = $<HTMLDialogElement>('[data-light]')!;
const img = $<HTMLImageElement>('[data-light-img]', light)!;
const text = $('[data-light-text]', light)!;
const arrows = [$('[data-light-prev]', light)!, $('[data-light-next]', light)!];
let set: HTMLElement[] = [];
let index = 0;
const draw = (i: number) => {
  index = (i + set.length) % set.length;
  const item = set[index];
  img.src = item.dataset.full!;
  img.alt = $('img', item)?.getAttribute('alt') ?? '';
  text.textContent = item.dataset.label!;
  if (!calm()) img.animate([{ opacity: 0 }, { opacity: 1 }], 250);
};
$$('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
  set = $$(`[data-zoom="${b.dataset.zoom}"]`);
  arrows.forEach((a) => (a.hidden = set.length < 2));
  draw(set.indexOf(b));
  light.showModal();
  lock(true);
}));
arrows[0].addEventListener('click', () => draw(index - 1));
arrows[1].addEventListener('click', () => draw(index + 1));
light.addEventListener('keydown', (e) => {
  if (set.length < 2) return;
  if (e.key === 'ArrowLeft') draw(index - 1);
  if (e.key === 'ArrowRight') draw(index + 1);
});
light.addEventListener('click', (e) => { const t = e.target as HTMLElement; if (t.closest('[data-close]') || t === light || t.tagName === 'FIGURE') light.close(); });
light.addEventListener('close', () => { lock(false); set[index]?.focus({ preventScroll: true }); });
