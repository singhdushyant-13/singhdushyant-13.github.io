import { $, $$, calm, onMotionChange } from './util';

const hero = $('[data-hero]')!;

// The first photo is in the HTML. Stage the next one once the page is ready.
const slides = $$<HTMLImageElement>('.slide', hero);
const gallery = $('#home-photos', hero)!;
const toggle = $('[data-photos]', hero)!;
const load = (img: HTMLImageElement) => {
  if (!img.dataset.src) return;
  if (img.dataset.srcset) img.srcset = img.dataset.srcset;
  img.src = img.dataset.src;
  delete img.dataset.src;
  delete img.dataset.srcset;
};
// With reduced motion the slideshow waits for the visitor to press Play.
let paused = calm();
let syncGallery = () => {};
function togglePhotos() {
  const opening = gallery.hidden;
  gallery.hidden = !opening;
  hero.toggleAttribute('data-intro', !opening);
  toggle.setAttribute('aria-expanded', String(opening));
  toggle.setAttribute('aria-label', opening ? 'Hide photos' : 'Show photos');
  syncGallery();
}
toggle.addEventListener('click', togglePhotos);
hero.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !gallery.hidden) {
    togglePhotos();
    toggle.focus({ preventScroll: true });
  }
});
if (slides.length > 1) {
  const caption = $('span[data-caption]', hero)!;
  const count = $('[data-count]', hero)!;
  const live = $('[data-caption-live]', hero)!;
  const markers = $$('.marker', live);
  const seconds = [Number(hero.dataset.first), Number(hero.dataset.other)];
  let current = 0;
  let visible = true;
  let hovering = false;
  let timer = 0;

  const at = (i: number) => slides[(i + slides.length) % slides.length];
  const show = (i: number) => {
    const old = at(current);
    old.classList.remove('on');
    old.setAttribute('aria-hidden', 'true');
    current = (i + slides.length) % slides.length;
    const img = at(current);
    load(img);
    img.classList.add('on');
    img.removeAttribute('aria-hidden');
    caption.textContent = img.dataset.caption!;
    markers.forEach((marker, index) => marker.classList.toggle('active', index === current));
    count.textContent = `${String(current + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    load(at(current + 1));
  };
  const schedule = () => {
    clearTimeout(timer);
    if (gallery.hidden || paused || hovering || document.hidden || !visible) return;
    timer = window.setTimeout(() => {
      const next = at(current + 1);
      load(next);
      // Wait for a slow photo rather than fading to an empty frame
      if (next.complete && next.naturalWidth) { live.removeAttribute('aria-live'); show(current + 1); }
      schedule();
    }, seconds[current === 0 ? 0 : 1] * 1000);
  };
  const go = (step: number) => { live.setAttribute('aria-live', 'polite'); show(current + step); schedule(); };

  const pause = $('[data-pause]', hero)!;
  const setPaused = (value: boolean) => {
    paused = value;
    pause.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
    $('[data-running]', pause)!.hidden = paused;
    $('[data-stopped]', pause)!.hidden = !paused;
    schedule();
  };
  // Pressing Play counts as asking for motion, even while the pointer rests on the button.
  pause.addEventListener('click', () => { hovering = false; setPaused(!paused); });
  setPaused(paused);

  // Keyboard focus moving into the opening screen stops the slideshow until Play is pressed.
  hero.addEventListener('focusin', (e) => {
    if (hero.contains(e.relatedTarget as Node | null) || !(e.target as Element).matches(':focus-visible')) return;
    if (!paused && !gallery.hidden) setPaused(true);
  });
  // A mouse resting on the photo or its controls holds the current photo.
  for (const area of [gallery, $('.controls', hero)!]) {
    area.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovering = true; schedule(); } });
    area.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hovering = false; schedule(); } });
  }

  $('[data-prev]', hero)!.addEventListener('click', () => go(-1));
  $('[data-next]', hero)!.addEventListener('click', () => go(1));
  hero.addEventListener('keydown', (e) => {
    if (gallery.hidden) return;
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });
  let start: Touch | null = null;
  hero.addEventListener('touchstart', (e) => { start = !gallery.hidden && e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  hero.addEventListener('touchend', (e) => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1);
    start = null;
  }, { passive: true });

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(gallery);
  document.addEventListener('visibilitychange', schedule);
  onMotionChange(() => setPaused(calm()));
  const prepareNext = () => { if (!gallery.hidden) load(at(current + 1)); };
  if (document.readyState === 'complete') prepareNext();
  else window.addEventListener('load', prepareNext, {once: true});
  syncGallery = () => { prepareNext(); schedule(); };
}

// Change roles as complete words, keeping the page readable between transitions.
const role = $('[data-typed]', hero);
if (role) {
  const titles: string[] = JSON.parse(role.dataset.typed!);
  let title = 0;
  let timer = 0;
  const sync = () => {
    clearInterval(timer);
    if (calm()) { role.textContent = titles[0]; title = 0; return; }
    if (titles.length < 2 || document.hidden) return;
    timer = window.setInterval(() => {
      // Pause holds the title too. Hiding the photos also hides Pause, so the title stays still.
      if (hero.getBoundingClientRect().bottom <= 0 || paused || gallery.hidden) return;
      title = (title + 1) % titles.length;
      role.textContent = titles[title];
      role.animate([{opacity:.2,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:340,easing:'ease-out'});
    }, 3600);
  };
  document.addEventListener('visibilitychange', sync);
  onMotionChange(sync);
  sync();
}
