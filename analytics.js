/* Yandex.Metrika 115183726: opt-in only, separate from the landing animations. */
(() => {
  'use strict';
  if (window.__sidewayAnalytics) return;
  window.__sidewayAnalytics = true;

  const counterId = 115183726;
  const storageKey = 'sideway:analytics-consent:v1';
  const consentLifetime = 180 * 24 * 60 * 60 * 1000;
  const disabledKey = `disableYaCounter${counterId}`;
  const tagUrl = `https://mc.yandex.ru/metrika/tag.js?id=${counterId}`;
  const banner = document.querySelector('.analytics-consent');
  const settings = document.querySelector('.analytics-settings');
  const status = document.querySelector('.analytics-consent-status');
  const form = document.querySelector('.early-access-form');
  const sentOnce = new Set();
  const enabledGoals = new Set(['walk_click', 'form_view', 'form_start', 'telegram_click', 'dzen_click']);
  let choice = null;
  let initialized = false;
  let returnFocus = null;

  // Capture the landing address before anchor navigation, without reading any form values.
  // Keep campaign/click attribution; exclude arbitrary query data and free-text fragments.
  function attributionUrl(value) {
    if (!value) return '';
    try {
      const url = new URL(value);
      if (!/^https?:$/.test(url.protocol)) return '';
      for (const [key, val] of [...url.searchParams]) {
        const attributionKey = /^utm_[a-z0-9_]+$/i.test(key)
          || /^(yclid|ysclid|gclid|dclid|fbclid|msclkid|_openstat|from|_ym_debug)$/i.test(key);
        if (!attributionKey || /[^\s@]+@[^\s@]+\.[^\s@]+/.test(val)) url.searchParams.delete(key);
      }
      url.hash = '';
      url.username = '';
      url.password = '';
      return url.href;
    } catch { return ''; }
  }
  const landingUrl = attributionUrl(window.location.href);
  const landingReferrer = attributionUrl(document.referrer);
  const publicPage = /^https?:$/.test(window.location.protocol)
    && !/^(localhost|127(?:\.\d+){3}|\[::1\])$/i.test(window.location.hostname);

  function readChoice() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey));
      if (stored && ['accepted', 'declined'].includes(stored.value)
          && Number.isFinite(stored.time) && stored.time <= Date.now()
          && Date.now() - stored.time < consentLifetime) return stored.value;
    } catch { /* No storage access: ask again on the next visit. */ }
    return null;
  }

  function startCounter() {
    if (choice !== 'accepted' || initialized || !publicPage) return;
    window[disabledKey] = false;
    const alreadyQueued = window.ym && Array.isArray(window.ym.a)
      && window.ym.a.some(args => args[0] === counterId && args[1] === 'init');
    if (window[`yaCounter${counterId}`] || alreadyQueued) {
      initialized = true;
      return;
    }
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = window.ym.l || Date.now();
    initialized = true;
    window.ym(counterId, 'init', {
      ssr: true,
      webvisor: true,
      clickmap: true,
      ecommerce: 'dataLayer',
      referrer: landingReferrer,
      url: landingUrl,
      accurateTrackBounce: true,
      trackLinks: true
    });
    const hasLibrary = [...document.scripts].some(script => {
      try {
        const url = new URL(script.src, window.location.href);
        return url.hostname === 'mc.yandex.ru' && url.pathname === '/metrika/tag.js';
      } catch { return false; }
    });
    if (!hasLibrary) {
      const script = document.createElement('script');
      script.async = true;
      script.src = tagUrl;
      document.head.append(script);
    }
  }

  function stopCounter() {
    window[disabledKey] = true;
    if (!initialized) return;
    // Drop queued visits if consent is withdrawn before tag.js has downloaded.
    if (window.ym && Array.isArray(window.ym.a)) {
      window.ym.a = window.ym.a.filter(args => args[0] !== counterId);
    }
    if (typeof window.ym === 'function') window.ym(counterId, 'destruct');
    initialized = false;
  }

  function applyChoice(value) {
    choice = value;
    if (choice === 'accepted') startCounter();
    else stopCounter();
    if (status) status.textContent = choice === 'accepted'
      ? 'Сейчас аналитика разрешена. Вы можете изменить выбор.'
      : choice === 'declined' ? 'Сейчас аналитика отключена. Вы можете изменить выбор.' : '';
    if (banner) banner.hidden = choice !== null;
    if (settings) settings.hidden = choice === null;
    if (choice === 'accepted') checkFormView();
  }

  function saveChoice(value) {
    try { localStorage.setItem(storageKey, JSON.stringify({ value, time: Date.now() })); }
    catch { /* Consent remains valid in memory for this page only. */ }
    applyChoice(value);
    if (returnFocus) { returnFocus.focus({ preventScroll: true }); returnFocus = null; }
  }

  function sendGoal(goal, once = false) {
    if (choice !== 'accepted' || !initialized || !publicPage || window[disabledKey]
        || typeof window.ym !== 'function' || !enabledGoals.has(goal)
        || (once && sentOnce.has(goal))) return false;
    // Send only a fixed event ID. Never pass input values or DOM text as parameters.
    window.ym(counterId, 'reachGoal', goal);
    if (once) sentOnce.add(goal);
    return true;
  }

  function checkFormView() {
    if (!form || choice !== 'accepted' || sentOnce.has('form_view')) return;
    const rect = form.getBoundingClientRect();
    const header = document.querySelector('.header');
    const visibleTop = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
    const visibleHeight = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, visibleTop));
    if (rect.height > 0 && visibleHeight / rect.height >= .5) sendGoal('form_view', true);
  }

  document.addEventListener('click', event => {
    const link = event.target.closest && event.target.closest('a[href]');
    if (!link) return;
    if (link.getAttribute('href') === '#early-access') {
      sendGoal('walk_click');
      return;
    }
    // Match the exact social links on this landing, not unrelated links in the policy.
    const href = link.getAttribute('href');
    if (href === 'https://t.me/+RIIsqSO5RBA2NTky') sendGoal('telegram_click');
    if (href === 'https://dzen.ru/id/6ad7c4096e1db25dfd365035') sendGoal('dzen_click');
  });
  if (form) {
    form.addEventListener('input', event => {
      if (choice !== 'accepted' || sentOnce.has('form_start')) return;
      const field = event.target;
      if (field.matches('input[name="name"], input[name="email"]') && field.value.trim().length > 0) {
        sendGoal('form_start', true);
      }
    });
    if ('IntersectionObserver' in window) {
      const observer = new window.IntersectionObserver(checkFormView, { threshold: [0, .5, 1] });
      observer.observe(form);
    }
    // Also account for the fixed header when the form crosses it.
    window.addEventListener('scroll', checkFormView, { passive: true });
    window.addEventListener('resize', checkFormView);
  }

  if (banner) {
    banner.querySelector('[data-analytics-accept]').addEventListener('click', () => saveChoice('accepted'));
    banner.querySelector('[data-analytics-decline]').addEventListener('click', () => saveChoice('declined'));
    banner.addEventListener('keydown', event => {
      if (event.key === 'Escape' && choice !== null) {
        banner.hidden = true;
        settings.hidden = false;
        settings.focus({ preventScroll: true });
        returnFocus = null;
      }
    });
  }
  if (settings) settings.addEventListener('click', () => {
    if (!banner) return;
    returnFocus = settings;
    banner.hidden = false;
    settings.hidden = true;
    banner.querySelector('[data-analytics-decline]').focus({ preventScroll: true });
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) applyChoice(readChoice());
  });
  applyChoice(readChoice());
  // No noscript tracking pixel: it would send a visit without consent.
  // form_submit_success must only be wired to a real server-confirmed submission.
  // The current form is a mock; no goal is emitted on submit/click.
})();
