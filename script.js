const intro = document.querySelector('.intro-scroll');
const heroScreen = intro.querySelector('.first-screen');
const header = intro.querySelector('.header');
const heroContent = intro.querySelector('.hero');
const aboutScreen = document.querySelector('.about-screen');
const aboutTrack = document.querySelector('.about-scroll');
const statistics = document.querySelector('.statistics');
const worldMap = document.querySelector('.world-map');
const cardSequence = document.querySelector('.category-sequence');
const cardStage = document.querySelector('.category-stage');
const cardHeading = document.querySelector('.features-summary');
const cardGrid = document.querySelector('.category-cards');
const categoryCards = [...document.querySelectorAll('.category-card')];
const nativeCardsTimeline = CSS.supports('animation-timeline', 'scroll(root block)') && CSS.supports('animation-range', '100px 200px');
const cardTimelineStyle = document.createElement('style');
if (nativeCardsTimeline) document.head.append(cardTimelineStyle);
let cardsEnabled = false;
let firstCardLanded = false;
let targetCardsProgress = 0;
let currentCardsProgress = 0;
let lastCardsProgress = -1;
const features = document.querySelector('.features');
const featuresList = document.querySelector('.features-list');
const featureSteps = [...featuresList.children];
let targetFeaturesProgress = 0;
let currentFeaturesProgress = 0;
let lastFeaturesProgress = -1;
const routePaths = [...document.querySelectorAll('.map-route-reveal')];
const routeLengths = routePaths.map(path => path.getTotalLength());
const routeTotalLength = routeLengths.reduce((sum, length) => sum + length, 0);
let targetRouteProgress = 0;
let currentRouteProgress = 0;
let lastRouteProgress = -1;
const clouds = intro.querySelector('.clouds');
const canvas = intro.querySelector('.cloud-canvas');
const context = canvas.getContext('2d', { alpha: true, desynchronized: true });
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const clamp = value => Math.min(1, Math.max(0, value));
const frameCount = 300;
const cache = new Map();
const loading = new Set();
const queue = new Set();
let wantedFrame = 0;
let drawnFrame = -1;
let targetFrame = 0;
let currentFrame = 0;
let targetScroll = 0;
let currentScroll = 0;
let targetCloudProgress = 0;
let currentCloudProgress = 0;
let animationFrame = null;
let previousTime = null;
let lastDrawTime = -Infinity;
let frameDirty = true;
let measureDirty = true;
let scrollDirty = true;
let metrics = null;

// Decode a few transparent frames ahead; never start hundreds of image loads.
function pumpFrames() {
  while (loading.size < 3 && queue.size) {
    const index = [...queue].sort((a, b) => Math.abs(a - wantedFrame) - Math.abs(b - wantedFrame))[0];
    queue.delete(index);
    if (cache.has(index) || loading.has(index)) continue;
    loading.add(index);
    const image = new Image();
    image.decoding = 'async';
    image.onload = async () => {
      try { await image.decode(); } catch { /* An already decoded image is usable. */ }
      loading.delete(index);
      cache.set(index, image);
      while (cache.size > 18) cache.delete(cache.keys().next().value);
      if (index === wantedFrame || drawnFrame < 0) {
        frameDirty = true;
        if (!reducedMotion.matches) startAnimation();
      }
      pumpFrames();
    };
    image.onerror = () => { loading.delete(index); pumpFrames(); };
    image.src = `./assets/clouds/${String(index + 1).padStart(6, '0')}.png`;
  }
}
function requestFrame(index) {
  index = Math.max(0, Math.min(frameCount - 1, index));
  if (cache.has(index) || loading.has(index)) return;
  queue.add(index);
  if (queue.size > 8) {
    const farthest = [...queue].sort((a, b) => Math.abs(b - wantedFrame) - Math.abs(a - wantedFrame))[0];
    queue.delete(farthest);
  }
}
function drawFrame() {
  if (!context) return;
  wantedFrame = Math.round(currentFrame * (frameCount - 1));
  requestFrame(wantedFrame);
  let nearest = cache.has(wantedFrame) ? wantedFrame : -1;
  if (nearest < 0) {
    for (const index of cache.keys()) {
      if (nearest < 0 || Math.abs(index - wantedFrame) < Math.abs(nearest - wantedFrame)) nearest = index;
    }
  }
  if (nearest >= 0 && nearest !== drawnFrame) {
    const image = cache.get(nearest);
    cache.delete(nearest);
    cache.set(nearest, image);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    drawnFrame = nearest;
    canvas.dataset.frame = String(nearest + 1);
  }
  const direction = targetFrame >= currentFrame ? 1 : -1;
  requestFrame(wantedFrame + direction);
  requestFrame(wantedFrame + direction * 2);
  pumpFrames();
}

// Layout is read only on resize/font load, never after writes in a scroll event.
function measure() {
  const height = innerHeight;
  const width = innerWidth;
  cardsEnabled = width > 700 && !reducedMotion.matches;
  document.documentElement.classList.toggle('cards-motion', cardsEnabled);
  if (!cardsEnabled) cardSequence.style.removeProperty('height');
  const sequenceTop = cardSequence.getBoundingClientRect().top + scrollY;
  const stageHeight = cardStage.offsetHeight;
  const gridWidth = cardGrid.offsetWidth;
  const cardGeometry = categoryCards.map(card => ({
    left: card.offsetLeft, top: card.offsetTop, width: card.offsetWidth, height: card.offsetHeight
  }));
  if (cardsEnabled) cardSequence.style.height = `${stageHeight + height * 3.05}px`;
  lastCardsProgress = -1;
  const edge = getComputedStyle(aboutScreen).getPropertyValue('--edge-height').trim();
  const edgeHeight = parseFloat(edge) * (edge.endsWith('vw') ? width / 100 : 1);
  const introTop = intro.getBoundingClientRect().top + scrollY;
  const trackTop = aboutTrack.getBoundingClientRect().top + scrollY;
  metrics = {
    height, width, edgeHeight, introTop, trackTop,
    sequenceTop, stageHeight, gridWidth, cardGeometry,
    summaryTop: cardHeading.offsetTop,
    summaryHeight: cardHeading.offsetHeight,
    statsTop: statistics.offsetTop,
    mapTop: worldMap.offsetTop,
    mapHeight: worldMap.offsetHeight,
    featuresTop: features.offsetTop + featuresList.offsetTop,
    featuresTravel: Math.max(height * .2, Math.min(height * .72, featuresList.offsetHeight + parseFloat(getComputedStyle(aboutScreen).paddingBottom) - height * .15)),
    cloudDistance: Math.max(1, trackTop - introTop - height),
    transitionDistance: height
  };
  configureCardTimeline();
  measureDirty = false;
  scrollDirty = true;
}
function updateScroll() {
  const m = metrics;
  const scrolled = Math.max(0, scrollY - m.introTop);
  targetCloudProgress = clamp(scrolled / m.cloudDistance);
  const panelScrolled = Math.max(0, scrolled - m.cloudDistance);
  targetScroll = clamp(panelScrolled / m.transitionDistance);
  const contentTop = m.trackTop - Math.max(0, scrollY);
  targetFrame = targetCloudProgress;
  const mapViewportTop = contentTop + m.mapTop;
  targetRouteProgress = clamp((m.height * .85 - mapViewportTop) / Math.max(m.height * .88, m.mapHeight * .82));
  const featuresViewportTop = contentTop + m.featuresTop;
  targetFeaturesProgress = clamp((m.height * .85 - featuresViewportTop) / m.featuresTravel) * 3;
  targetCardsProgress = cardsEnabled ? clamp((scrollY - m.sequenceTop + m.height * .75) / (m.height * 3.8)) * 3.8 : 3.8;
  if (cardsEnabled && !firstCardLanded && targetCardsProgress >= .75) {
    firstCardLanded = true;
    if (nativeCardsTimeline) categoryCards[0].style.animationName = 'category-card-first-locked';
    lastCardsProgress = -1;
  }
  scrollDirty = false;
}
function paint() {
  clouds.style.opacity = String((.26 + currentCloudProgress * .62) * (1 - currentScroll));
  canvas.style.transform = `scale(${1.9 - currentCloudProgress * .25})`;
  const opacity = String(1 - currentScroll * .35);
  header.style.opacity = opacity;
  heroContent.style.opacity = opacity;
}

function paintRoute() {
  const progress = reducedMotion.matches ? 1 : currentRouteProgress;
  if (Math.abs(progress - lastRouteProgress) < .00005) return;
  let covered = progress * routeTotalLength;
  routePaths.forEach((path, index) => {
    path.style.strokeDashoffset = String(1 - clamp(covered / routeLengths[index]));
    covered -= routeLengths[index];
  });
  lastRouteProgress = progress;
}

// A single scroll timeline: line from right to left, then its text, then the next line.
function paintFeatures() {
  const progress = reducedMotion.matches ? 4 : currentFeaturesProgress;
  if (Math.abs(progress - lastFeaturesProgress) < .00005) return;
  featureSteps.forEach((step, index) => {
    const phase = progress - index;
    const line = clamp(phase / .45);
    const text = clamp((phase - .45) / .55);
    step.style.setProperty('--line-progress', String(line * line * (3 - 2 * line)));
    step.style.setProperty('--text-progress', String(text * text * (3 - 2 * text)));
  });
  lastFeaturesProgress = progress;
}

// Card positions are local to the text stage; scrolling the page carries them together.
// A single geometry function also supplies the fallback for older browsers.
function cardState(progress, index, locked = false) {
  const smooth = value => { const p = clamp(value); return p * p * (3 - 2 * p); };
  const box = metrics.cardGeometry[index];
  const spread = smooth((progress - 2.95) / .85);
  const rise = locked ? 1 : smooth((progress - index * .9) / (index === 0 ? .75 : .8));
  const stackGap = 20;
  const stackScale = Math.min(1.12, (metrics.height * .68 - stackGap * 2) / box.height);
  const stackTop = metrics.summaryTop + metrics.summaryHeight * .5 + index * stackGap;
  const centerX = (metrics.gridWidth - box.width) / 2 - box.left;
  const enteringTop = Math.max(box.top + 48, metrics.height * (index === 0 ? .85 : 1.07));
  const stackY = enteringTop + (stackTop - enteringTop) * rise - box.top;
  const x = centerX * (1 - spread);
  const y = stackY * (1 - spread);
  const scale = stackScale + (1 - stackScale) * spread;
  return {
    transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`,
    opacity: locked ? 1 : smooth((progress - index * .9) / (index === 0 ? .18 : .15))
  };
}
function configureCardTimeline() {
  const enabled = cardsEnabled && nativeCardsTimeline;
  document.documentElement.classList.toggle('cards-native', enabled);
  if (!enabled) {
    categoryCards.forEach(card => {
      card.style.removeProperty('animation-name');
      card.style.removeProperty('animation-range');
    });
    return;
  }
  const start = metrics.sequenceTop - metrics.height * .75;
  const end = metrics.sequenceTop + metrics.height * 3.05;
  const positions = [...new Set([
    ...Array.from({ length: 153 }, (_, i) => i * 3.8 / 152),
    0, .15, .18, .4, .75, .8, .9, 1.05, 1.7, 1.8, 1.95, 2.6, 2.95, 3.8
  ])].sort((a, b) => a - b);
  cardTimelineStyle.textContent = categoryCards.map((card, index) => {
    const frames = positions.map(progress => {
      const state = cardState(progress, index);
      return `${progress / 3.8 * 100}% { transform: ${state.transform}; opacity: ${state.opacity}; }`;
    });
    return `@keyframes category-card-${index} { ${frames.join(' ')} }`;
  }).join('\n');
  const lockedFrames = positions.map(progress => {
    const state = cardState(progress, 0, true);
    return `${progress / 3.8 * 100}% { transform: ${state.transform}; opacity: ${state.opacity}; }`;
  });
  cardTimelineStyle.textContent += `\n@keyframes category-card-first-locked { ${lockedFrames.join(' ')} }`;
  categoryCards.forEach((card, index) => {
    card.style.removeProperty('transform');
    card.style.removeProperty('opacity');
    card.style.animationName = index === 0 && firstCardLanded ? 'category-card-first-locked' : `category-card-${index}`;
    card.style.animationRange = `${start}px ${end}px`;
    card.style.zIndex = String(index + 1);
  });
}
function paintCards() {
  if (!cardsEnabled) {
    categoryCards.forEach(card => {
      card.style.removeProperty('transform');
      card.style.removeProperty('opacity');
      card.style.removeProperty('z-index');
    });
    return;
  }
  if (nativeCardsTimeline || Math.abs(currentCardsProgress - lastCardsProgress) < .00005) return;
  categoryCards.forEach((card, index) => {
    const state = cardState(currentCardsProgress, index, index === 0 && firstCardLanded);
    card.style.transform = state.transform;
    card.style.opacity = String(state.opacity);
    card.style.zIndex = String(index + 1);
  });
  lastCardsProgress = currentCardsProgress;
}

// One clock for both counters, also driven by the single render loop.
const revealItems = document.querySelectorAll('.reveal:not(.statistic)');
const statItems = [...statistics.querySelectorAll('[data-count-target]')];
let statsStarted = false;
let statsRunning = false;
let statsStartTime = 0;
function resetStats() {
  statsRunning = false;
  statsStarted = false;
  statItems.forEach(item => {
    item.classList.remove('is-visible');
    item.querySelector('[data-count]').textContent = '1';
  });
}
function showStats() {
  statItems.forEach(item => item.classList.add('is-visible'));
  if (statsStarted) return;
  statsStarted = true;
  if (reducedMotion.matches) {
    statItems.forEach(item => item.querySelector('[data-count]').textContent = item.dataset.countTarget);
    return;
  }
  statsStartTime = performance.now() + 400;
  statsRunning = true;
  statItems.forEach(item => item.querySelector('[data-count]').textContent = '1');
  startAnimation();
}
function updateStats(time) {
  if (!statsRunning) return;
  const progress = clamp((time - statsStartTime) / 2100);
  const eased = 1 - (1 - progress) ** 3;
  statItems.forEach(item => {
    const target = Number(item.dataset.countTarget);
    const value = String(Math.round(1 + (target - 1) * eased));
    const number = item.querySelector('[data-count]');
    if (number.textContent !== value) number.textContent = value;
  });
  if (progress === 1) statsRunning = false;
}
function animate(time) {
  if (measureDirty) measure();
  if (scrollDirty) updateScroll();
  const elapsed = previousTime === null ? 16.67 : Math.min(time - previousTime, 64);
  previousTime = time;
  const easing = 1 - Math.exp(-elapsed / 400);
  currentFrame += (targetFrame - currentFrame) * easing;
  currentScroll += (targetScroll - currentScroll) * easing;
  currentCloudProgress += (targetCloudProgress - currentCloudProgress) * easing;
  currentRouteProgress += (targetRouteProgress - currentRouteProgress) * (1 - Math.exp(-elapsed / 180));
  currentFeaturesProgress += (targetFeaturesProgress - currentFeaturesProgress) * (1 - Math.exp(-elapsed / 320));
  // The smooth curve depends only on scroll, so pointer movement cannot restart it.
  currentCardsProgress = targetCardsProgress;
  paintCards();
  const featuresSettled = Math.abs(targetFeaturesProgress - currentFeaturesProgress) < .0001;
  if (featuresSettled) currentFeaturesProgress = targetFeaturesProgress;
  paintFeatures();
  const routeSettled = Math.abs(targetRouteProgress - currentRouteProgress) < .0001;
  if (routeSettled) currentRouteProgress = targetRouteProgress;
  paintRoute();
  const settled = featuresSettled && routeSettled && Math.abs(targetFrame - currentFrame) < .0001 && Math.abs(targetScroll - currentScroll) < .0001 && Math.abs(targetCloudProgress - currentCloudProgress) < .0001;
  if (settled) {
    currentFrame = targetFrame;
    currentScroll = targetScroll;
    currentCloudProgress = targetCloudProgress;
  }
  if (!reducedMotion.matches) {
    paint();
    if (frameDirty || time - lastDrawTime >= 1000 / 30) {
      drawFrame();
      lastDrawTime = time;
      frameDirty = false;
    }
  }
  updateStats(time);
  if (!settled || statsRunning || scrollDirty || measureDirty) {
    animationFrame = requestAnimationFrame(animate);
  } else {
    animationFrame = null;
    previousTime = null;
  }
}
function startAnimation() {
  if (animationFrame === null) animationFrame = requestAnimationFrame(animate);
}
function scheduleMeasure() {
  measureDirty = true;
  startAnimation();
}
window.addEventListener('scroll', () => {
  if (reducedMotion.matches) return;
  scrollDirty = true;
  startAnimation();
}, { passive: true });
window.addEventListener('resize', scheduleMeasure);
window.addEventListener('pageshow', syncScrollPosition);
if (document.fonts) document.fonts.ready.then(scheduleMeasure);
heroScreen.addEventListener('pointermove', event => {
  if (!finePointer.matches || reducedMotion.matches || event.pointerType === 'touch' || !metrics) return;
  targetFrame = clamp(event.clientX / metrics.width);
  startAnimation();
}, { passive: true });

if ('IntersectionObserver' in window) {
  document.documentElement.classList.add('motion-ready');
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting, boundingClientRect }) => {
      if (target === statistics) {
        if (isIntersecting) showStats();
        else if (boundingClientRect.top >= innerHeight) resetStats();
      } else if (isIntersecting) {
        target.classList.add('is-visible');
      } else if (boundingClientRect.top >= innerHeight) {
        target.classList.remove('is-visible');
      }
    });
  }, { threshold: .12, rootMargin: '0px 0px -8% 0px' });
  revealItems.forEach(item => revealObserver.observe(item));
  revealObserver.observe(statistics);
}
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    statsRunning = false;
    header.style.removeProperty('opacity');
    heroContent.style.removeProperty('opacity');
    revealItems.forEach(item => item.classList.add('is-visible'));
    statItems.forEach(item => {
      item.classList.add('is-visible');
      item.querySelector('[data-count]').textContent = item.dataset.countTarget;
    });
  }
  scheduleMeasure();
});
document.querySelectorAll('a[href="#about"]').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();
    if (reducedMotion.matches) {
      aboutScreen.scrollIntoView({ behavior: 'instant' });
      return;
    }
    if (measureDirty || !metrics) measure();
    window.scrollTo({ top: metrics.trackTop, behavior: 'smooth' });
  });
});
document.querySelectorAll('a[href="#routes"], a[href="#questions"]').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();
    if (measureDirty || !metrics) measure();
    const routesLink = link.getAttribute('href') === '#routes';
    const top = routesLink
      ? metrics.sequenceTop + (cardsEnabled ? metrics.height * 3.05 : 0)
      : document.querySelector('#questions').getBoundingClientRect().top + scrollY - 32;
    window.scrollTo({ top, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  });
});
function syncScrollPosition() {
  measure();
  updateScroll();
  currentFrame = targetFrame;
  currentScroll = targetScroll;
  currentCloudProgress = targetCloudProgress;
  currentRouteProgress = targetRouteProgress;
  currentFeaturesProgress = targetFeaturesProgress;
  currentCardsProgress = targetCardsProgress;
  paintCards();
  if (!reducedMotion.matches) paint();
  paintRoute();
  paintFeatures();
  startAnimation();
}
syncScrollPosition();
