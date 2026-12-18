const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const code = fs.readFileSync(require('node:path').join(__dirname, '../analytics.js'), 'utf8');
const key = 'sideway:analytics-consent:v1';
const id = 115183726;

function page({ stored, noStorage = false, href = 'https://example.test/sideway/?utm_source=dzen&utm_medium=social&utm_campaign=launch&yclid=123#routes', referrer = 'https://dzen.ru/article?utm_source=feed' } = {}) {
  const storage = new Map(stored ? [[key, stored]] : []);
  function element() {
    return { hidden: true, textContent: '', handlers: {},
      addEventListener(type, cb) { this.handlers[type] = cb; },
      focus() { this.focused = true; },
      click() { this.handlers.click(); } };
  }
  const accept = element(), decline = element(), settings = element(), status = element(), banner = element();
  banner.querySelector = s => s.includes('accept') ? accept : decline;
  const scripts = [];
  const listeners = {};
  const window = { location: new URL(href), addEventListener: (type, cb) => { listeners[type] = cb; } };
  const document = { referrer, scripts,
    querySelector: s => ({ '.analytics-consent': banner, '.analytics-settings': settings, '.analytics-consent-status': status }[s]),
    createElement: () => ({}), head: { append: script => scripts.push(script) } };
  const localStorage = {
    getItem: name => { if (noStorage) throw Error('blocked'); return storage.get(name) || null; },
    setItem: (name, value) => { if (noStorage) throw Error('blocked'); storage.set(name, value); }
  };
  const ctx = vm.createContext({ window, document, localStorage, URL, Date });
  vm.runInContext(code, ctx);
  const calls = () => [...(window.ym?.a || [])].map(args => [...args]);
  return { window, scripts, storage, listeners, accept, decline, settings, banner, status, calls,
    rerun: () => vm.runInContext(code, ctx),
    init: () => calls().filter(args => args[1] === 'init') };
}
const saved = value => JSON.stringify({ value, time: Date.now() });

test('no requests or counter before an explicit choice', () => {
  const p = page();
  assert.equal(p.scripts.length, 0);
  assert.equal(p.window.ym, undefined);
  assert.equal(p.window[`disableYaCounter${id}`], true);
  assert.equal(p.banner.hidden, false);
  assert.equal(p.settings.hidden, true);
});
test('decline persists and never downloads analytics, including on revisit', () => {
  const p = page(); p.decline.click();
  assert.equal(p.scripts.length, 0);
  assert.equal(JSON.parse(p.storage.get(key)).value, 'declined');
  const revisit = page({ stored: p.storage.get(key) });
  assert.equal(revisit.scripts.length, 0);
  assert.equal(revisit.banner.hidden, true);
  assert.equal(revisit.settings.hidden, false);
});
test('accept initializes exactly once even with double clicks and duplicate script execution', () => {
  const p = page(); p.accept.click(); p.accept.click(); p.rerun();
  assert.equal(p.scripts.length, 1);
  assert.equal(p.scripts[0].src, `https://mc.yandex.ru/metrika/tag.js?id=${id}`);
  assert.equal(p.scripts[0].async, true);
  assert.equal(p.init().length, 1);
  assert.equal(p.init()[0][0], id);
});
test('saved consent initializes on revisit; expired, malformed or inaccessible storage does not', () => {
  assert.equal(page({ stored: saved('accepted') }).init().length, 1);
  for (const stored of ['broken', JSON.stringify({ value: 'accepted', time: 0 }), saved('unknown')]) {
    assert.equal(page({ stored }).scripts.length, 0);
  }
  const p = page({ noStorage: true });
  assert.equal(p.scripts.length, 0); p.accept.click(); assert.equal(p.init().length, 1);
});
test('original UTM, ad-click ID and referrer survive delayed consent and anchor navigation', () => {
  const p = page(); p.window.location.href = 'https://example.test/sideway/#contacts'; p.accept.click();
  const options = p.init()[0][2], landing = new URL(options.url);
  assert.equal(landing.searchParams.get('utm_source'), 'dzen');
  assert.equal(landing.searchParams.get('utm_medium'), 'social');
  assert.equal(landing.searchParams.get('utm_campaign'), 'launch');
  assert.equal(landing.searchParams.get('yclid'), '123');
  assert.equal(landing.hash, '');
  assert.equal(options.referrer, 'https://dzen.ru/article?utm_source=feed');
  assert.equal(p.calls().filter(args => args[1] === 'hit').length, 0);
});
test('personal query values are excluded; no personal/goal payload is sent', () => {
  const p = page({ href: 'https://example.test/?utm_source=dzen&name=Private&email=private%40example.test&utm_content=private%40example.test#private@example.test' });
  p.accept.click();
  assert.equal(p.init()[0][2].url, 'https://example.test/?utm_source=dzen');
  assert.equal(p.calls().some(args => ['params', 'userParams', 'reachGoal', 'setUserID'].includes(args[1])), false);
});
test('settings allow withdrawal; queued visits are discarded and the counter is disabled', () => {
  const p = page(); p.accept.click(); p.settings.click();
  assert.equal(p.banner.hidden, false); assert.equal(p.decline.focused, true);
  p.decline.click();
  assert.equal(p.window[`disableYaCounter${id}`], true);
  assert.equal(p.init().length, 0);
  assert.equal(p.calls().filter(args => args[1] === 'destruct').length, 1);
  assert.equal(JSON.parse(p.storage.get(key)).value, 'declined');
});
test('withdrawal also stops an already loaded library without another visit', () => {
  const p = page(); p.accept.click(); const realCalls = [];
  p.window.ym = (...args) => realCalls.push(args);
  p.settings.click(); p.decline.click();
  assert.deepEqual(realCalls, [[id, 'destruct']]);
  assert.equal(p.window[`disableYaCounter${id}`], true);
});
test('consent changes in another tab apply here immediately', () => {
  const p = page(); p.storage.set(key, saved('accepted')); p.listeners.storage({ key });
  assert.equal(p.init().length, 1);
  p.storage.set(key, saved('declined')); p.listeners.storage({ key });
  assert.equal(p.window[`disableYaCounter${id}`], true);
});
test('local previews never pollute live statistics', () => {
  for (const href of ['file:///tmp/index.html', 'http://localhost:8000/', 'http://127.0.0.1:8000/']) {
    const p = page({ href }); p.accept.click(); assert.equal(p.scripts.length, 0);
  }
});
test('all form fields and the entire form are excluded from replay/form analytics', () => {
  const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
  assert.match(html, /<form class="early-access-form ym-hide-content ym-disable-submit ym-disable-clickmap">/);
  const fields = html.match(/<input\b[^>]*>/g);
  assert.equal(fields.length, 2);
  fields.forEach(field => assert.match(field, /class="ym-disable-keys"/));
  assert.doesNotMatch(html, /mc\.yandex\.ru\/watch\//);
  assert.equal((html.match(/<script[^>]+src="\.\/analytics\.js/g) || []).length, 1);
});
