import '../../assets/scripts/v9/sample';

const dialog = document.querySelector<HTMLDialogElement>('[data-sample-dialog]');
if (dialog) {
  let opener: HTMLElement | null = null;
  let previousOverflow = '';
  let previousGutter = '';
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('[data-sample-open]') : null;
    if (
      !link ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    if (typeof dialog.showModal !== 'function') return;
    event.preventDefault();
    if (document.querySelector('dialog[open]')) return;
    opener = link;
    previousOverflow = document.documentElement.style.overflow;
    previousGutter = document.documentElement.style.scrollbarGutter;
    document.documentElement.style.scrollbarGutter = matchMedia('(max-width: 600px)').matches ? 'auto' : 'stable';
    document.documentElement.style.overflow = 'hidden';
    dialog.showModal();
    // Keep a completed or uncertain request intact when the popup is reopened.
    const target =
      dialog.querySelector<HTMLElement>('#swDone:not([hidden])') ||
      dialog.querySelector<HTMLElement>('input[name="name"]');
    target?.focus();
  });
  dialog.querySelector('[data-sample-close]')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)
      dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.documentElement.style.overflow = previousOverflow;
    document.documentElement.style.scrollbarGutter = previousGutter;
    opener?.focus({ preventScroll: true });
  });
}
