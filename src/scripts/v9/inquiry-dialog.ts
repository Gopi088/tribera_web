import { validateFields } from './form-validation';
// Bind the sample popup before announcing readiness to replay queued CTA clicks.
import './sample-dialog';

for (const dialog of document.querySelectorAll<HTMLDialogElement>('[data-inquiry-dialog]')) {
  const hiring = dialog.dataset.inquiryDialog === 'hiring';
  const demo = dialog.dataset.inquiryDialog === 'demo';
  const form = dialog.querySelector<HTMLFormElement>('[data-inquiry-form]')!;
  const fields = form.querySelector<HTMLFieldSetElement>('[data-inquiry-fields]')!;
  const status = form.querySelector<HTMLElement>('[data-inquiry-status]')!;
  const loaded = form.querySelector<HTMLInputElement>('[name="form_loaded_at"]')!;
  const submission = form.querySelector<HTMLInputElement>('[name="submission_id"]')!;
  const submit = form.querySelector<HTMLButtonElement>('[type="submit"]')!;
  const inputs = [...fields.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea')];
  const trigger = hiring ? '[data-hiring-open]' : demo ? '[data-demo-open]' : '[data-question-open]';
  const focusTarget = hiring ? '[name="role"]' : demo ? '[name="company"]' : '[name="message"]';
  const defaultSubmit = submit.textContent;
  const summary = form.querySelector<HTMLElement>('[data-inquiry-errors]')!;
  const header = dialog.querySelector<HTMLElement>('[data-inquiry-header]')!;
  const success = dialog.querySelector<HTMLElement>('[data-inquiry-success]')!;
  let tried = false;
  const validate = (focus = true) => validateFields(form, inputs, summary, focus);
  function resetView() {
    form.reset();
    fields.hidden = false;
    header.hidden = false;
    form.hidden = false;
    success.hidden = true;
    summary.hidden = true;
    status.classList.remove('tf-alert');
    status.textContent = '';
    sent = false;
    stopped = false;
    tried = false;
    inputs.forEach((input) => {
      input.disabled = false;
      input.removeAttribute('aria-invalid');
      dialog.querySelector<HTMLElement>(`#${input.id}-error`)?.setAttribute('hidden', '');
    });
    submit.disabled = false;
    submit.textContent = defaultSubmit;
  }
  form.addEventListener('input', () => {
    if (tried && !pending) validate(false);
  });
  dialog.querySelector('[data-inquiry-another]')!.addEventListener('click', () => {
    resetView();
    loaded.value = String(Date.now());
    submission.value = crypto.randomUUID();
    form.querySelector<HTMLElement>(focusTarget)!.focus();
  });
  let busy = false;
  let sent = false;
  let stopped = false;
  let opener: HTMLElement | null = null;
  let previousOverflow = '';
  let previousGutter = '';
  let pending: FormData | null = null;

  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>(trigger) : null;
    if (
      !link ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    if (typeof dialog.showModal !== 'function') return;
    event.preventDefault();
    if (document.querySelector('dialog[open]')) return;
    if (sent) resetView();
    if (!busy && !pending) {
      loaded.value = String(Date.now());
      if (!submission.value) submission.value = crypto.randomUUID();
    }
    opener = link.closest('[data-v9-menu]')?.querySelector<HTMLElement>('summary') || link;
    previousOverflow = document.documentElement.style.overflow;
    previousGutter = document.documentElement.style.scrollbarGutter;
    document.documentElement.style.scrollbarGutter = matchMedia('(max-width: 600px)').matches ? 'auto' : 'stable';
    document.documentElement.style.overflow = 'hidden';
    document.querySelectorAll<HTMLDetailsElement>('[data-v9-menu][open]').forEach((menu) => {
      menu.open = false;
    });
    dialog.showModal();
    if (pending || busy) submit.focus();
    else form.querySelector<HTMLElement>(focusTarget)!.focus();
  });
  dialog
    .querySelectorAll('[data-inquiry-close]')
    .forEach((button) => button.addEventListener('click', () => dialog.close()));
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
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || sent || stopped) return;
    tried = true;
    if (!pending && !validate()) return;
    busy = true;
    const payload = pending || new FormData(form);
    fields.disabled = true;
    form.setAttribute('aria-busy', 'true');
    submit.textContent = 'Sending…';
    status.classList.remove('tf-alert');
    status.textContent = hiring || demo ? 'Preparing your request…' : 'Sending your question…';
    try {
      const remaining = 1500 - (Date.now() - Number(payload.get('form_loaded_at')));
      if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
      pending = payload;
      status.textContent = hiring
        ? 'Sending your role…'
        : demo
          ? 'Sending your walkthrough request…'
          : 'Sending your question…';
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: payload,
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) {
        // Validation and rate limiting happen before provider delivery; edits are safe.
        if (response.status === 400 || response.status === 429) pending = null;
        stopped =
          pending !== null && (response.status === 409 || result.code === 'conflict' || result.retryable === false);
        throw new Error(typeof result.message === 'string' ? result.message : 'Your request could not be confirmed.');
      }
      pending = null;
      sent = true;
      dialog.querySelector<HTMLElement>('[data-inquiry-receipt]')!.textContent = hiring
        ? `Thanks, ${payload.get('name')}. We’ve received ${payload.get('role')} at ${payload.get('company')}.`
        : demo
          ? `Thanks, ${payload.get('name')}. We’ve received your walkthrough request.`
          : `Thanks, ${payload.get('name')}. We’ve received your question.`;
      dialog.querySelector<HTMLElement>('[data-inquiry-next]')!.textContent =
        `We’ll email ${payload.get('email')} within 4 hours${hiring ? ' to set up a 30‑minute call.' : demo ? ' to arrange your walkthrough.' : '.'}`;
      form.reset();
      fields.hidden = true;
      header.hidden = true;
      form.hidden = true;
      success.hidden = false;
      status.textContent = hiring
        ? 'Your role has been sent. We’ll reply by email.'
        : demo
          ? 'Your walkthrough request has been sent. We’ll reply by email.'
          : 'Your question has been sent. We’ll reply by email.';
      if (dialog.open) success.focus();
    } catch (error) {
      status.classList.add('tf-alert');
      const message =
        error instanceof Error && error.name !== 'TypeError'
          ? error.message
          : 'We couldn’t confirm delivery. Please email hello@tribera.ai.';
      status.textContent = pending
        ? `${message} ${stopped ? 'Please email hello@tribera.ai before starting another request.' : 'Retry the same request to confirm delivery.'}`
        : message;
    } finally {
      busy = false;
      fields.disabled = false;
      form.removeAttribute('aria-busy');
      inputs.forEach((input) => {
        input.disabled = !!pending;
      });
      submit.disabled = stopped;
      submit.textContent = pending ? 'Retry same request' : defaultSubmit;
    }
  });
}

document.documentElement.dataset.inquiriesReady = 'true';
document.dispatchEvent(new Event('tribera:inquiries-ready'));
