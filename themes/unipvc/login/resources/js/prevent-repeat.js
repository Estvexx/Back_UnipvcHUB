document.addEventListener('submit', (event) => {
  const form = event.target;
  if (
    !(form instanceof HTMLFormElement) ||
    form.id === 'kc-reset-password-form'
  )
    return;
  if (form.dataset.submitting === 'true') {
    event.preventDefault();
    return;
  }

  form.dataset.submitting = 'true';
  // Leave the submitter enabled until the browser has included its name and value.
  setTimeout(() => {
    if (event.defaultPrevented) {
      delete form.dataset.submitting;
      return;
    }
    form
      .querySelectorAll(
        'button[type="submit"], input[type="submit"], button:not([type])',
      )
      .forEach((button) => {
        if (!button.disabled) {
          button.dataset.disabledOnSubmit = 'true';
          button.disabled = true;
        }
      });
  }, 0);
});

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-single-action]');
  if (
    !link ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  if (link.dataset.submitting === 'true') {
    event.preventDefault();
    return;
  }
  link.dataset.submitting = 'true';
  link.setAttribute('aria-disabled', 'true');
});

window.addEventListener('pageshow', () => {
  document.querySelectorAll('[data-submitting]').forEach((element) => {
    delete element.dataset.submitting;
    if (element.matches('a[data-single-action]'))
      element.removeAttribute('aria-disabled');
  });
  document.querySelectorAll('[data-disabled-on-submit]').forEach((button) => {
    button.disabled = false;
    delete button.dataset.disabledOnSubmit;
  });
});
