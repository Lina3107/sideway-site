/* Demo form: local confirmation only. No requests, persistence or submission goals. */
(() => {
  'use strict';
  const form = document.querySelector('.early-access-form');
  if (!form) return;
  const button = form.querySelector('.early-access-submit');
  const status = form.querySelector('.early-access-status');
  function show(message, reveal = true) {
    delete status.dataset.state;
    status.textContent = message;
    status.hidden = false;
    if (reveal) window.requestAnimationFrame(() => {
      const rect = status.getBoundingClientRect();
      const header = document.querySelector('.header');
      const top = header ? header.offsetHeight + 16 : 16;
      if (rect.bottom > window.innerHeight - 16 || rect.top < top) {
        status.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      }
    });
  }
  form.addEventListener('invalid', event => {
    // Keep the browser's visible validation bubble as well as the inline message.
    const field = event.target;
    if (field !== form.querySelector('input:invalid')) return;
    const messages = {
      name: 'Укажите ваше имя.',
      email: field.validity.typeMismatch ? 'Проверьте адрес электронной почты.' : 'Укажите электронную почту.',
      data_consent: 'Подтвердите согласие на обработку персональных данных.'
    };
    show(messages[field.name] || 'Проверьте заполнение формы.', false);
    field.focus();
  }, true);
  function showDemoConfirmation(event) {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!form.elements.namedItem('data_consent').checked) {
      show('Подтвердите согласие на обработку персональных данных.');
      return;
    }
    if (!form.elements.namedItem('name').value.trim() || !form.elements.namedItem('email').value.trim()) {
      show('Укажите имя и электронную почту.');
      return;
    }
    show('Спасибо за интерес к Sideway!');
    status.dataset.state = 'demo';
    form.reset();
  }
  // The button is type=button: no native request, even without this script.
  button.addEventListener('click', showDemoConfirmation);
  form.addEventListener('submit', showDemoConfirmation);
  form.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('input:not([type="checkbox"])')) {
      showDemoConfirmation(event);
    }
  });
})();
