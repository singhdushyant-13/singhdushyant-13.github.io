export const $ = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector);
export const $$ = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) => [...root.querySelectorAll<T>(selector)];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => motion.matches;
export const onMotionChange = (run: () => void) => motion.addEventListener('change', run);
export const lock = (on: boolean) => document.documentElement.classList.toggle('locked', on);
