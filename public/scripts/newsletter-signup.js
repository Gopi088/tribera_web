document.querySelectorAll('[data-newsletter-form]').forEach((form) => {
  if (form.dataset.newsletterBound) return;
  form.dataset.newsletterBound = 'true';
  const loadedAt = form.querySelector('[name="form_loaded_at"]');
  const identity = form.querySelector('[name="submission_id"]');
  const email = form.querySelector('[name="email"]');
  const status = form.parentElement.querySelector('[data-newsletter-status]');
  const submitter = form.querySelector('button[type="submit"]');
  if (!loadedAt || !email || !status || !submitter) return;
  const label = submitter.textContent;
  loadedAt.value = String(Date.now());
  if (identity) identity.value = crypto.randomUUID();
  submitter.disabled = false;
  let busy = false,
    stopped = false,
    snapshot = null;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || stopped) return;
    if (!snapshot) {
      const invalid = !email.value.trim() || !email.validity.valid;
      email.setAttribute('aria-invalid', String(invalid));
      const error = email.id && document.getElementById(`${email.id}-error`);
      if (error) {
        error.hidden = !invalid;
        error.textContent = 'Enter a valid email address.';
      }
      if (invalid) {
        email.focus();
        return;
      }
    }
    busy = true;
    submitter.disabled = true;
    submitter.textContent = 'Sending…';
    form.setAttribute('aria-busy', 'true');
    status.classList.remove('tf-alert');
    status.textContent = '';
    try {
      snapshot ||= new FormData(form);
      const delay = 1500 - (Date.now() - Number(snapshot.get('form_loaded_at')));
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      const response = await fetch(form.action, {
        method: 'POST',
        body: snapshot,
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) {
        if (response.status === 400 || response.status === 429) snapshot = null;
        if (response.status === 409) stopped = true;
        throw new Error(result.message || 'We could not confirm your request.');
      }
      snapshot = null;
      stopped = true;
      form.hidden = true;
      status.textContent = 'Thanks. We’ll email you when the quarterly note is ready.';
      status.focus();
    } catch (error) {
      status.classList.add('tf-alert');
      status.textContent =
        (error instanceof Error && error.name !== 'TypeError' ? error.message : 'We could not confirm delivery.') +
        (stopped
          ? ' Please email hello@tribera.ai before sending again.'
          : snapshot
            ? ' Retry the same request to confirm it.'
            : ' Please check your details and try again.');
    } finally {
      busy = false;
      form.removeAttribute('aria-busy');
      submitter.disabled = stopped;
      email.readOnly = Boolean(snapshot);
      submitter.textContent = snapshot ? 'Retry request' : label;
    }
  });
});
