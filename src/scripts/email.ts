import { $ } from './util';

const picker = $<HTMLDialogElement>('[data-email-dialog]');
if (picker && typeof picker.showModal === 'function') {
  const field = $<HTMLInputElement>('#email-address', picker)!;
  const status = $('[data-email-status]', picker)!;
  const address = picker.dataset.address!;
  document.querySelectorAll<HTMLAnchorElement>('a[data-compose], a[href^="mailto:"]').forEach((a) => {
    if (!picker.contains(a)) a.setAttribute('aria-haspopup', 'dialog');
  });
  const close = $('[data-email-close]', picker)!;

  // The same chooser handles the sidebar, About, Contact and links added by Ask Dushyant.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a') : null;
    if (!link || picker.contains(link)) return;
    if (!link.hasAttribute('data-compose') && link.getAttribute('href') !== 'mailto:' + address) return;
    event.preventDefault();
    status.textContent = '';
    picker.showModal();
  });
  // Leave the menu or Ask panel underneath the dialog in its previous state.
  picker.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation(); });
  picker.addEventListener('click', (e) => { if (e.target === picker) picker.close(); });
  close.addEventListener('click', () => picker.close());
  $('[data-default-app]', picker)!.addEventListener('click', () => {
    status.textContent = 'If nothing opens, choose Gmail or Outlook, or copy the address.';
  });

  const select = () => {
    field.focus({ preventScroll: true });
    field.select();
    field.setSelectionRange(0, field.value.length);
  };
  field.addEventListener('click', select);
  $('[data-copy-email]', picker)!.addEventListener('click', async () => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(address);
        copied = true;
      }
    } catch { /* Clipboard permission may be off. */ }
    if (!copied) {
      // A phone preview over local HTTP often has no Clipboard API.
      select();
      try { copied = document.execCommand('copy'); } catch { /* Leave the text selected. */ }
    }
    status.textContent = copied ? 'Email address copied.' : 'The address is selected. Use Copy on your device.';
  });
}
