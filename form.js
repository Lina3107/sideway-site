/* Static GitHub Pages form: only the form backend receives the submitted fields. */
(() => {
  'use strict';
  const form = document.querySelector('.early-access-form');
  if (!form) return;
  const button = form.querySelector('[type="submit"]');
  const status = form.querySelector('.early-access-status');
  let pending = false;
  function show(message, reveal = true) {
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
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || !form.reportValidity()) return;
    if (!form.elements.namedItem('data_consent').checked) {
      show('Для отправки подтвердите согласие на обработку персональных данных.');
      return;
    }
    if (!/^https?:$/.test(window.location.protocol)) {
      show('Для отправки откройте опубликованный сайт Sideway.');
      return;
    }
    if (form.elements.namedItem('_honey').value) return;
    const name = form.elements.namedItem('name').value.trim();
    const email = form.elements.namedItem('email').value.trim();
    if (!name || !email) { show('Укажите имя и электронную почту.'); return; }
    pending = true;
    button.disabled = true;
    form.setAttribute('aria-busy', 'true');
    const label = button.textContent;
    button.textContent = 'Отправляем…';
    show('Отправляем заявку…');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(form.action.replace('https://formsubmit.co/', 'https://formsubmit.co/ajax/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'omit',
        signal: controller.signal,
        body: JSON.stringify({ name, email, consent: 'accepted', consent_version: '2026-12-18', _subject: 'Sideway — новая заявка на ранний доступ', _template: 'table' })
      });
      const data = await response.json();
      // FormSubmit can return HTTP 200 with success:"false" (e.g. before activation).
      if (!response.ok || !(data.success === true || data.success === 'true')) {
        if (/activat|actived|confirm.*email/i.test(String(data.message || ''))) {
          show('Приём заявок ещё активируется. Пожалуйста, попробуйте позже.');
        } else show('Не удалось отправить заявку. Данные сохранены в полях — попробуйте ещё раз.');
        return;
      }
      show('Спасибо! Заявка принята. Мы напишем вам о запуске Sideway.');
      form.reset();
      // No personal fields in the event or analytics payload.
      window.dispatchEvent(new Event('sideway:form-submitted'));
    } catch {
      show('Не удалось подтвердить отправку. Проверьте соединение и попробуйте ещё раз.');
    } finally {
      clearTimeout(timeout);
      pending = false;
      button.disabled = false;
      button.textContent = label;
      form.setAttribute('aria-busy', 'false');
    }
  });
})();
