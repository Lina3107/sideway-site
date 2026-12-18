const intro = document.querySelector('.intro-scroll');
const heroScreen = intro.querySelector('.first-screen');
const header = document.querySelector('.header');
const heroLogo = document.querySelector('.hero-logo');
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
const terrainTimeline = document.querySelector('.terrain-timeline-wrap');
const terrainPath = terrainTimeline.querySelector('.terrain-line path');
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
const frameCount = 60;
const atlasCellWidth = innerWidth <= 700 ? 320 : 480;
const atlasCellHeight = atlasCellWidth * 9 / 16;
const atlasDirectory = innerWidth <= 700 ? 'cloud-atlas-mobile' : 'cloud-atlas';
const atlasPadding = 4;
let lastCloudPosition = -1;
const cache = new Map();
const loading = new Set();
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

// Three predecoded alpha atlases replace hundreds of network requests.
function requestFrame(index) {
  const sheet = Math.min(2, Math.floor(Math.max(0, index) / 20));
  if (cache.has(sheet) || loading.has(sheet) || reducedMotion.matches) return;
  loading.add(sheet);
  const image = new Image();
  image.decoding = 'async';
  image.onload = async () => {
    try { await image.decode(); } catch { /* The loaded image can still be drawn. */ }
    loading.delete(sheet);
    cache.set(sheet, image);
    frameDirty = true;
    startAnimation();
  };
  image.onerror = () => { loading.delete(sheet); };
  image.src = `./assets/${atlasDirectory}/${sheet}.webp`;
}
function pumpFrames() {
  for (let sheet = 0; sheet < 3; sheet++) requestFrame(sheet * 20);
}
function drawCloudCell(frame, alpha) {
  const sheet = Math.floor(frame / 20);
  const atlas = cache.get(sheet);
  if (!atlas) return false;
  const cell = frame % 20;
  const x = (cell % 5) * (atlasCellWidth + atlasPadding * 2) + atlasPadding;
  const y = Math.floor(cell / 5) * (atlasCellHeight + atlasPadding * 2) + atlasPadding;
  context.globalAlpha = alpha;
  context.drawImage(atlas, x, y, atlasCellWidth, atlasCellHeight, 0, 0, canvas.width, canvas.height);
  return true;
}
function drawFrame() {
  if (!context || reducedMotion.matches || document.hidden || (targetScroll >= 1 && currentScroll > .999)) return;
  pumpFrames();
  const position = clamp(currentFrame) * (frameCount - 1);
  wantedFrame = Math.floor(position);
  const next = Math.min(frameCount - 1, wantedFrame + 1);
  const fraction = position - wantedFrame;
  if (Math.abs(position - lastCloudPosition) < .001 && !frameDirty) return;
  const hasFirst = cache.has(Math.floor(wantedFrame / 20));
  const hasNext = cache.has(Math.floor(next / 20));
  if (!hasFirst && !hasNext) return; // Hold the previous image until its sheet arrives.
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = 'source-over';
  drawCloudCell(hasFirst ? wantedFrame : next, hasFirst && hasNext ? 1 - fraction : 1);
  if (hasFirst && hasNext && fraction > 0) {
    context.globalCompositeOperation = 'lighter';
    drawCloudCell(next, fraction);
  }
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
  drawnFrame = wantedFrame;
  lastCloudPosition = position;
  canvas.dataset.frame = String(wantedFrame + 1);
}

function measureTerrainLabels() {
  const width = featuresList.clientWidth;
  const height = featuresList.clientHeight;
  const length = terrainPath.getTotalLength();
  const samples = Array.from({ length: 401 }, (_, index) => {
    const point = terrainPath.getPointAtLength(length * index / 400);
    return { x: point.x * width / 1000, y: point.y * height / 180 };
  });
  const gap = innerWidth <= 700 ? 18 : 20;
  const layouts = featureSteps.map((step, index) => {
    const label = step.querySelector('.feature-content');
    const labelWidth = label.offsetWidth;
    const labelHeight = label.offsetHeight;
    const markerX = step.offsetLeft;
    const markerY = step.offsetTop;
    const radius = parseFloat(getComputedStyle(step, '::after').width) / 2;
    const below = index !== 1;
    const desiredLeft = index === 0 ? markerX - labelWidth / 2 - 12 : index === 1 ? markerX + 4 : markerX - labelWidth - 4;
    const left = Math.max(16, Math.min(width - labelWidth - 16, desiredLeft));
    const underneath = samples.filter(point => point.x >= left - 2 && point.x <= left + labelWidth + 2);
    const edge = below
      ? Math.max(markerY + radius, ...underneath.map(point => point.y))
      : Math.min(markerY - radius, ...underneath.map(point => point.y));
    const top = below ? edge + gap : edge - gap - labelHeight;
    return { label, x: left - markerX, y: top - markerY };
  });
  layouts.forEach(({ label, x, y }) => {
    label.style.setProperty('--terrain-label-x', `${x.toFixed(2)}px`);
    label.style.setProperty('--terrain-label-y', `${y.toFixed(2)}px`);
  });
}

// Layout is read only on resize/font load, never after writes in a scroll event.
function measure() {
  const width = innerWidth;
  const height = width <= 700 ? heroScreen.clientHeight : innerHeight;
  cardsEnabled = false; // The new category layout stays in the normal page flow.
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
    mapTop: worldMap.getBoundingClientRect().top + scrollY - trackTop,
    mapHeight: worldMap.offsetHeight,
    visibleMapHeight: worldMap.querySelector('.world-map-crop').offsetHeight,
    featuresTop: featuresList.getBoundingClientRect().top + scrollY - trackTop,
    featuresTravel: height * .52,
    cloudDistance: Math.max(1, trackTop - introTop - height),
    transitionDistance: height
  };
  const logoWidth = heroLogo.offsetWidth;
  const coordinatesImage = worldMap.querySelector('.map-coordinates image');
  const coordinatesSource = width <= 700
    ? './assets/map-coordinates-mobile.svg?v=96'
    : './pics/Group 160.svg?v=lines57';
  if (coordinatesImage.getAttribute('href') !== coordinatesSource) {
    coordinatesImage.setAttribute('href', coordinatesSource);
  }
  const dockWidth = width <= 700 ? 100 : Math.min(150, Math.max(110, width * .10));
  metrics.logoScale = dockWidth / logoWidth;
  metrics.logoStartTop = parseFloat(getComputedStyle(heroLogo).top);
  const dockHeight = heroLogo.offsetHeight * metrics.logoScale;
  metrics.logoDockTop = (header.offsetHeight - dockHeight) / 2;
  measureTerrainLabels();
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
  paintDockedMenu();
  const mapViewportTop = contentTop + m.mapTop;
  // Trace the hidden left-hand coastline before entry so the first visible crest
  // already has a line when it crosses the bottom of the viewport.
  const mapTravel = (m.height - mapViewportTop) / (m.height + m.visibleMapHeight);
  targetRouteProgress = m.width <= 700
    ? clamp((m.height - mapViewportTop) / (m.height + m.visibleMapHeight))
    : clamp(.60 + mapTravel * .40);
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
function paintDockedMenu() {
  const progress = clamp(scrollY / Math.max(1, metrics.height * .65));
  const eased = progress * progress * (3 - 2 * progress);
  heroLogo.style.setProperty('--logo-scale', String(1 + (metrics.logoScale - 1) * eased));
  heroLogo.style.setProperty('--logo-y', `${(metrics.logoDockTop - metrics.logoStartTop) * eased}px`);
  header.style.setProperty('--menu-darkness', String(clamp((eased - .2) / .8)));
  heroContent.style.setProperty('--hero-details-opacity', String(reducedMotion.matches ? 1 : 1 - eased));
}
function paint() {
  clouds.style.opacity = String((.26 + currentCloudProgress * .62) * (1 - currentScroll));
  canvas.style.transform = `scale(${1.9 - currentCloudProgress * .25})`;
  const opacity = String(1 - currentScroll * .35);
  header.style.opacity = "1";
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

// A shared line advances left to right, then each marker and label appears.
function paintFeatures() {
  const progress = reducedMotion.matches ? 3 : currentFeaturesProgress;
  if (Math.abs(progress - lastFeaturesProgress) < .00005) return;
  const positions = [.141, .491, .825];
  const knots = [[0, 0], [.4, positions[0]], [.85, positions[0]],
    [1.45, positions[1]], [1.85, positions[1]],
    [2.45, positions[2]], [2.85, positions[2]], [3, 1]];
  let line = 1;
  for (let i = 1; i < knots.length; i++) {
    if (progress <= knots[i][0]) {
      const [from, x] = knots[i - 1];
      const [to, y] = knots[i];
      line = x + (y - x) * clamp((progress - from) / (to - from));
      break;
    }
  }
  featuresList.style.setProperty('--timeline-line', String(line));
  terrainTimeline.style.setProperty('--timeline-line', String(line));
  featureSteps.forEach((step, index) => {
    const arrival = [.4, 1.45, 2.45][index];
    const marker = clamp((progress - arrival) / .16);
    const text = clamp((progress - arrival - .16) / .24);
    step.style.setProperty('--marker-progress', String(marker * marker * (3 - 2 * marker)));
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
const laterEntries = [...document.querySelectorAll('.category-sequence .reveal, .audience .reveal, .site-footer .reveal')];
categoryCards.forEach((card, index) => card.style.setProperty('--card-order', String(index)));
laterEntries.forEach(element => {
  element.classList.remove('reveal', 'is-visible');
  element.classList.add('scroll-entry');
  element.style.removeProperty('--reveal-delay');
});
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
  currentRouteProgress += (targetRouteProgress - currentRouteProgress) * (1 - Math.exp(-elapsed / (metrics.width <= 700 ? 450 : 180)));
  currentFeaturesProgress += (targetFeaturesProgress - currentFeaturesProgress) * (1 - Math.exp(-elapsed / 240));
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
  if (reducedMotion.matches) { paintDockedMenu(); return; }
  scrollDirty = true;
  startAnimation();
}, { passive: true });
let measuredWindowWidth = innerWidth;
window.addEventListener('resize', () => {
  // Mobile browser chrome and keyboards resize the visual viewport, not the layout.
  if (innerWidth <= 700 && innerWidth === measuredWindowWidth) return;
  measuredWindowWidth = innerWidth;
  scheduleMeasure();
});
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
document.querySelectorAll('a[href="#routes"], a[href="#early-access"]').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();
    if (measureDirty || !metrics) measure();
    const routesLink = link.getAttribute('href') === '#routes';
    const top = routesLink
      ? metrics.sequenceTop + (cardsEnabled ? metrics.height * 3.05 : 0) - header.offsetHeight - 24
      : document.querySelector('#early-access').getBoundingClientRect().top + scrollY - header.offsetHeight - 24;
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

categoryCards.forEach(card => {
  card.addEventListener('click', () => {
    if (document.documentElement.classList.contains('mobile-cards-active')) return;
    card.setAttribute('aria-pressed', String(card.getAttribute('aria-pressed') !== 'true'));
  });
});

const audienceRows = [...document.querySelectorAll('.audience-row')];
const audienceSection = document.querySelector('.audience');
let audienceActiveIndex = -2;
let audienceScrollFrame = null;
function updateAudienceOnScroll() {
  audienceScrollFrame = null;
  // Use the section's stable top, not moving row boundaries.
  const top = audienceSection.getBoundingClientRect().top;
  const viewportHeight = metrics.height;
  const step = Math.max(viewportHeight * .22, innerWidth * .07);
  const travel = viewportHeight * .72 - top;
  let index = travel < 0 ? -1 : Math.min(audienceRows.length - 1, Math.floor(travel / step));
  if (innerWidth <= 700) {
    index = -1;
    audienceRows.forEach((row, i) => {
      if (row.getBoundingClientRect().top <= viewportHeight * .68) index = i;
    });
  }
  if (index === audienceActiveIndex) return;
  audienceActiveIndex = index;
  audienceRows.forEach((row, i) => {
    const active = reducedMotion.matches || i === index;
    row.classList.toggle('is-open', active);
    row.querySelector('.audience-description').setAttribute('aria-hidden', String(!active));
  });
}
function scheduleAudienceScroll() {
  if (audienceScrollFrame === null) audienceScrollFrame = requestAnimationFrame(updateAudienceOnScroll);
}
window.addEventListener('scroll', scheduleAudienceScroll, { passive: true });
window.addEventListener('resize', scheduleAudienceScroll);
window.addEventListener('pageshow', scheduleAudienceScroll);
if (document.fonts) document.fonts.ready.then(scheduleAudienceScroll);
scheduleAudienceScroll();

// Later sections reveal directly with scroll distance, rather than a timed fade.
let laterEntryFrame = null;
const mobileEntryProgress = new WeakMap();
function layoutDocumentTop(element) {
  let top = 0;
  for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
  return top;
}
function paintLaterEntries() {
  laterEntryFrame = null;
  const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
  const states = laterEntries.map(element => {
    const cardIndex = categoryCards.indexOf(element);
    if (cardIndex >= 0 && document.documentElement.classList.contains('mobile-cards-active')) {
      return [element, 1, 0];
    }
    const viewportHeight = metrics.height;
    const column = innerWidth <= 1000 ? cardIndex % 2 : cardIndex;
    const stagger = cardIndex >= 0 && innerWidth > 700 ? column * viewportHeight * .16 : 0;
    const start = cardIndex >= 0 ? .85 : .94;
    const distance = cardIndex >= 0 ? .22 : .25;
    const top = layoutDocumentTop(element) - scrollY;
    const progress = reducedMotion.matches || atBottom ? 1 : clamp((viewportHeight * start - top - stagger) / (viewportHeight * distance));
    let eased = progress * progress * (3 - 2 * progress);
    let cardEntered = false;
    if (cardIndex >= 0) {
      cardEntered = element.classList.contains('card-entered') || reducedMotion.matches || atBottom || top <= viewportHeight * .9;
      eased = cardEntered ? 1 : 0;
    }
    if (innerWidth <= 700) {
      eased = Math.max(mobileEntryProgress.get(element) || 0, eased);
      mobileEntryProgress.set(element, eased);
    }
    let parallax = null;
    if (cardIndex >= 0) {
      // Layout positions exclude transforms, so movement cannot feed back into itself.
      const depth = Math.max(-1, Math.min(1, (viewportHeight * .5 - top - element.offsetHeight * .5) / viewportHeight));
      const amplitude = innerWidth <= 700 ? 8 : innerWidth <= 1000 ? 14 : 26;
      parallax = reducedMotion.matches ? 0 : depth * amplitude * [.7, -1, .6][cardIndex] * eased;
    }
    return [element, eased, parallax, cardEntered];
  });
  states.forEach(([element, progress, parallax, cardEntered]) => {
    if (cardEntered) element.classList.add('card-entered');
    element.style.setProperty('--entry-progress', String(progress));
    if (parallax !== null) element.style.setProperty('--card-parallax-y', `${parallax.toFixed(2)}px`);
  });
}
function scheduleLaterEntries() {
  if (laterEntryFrame === null) laterEntryFrame = requestAnimationFrame(paintLaterEntries);
}
window.addEventListener('scroll', scheduleLaterEntries, { passive: true });
window.addEventListener('resize', scheduleLaterEntries);
window.addEventListener('pageshow', scheduleLaterEntries);
if (document.fonts) document.fonts.ready.then(scheduleLaterEntries);
scheduleLaterEntries();
