document.querySelectorAll('.field input[type="password"]').forEach((input) => {
  const wrapper = document.createElement('div');
  wrapper.className = 'password-field';
  input.before(wrapper);
  wrapper.append(input);

  const label = document.querySelector(`label[for="${CSS.escape(input.id)}"]`);
  const fieldName = label
    ? label.textContent.trim().toLocaleLowerCase('pt-PT')
    : 'palavra-passe';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'password-toggle';
  toggle.setAttribute('aria-controls', input.id);
  toggle.setAttribute('aria-label', `Mostrar ${fieldName}`);
  toggle.setAttribute('aria-pressed', 'false');
  toggle.innerHTML =
    '<svg class="eye-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg><svg class="eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 6.1A10.6 10.6 0 0 1 12 6c6.5 0 10 6 10 6a15.8 15.8 0 0 1-3.1 3.6M6.2 6.3A16.4 16.4 0 0 0 2 12s3.5 6 10 6c1.4 0 2.7-.3 3.8-.8M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  toggle.addEventListener('click', () => {
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(visible));
    toggle.setAttribute(
      'aria-label',
      `${visible ? 'Ocultar' : 'Mostrar'} ${fieldName}`,
    );
  });
  wrapper.append(toggle);
});
