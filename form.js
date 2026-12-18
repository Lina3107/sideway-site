/* Static GitHub Pages form: only the form backend receives the submitted fields. */
(() => {
  'use strict';
  const form = document.querySelector('.early-access-form');
  if (!form) return;
  const button = form.querySelector('[type="submit"]');
  const status = form.querySelector('.early-access-status');
  let pending = false;
  function show(message) { status.textContent = message; status.hidden = false; }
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
    status.hidden = true;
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
