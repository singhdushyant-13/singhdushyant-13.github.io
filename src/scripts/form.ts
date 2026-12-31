import { $, $$ } from './util';

const form = $<HTMLFormElement>('[data-form]');
if (form) {
  const status = $('[data-form-status]', form)!;
  const button = $<HTMLButtonElement>('button[type="submit"]', form)!;
  const fields = $$<HTMLInputElement>('[required]', form);
  const check = (f: HTMLInputElement) => {
    const message = f.validity.valueMissing || !f.value.trim() ? 'Please fill this in.' : f.validity.typeMismatch ? 'Please enter a full email address, like name@example.com.' : '';
    const note = document.getElementById(`${f.id}-err`)!;
    note.textContent = message;
    f.setAttribute('aria-invalid', String(!!message));
    if (message) f.setAttribute('aria-describedby', note.id); else f.removeAttribute('aria-describedby');
    return !message;
  };
  fields.forEach((f) => f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bad = fields.filter((f) => !check(f));
    if (bad.length) { bad[0].focus(); return; }
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const response = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(String(response.status));
      form.reset();
      status.textContent = "Thank you. Your message has been sent, and I'll reply by email.";
    } catch {
      status.textContent = `Your message couldn't be sent, and your text is still here. Please try again, or email ${form.dataset.email}.`;
    } finally {
      button.disabled = false;
    }
  });
}
