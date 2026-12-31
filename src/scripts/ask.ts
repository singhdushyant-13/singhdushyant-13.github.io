import type { Answer, Knowledge } from '../lib/ask/knowledge';
import { createAsk, type Context } from '../lib/ask/search';
import { openProject } from './dialogs';
import { $, $$, calm, lock } from './util';

const knowledge: Knowledge = JSON.parse(document.getElementById('ask-data')!.textContent!);
const ask = createAsk(knowledge);
const panel = $('[data-ask]')!;
const log = $('[data-ask-log]', panel)!;
const form = $<HTMLFormElement>('[data-ask-form]', panel)!;
const input = $<HTMLInputElement>('input', form)!;
const openers = $$('[data-ask-open]');
const phone = matchMedia('(max-width: 600px)');
let context: Context = {};
let opener: HTMLElement | null = null;

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

function write(answer: Answer) {
  const box = make('div', { className: 'a' });
  box.append(make('p', { textContent: answer.text }));
  if (answer.points?.length) { const ul = make('ul'); answer.points.forEach((p) => ul.append(make('li', { textContent: p }))); box.append(ul); }
  if (answer.links?.length) {
    const row = make('p', { className: 'links' });
    for (const l of answer.links) {
      const a = make('a', { href: l.href, textContent: l.label });
      if (!l.href.startsWith('#') && !l.href.startsWith('mailto:')) { a.target = '_blank'; a.rel = 'noopener'; }
      row.append(a);
    }
    box.append(row);
  }
  if (answer.next?.length) {
    const row = make('div', { className: 'next' });
    answer.next.forEach((q) => row.append(make('button', { type: 'button', textContent: q, onclick: () => send(q) })));
    box.append(row);
  }
  log.append(box);
  return box;
}

function send(question: string) {
  const text = question.trim();
  if (!text) { input.focus(); return; }
  $$('.next', log).forEach((n) => n.remove());
  const asked = make('p', { className: 'q', textContent: text });
  asked.prepend(make('span', { className: 'sr-only', textContent: 'You asked: ' }));
  log.append(asked);
  const reply = ask(text, context);
  context = reply.context;
  write(reply.answer);
  input.value = '';
  // Keep the question in view so a long answer is read from its start
  log.scrollTo({ top: asked.offsetTop - log.offsetTop - 14, behavior: calm() ? 'auto' : 'smooth' });
}

function restart() {
  log.replaceChildren();
  context = {};
  write({ id: 'start', text: "What would you like to know about my work? Choose a question below or type your own.", next: knowledge.starters });
}

function toggle(open: boolean, refocus = true) {
  if (panel.hidden === !open) return;
  panel.hidden = !open;
  openers.forEach((b) => b.hasAttribute('aria-expanded') && b.setAttribute('aria-expanded', String(open)));
  if (phone.matches || !open) lock(open);
  if (open) {
    if (!log.childElementCount) restart();
    // On phones, don't cover the suggestions with the keyboard straight away
    (phone.matches ? log : input).focus({ preventScroll: true });
  } else if (refocus) (opener?.offsetParent ? opener : null)?.focus({ preventScroll: true });
}

openers.forEach((b) => b.addEventListener('click', () => { opener = b; toggle(!!panel.hidden); }));
$('[data-ask-close]', panel)!.addEventListener('click', () => toggle(false));
$('[data-ask-clear]', panel)!.addEventListener('click', () => { restart(); input.focus(); });
form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); toggle(false); } });
log.addEventListener('click', (e) => {
  const href = (e.target as Element).closest('a')?.getAttribute('href');
  if (!href?.startsWith('#')) return;
  if (href.startsWith('#project-')) { e.preventDefault(); toggle(false, false); openProject(href.slice(9)); }
  else if (phone.matches) toggle(false, false);
});
