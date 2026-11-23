document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (
    !(form instanceof HTMLFormElement) ||
    form.id !== 'kc-reset-password-form'
  )
    return;

  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  const error = form.querySelector('.reset-request-error');
  const content = form.closest('.form-content');
  if (!button || !error || !content || button.disabled) return;

  button.disabled = true;
  button.textContent = 'A enviar…';
  error.hidden = true;

  try {
    const response = await fetch(form.action, {
      method: 'POST',
      body: new URLSearchParams(new FormData(form)),
      credentials: 'same-origin',
      redirect: 'follow',
    });
    if (!response.ok || new URL(response.url).origin !== location.origin)
      throw new Error('Resposta inesperada');
    const page = new DOMParser().parseFromString(
      await response.text(),
      'text/html',
    );
    const status = page.querySelector('.reset-email-status');
    if (status) {
      content.replaceChildren(document.importNode(status, true));
      document.title = page.title;
      content.querySelector('h1')?.focus();
      return;
    }
    const updatedForm = page.querySelector('#kc-reset-password-form');
    const updatedContent = updatedForm?.closest('.form-content');
    if (updatedContent) {
      content.replaceChildren(
        ...Array.from(updatedContent.children, (node) =>
          document.importNode(node, true),
        ).filter((node) => node.tagName !== 'SCRIPT'),
      );
      content.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    throw new Error('Resposta inesperada');
  } catch {
    error.hidden = false;
    button.disabled = false;
    button.textContent = 'Enviar ligação';
  }
});
