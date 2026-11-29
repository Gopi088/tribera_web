export function validateFields(
  form: HTMLFormElement,
  controls: (HTMLInputElement | HTMLTextAreaElement)[],
  summary: HTMLElement,
  focus = true
) {
  let first: HTMLInputElement | HTMLTextAreaElement | undefined;
  let count = 0;
  for (const control of controls) {
    if (control.disabled) continue;
    const file = control instanceof HTMLInputElement && control.type === 'file';
    const missing = control.required && (file ? !control.files?.length : !control.value.trim());
    const emailInvalid =
      control.name === 'email' && control.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(control.value.trim());
    const invalid = Boolean(missing || emailInvalid || !control.validity.valid);
    control.setAttribute('aria-invalid', String(invalid));
    const error = control.id ? form.querySelector<HTMLElement>(`#${control.id}-error`) : null;
    if (error) {
      error.hidden = !invalid;
      error.textContent = control.validity.customError
        ? control.validationMessage
        : missing
          ? {
              role: 'Enter the role.',
              company: 'Enter your company.',
              name: 'Enter your name.',
              email: 'Enter a valid email address.',
              message: 'Enter your question.',
              cv: 'Choose your CV.',
            }[control.name] || 'Complete this field.'
          : control.name === 'email'
            ? 'Enter a valid email address.'
            : 'Please check this value.';
    }
    if (invalid) {
      count++;
      first ||= control;
    }
  }
  // Announce the summary on submit; keep corrections quiet while inline errors update.
  summary.hidden = count === 0 || !focus;
  if (count && focus) summary.textContent = `Please fix the ${count} ${count === 1 ? 'field' : 'fields'} marked below.`;
  if (first && focus) first.focus();
  return count === 0;
}
