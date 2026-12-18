/* Vertical touch scrolling reveals each card face, then slides to the next card. */
(() => {
  const track = document.querySelector('.mobile-card-track');
  if (!track) return;
  const pin = track.querySelector('.mobile-card-pin');
  const grid = track.querySelector('.category-cards');
  const cards = [...grid.querySelectorAll('.category-card')];
  const root = document.documentElement;
  const mobile = window.matchMedia('(max-width: 700px)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = false;
  let start = 0;
  let viewport = 1;
  let stride = 0;
  let target = 0;
  let current = 0;
  let frame = null;
  let previousTime = null;
  let measuredWidth = window.innerWidth;

  function smooth(value, from, to) {
    const p = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return p * p * (3 - 2 * p);
  }
  function cardScene(progress) {
    return {
      position: smooth(progress, 1, 1.5) + smooth(progress, 2.5, 3),
      photos: [.3, 1.8, 3.3].map(from => smooth(progress, from, from + .45))
    };
  }
  function paint() {
    const scene = cardScene(current);
    grid.style.setProperty('--mobile-cards-shift', `${(-scene.position * stride).toFixed(2)}px`);
    const active = Math.round(scene.position);
    cards.forEach((card, index) => {
      card.style.setProperty('--mobile-card-photo', String(scene.photos[index]));
      card.inert = index !== active;
      const pressed = String(scene.photos[index] >= .5);
      if (card.getAttribute('aria-pressed') !== pressed) card.setAttribute('aria-pressed', pressed);
    });
  }
  function animate(time) {
    frame = null;
    if (!enabled) return;
    const elapsed = previousTime === null ? 16.67 : Math.min(64, time - previousTime);
    previousTime = time;
    current += (target - current) * (1 - Math.exp(-elapsed / 140));
    const settled = Math.abs(target - current) < .0005;
    if (settled) current = target;
    paint();
    if (!settled) frame = requestAnimationFrame(animate);
    else previousTime = null;
  }
  function updateScroll() {
    if (!enabled) return;
    target = Math.max(0, Math.min(4, (window.scrollY - start) / viewport));
    if (frame === null) frame = requestAnimationFrame(animate);
  }
  function measure() {
    const wasEnabled = enabled;
    enabled = mobile.matches && !reduced.matches;
    root.classList.toggle('mobile-cards-active', enabled);
    if (!enabled) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      previousTime = null;
      grid.style.removeProperty('--mobile-cards-shift');
      cards.forEach(card => {
        card.inert = false;
        card.style.removeProperty('--mobile-card-photo');
        if (wasEnabled) card.setAttribute('aria-pressed', 'false');
      });
      return;
    }
    const header = document.querySelector('.header');
    const headerHeight = header ? header.offsetHeight : 64;
    start = track.getBoundingClientRect().top + window.scrollY - headerHeight;
    viewport = Math.max(1, pin.clientHeight);
    stride = cards[0].offsetWidth + parseFloat(getComputedStyle(grid).columnGap);
    target = Math.max(0, Math.min(4, (window.scrollY - start) / viewport));
    current = target;
    paint();
  }
  window.addEventListener('scroll', updateScroll, { passive: true });
  window.addEventListener('resize', () => {
    if (window.innerWidth === measuredWidth) return;
    measuredWidth = window.innerWidth;
    measure();
  });
  window.addEventListener('pageshow', measure);
  window.addEventListener('load', measure);
  mobile.addEventListener('change', measure);
  reduced.addEventListener('change', measure);
  if (document.fonts) document.fonts.ready.then(measure);
  measure();
})();
