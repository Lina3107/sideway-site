const intro = document.querySelector('.intro-scroll');
const heroScreen = intro.querySelector('.first-screen');
const placesScreen = document.querySelector('.places-screen');
const placesStage = document.querySelector('.places-stage');
const placesPhotos = [...document.querySelectorAll('.places-photo')];
let targetPhotoProgress = 0;
let currentPhotoProgress = 0;
let photoStageHeight = 0;
let photoHeights = [];

const placesNumber = document.querySelector('.places-number');
const placesCounter = document.querySelector('.places-counter');
const canvas = intro.querySelector('.cloud-canvas');
const context = canvas.getContext('2d', { alpha: false });
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const frameCount = 300;
const cache = new Map();
const clamp = value => Math.min(1, Math.max(0, value));
let targetFrame = 0;
let currentFrame = 0;
let targetScroll = 0;
let currentScroll = 0;
let targetCloudProgress = 0;
let currentCloudProgress = 0;
let targetMapProgress = 0;
let currentMapProgress = 0;
let counterStarted = false;
let counterAnimation = null;
let animationFrame = null;
let previousTime = null;
let drawnFrame = -1;
let wantedFrame = 0;

function finishCounter() {
  cancelAnimationFrame(counterAnimation);
  counterAnimation = null;
  placesCounter.textContent = '10000+';
  placesNumber.dataset.count = '10000';
  placesNumber.classList.remove('is-counting');
}

function startCounter() {
  counterStarted = true;
  if (reducedMotion.matches) {
    finishCounter();
    return;
  }
  let startTime = null;
  placesCounter.textContent = '1';
  placesNumber.dataset.count = '1';
  placesNumber.classList.add('is-counting');
  function tick(time) {
    if (startTime === null) startTime = time;
    const progress = clamp((time - startTime) / 1400);
    // Give each new decimal place time to appear, expanding from the left.
    const value = Math.min(10000, Math.floor(10 ** (progress * 4)));
    placesCounter.textContent = String(value);
    placesNumber.dataset.count = String(value);
    if (progress < 1) counterAnimation = requestAnimationFrame(tick);
    else finishCounter();
  }
  counterAnimation = requestAnimationFrame(tick);
}

function updateCounter(placesBounds) {
  // Replay only after the visitor returns to the first screen.
  if (placesBounds.top >= innerHeight) {
    cancelAnimationFrame(counterAnimation);
    counterAnimation = null;
    counterStarted = false;
    placesNumber.classList.remove('is-counting');
    return;
  }
  const numberBounds = placesNumber.getBoundingClientRect();
  if (!counterStarted && numberBounds.top < innerHeight * .9 && numberBounds.bottom > 0) startCounter();
}

// Keep only a small neighbourhood decoded, rather than 300 full-size images.
function loadFrame(index) {
  index = Math.max(0, Math.min(frameCount - 1, index));
  if (cache.has(index)) {
    const record = cache.get(index);
    cache.delete(index);
    cache.set(index, record);
    return record;
  }
  const image = new Image();
  image.decoding = 'async';
  const record = { image, ready: false };
  cache.set(index, record);
  image.onload = () => {
    record.ready = true;
    if (!reducedMotion.matches && (index === wantedFrame || drawnFrame < 0)) drawFrame();
  };
  image.onerror = () => cache.delete(index);
  image.src = `./assets/cloud-frames/${String(index + 1).padStart(6, '0')}.jpg`;
  while (cache.size > 24) cache.delete(cache.keys().next().value);
  return record;
}

function drawFrame() {
  if (!context) return;
  wantedFrame = Math.round(currentFrame * (frameCount - 1));
  const requested = loadFrame(wantedFrame);
  let nearest = requested.ready ? wantedFrame : -1;
  if (nearest < 0) {
    for (const [index, record] of cache) {
      if (record.ready && (nearest < 0 || Math.abs(index - wantedFrame) < Math.abs(nearest - wantedFrame))) nearest = index;
    }
  }
  if (nearest >= 0 && nearest !== drawnFrame) {
    context.drawImage(cache.get(nearest).image, 0, 0, canvas.width, canvas.height);
    drawnFrame = nearest;
    canvas.dataset.frame = String(nearest + 1);
  }
  const direction = targetFrame >= currentFrame ? 1 : -1;
  for (let step = 1; step <= 3; step++) loadFrame(wantedFrame + step * direction);
}

function paint() {
  const cloudExit = 1 - currentScroll;
  intro.style.setProperty('--cloud-opacity', String((.26 + currentCloudProgress * .62) * cloudExit));
  intro.style.setProperty('--cloud-scale', String(1.9 - currentCloudProgress * .25));
  intro.style.setProperty('--hero-content-opacity', String(1 - clamp(currentScroll / .4)));
  placesScreen.style.setProperty('--map-dash', String(1 - currentMapProgress));
  placesPhotos.forEach((photo, index) => {
    const progress = clamp((currentPhotoProgress - index * .16) / .68);
    const y = (1 - progress) * (photoStageHeight + 40) - progress * (photoHeights[index] + 60);
    photo.style.transform = `translate3d(0, ${y}px, 0)`;
  });
  drawFrame();
}

function animate(time) {
  const elapsed = previousTime === null ? 16.67 : Math.min(time - previousTime, 64);
  previousTime = time;
  const easing = 1 - Math.exp(-elapsed / 400);
  currentFrame += (targetFrame - currentFrame) * easing;
  currentScroll += (targetScroll - currentScroll) * easing;
  currentCloudProgress += (targetCloudProgress - currentCloudProgress) * easing;
  currentMapProgress += (targetMapProgress - currentMapProgress) * easing;
  const photoEasing = 1 - Math.exp(-elapsed / 650);
  currentPhotoProgress += (targetPhotoProgress - currentPhotoProgress) * photoEasing;
  const settled = Math.abs(targetPhotoProgress - currentPhotoProgress) < .0001 && Math.abs(targetFrame - currentFrame) < .0001 && Math.abs(targetScroll - currentScroll) < .0001 && Math.abs(targetCloudProgress - currentCloudProgress) < .0001 && Math.abs(targetMapProgress - currentMapProgress) < .0001;
  if (settled) {
    currentPhotoProgress = targetPhotoProgress;
    currentFrame = targetFrame;
    currentScroll = targetScroll;
    currentCloudProgress = targetCloudProgress;
    currentMapProgress = targetMapProgress;
  }
  paint();
  if (settled) {
    animationFrame = null;
    previousTime = null;
  } else {
    animationFrame = requestAnimationFrame(animate);
  }
}

function startAnimation() {
  if (!reducedMotion.matches && animationFrame === null) animationFrame = requestAnimationFrame(animate);
}

function updateScroll() {
  const placesBounds = placesScreen.getBoundingClientRect();
  updateCounter(placesBounds);
  if (reducedMotion.matches) return;
  photoStageHeight = placesStage.offsetHeight;
  photoHeights = placesPhotos.map(photo => photo.offsetHeight);
  targetPhotoProgress = clamp((-placesBounds.top - innerHeight * .45) / (innerHeight * 3.2));
  const introBounds = intro.getBoundingClientRect();
  const heroHeight = heroScreen.offsetHeight;
  const cloudDistance = Math.max(1, placesBounds.top - introBounds.top - innerHeight);
  const scrolled = Math.max(0, -introBounds.top);
  targetCloudProgress = clamp(scrolled / cloudDistance);
  targetScroll = clamp((scrolled - cloudDistance) / Math.max(1, innerHeight));

  // The clipped section follows native scrolling. Its backing photograph must
  // follow that same geometry, independently of the eased cloud animation.
  const diagonal = getComputedStyle(placesScreen).getPropertyValue('--diagonal-height').trim();
  const diagonalHeight = parseFloat(diagonal) * (diagonal.endsWith('vw') ? innerWidth / 100 : 1);
  targetMapProgress = clamp((innerHeight * .55 - placesBounds.top) / (innerHeight * .55 + diagonalHeight));
  const coveredFrom = placesBounds.top + diagonalHeight;
  const naturalTop = Math.max(introBounds.top, Math.min(0, introBounds.bottom - heroHeight));
  const requiredBottom = Math.max(0, Math.min(innerHeight, coveredFrom));
  const maximumExit = Math.max(0, naturalTop + heroHeight - requiredBottom - 3);
  const heroExit = Math.min(targetScroll * heroHeight * .85, maximumExit);
  intro.style.setProperty('--hero-exit-y', `${-heroExit}px`);

  targetFrame = targetCloudProgress;
  startAnimation();
}

// The reference scrubs the cloud sequence horizontally with the pointer.
// Scrolling also scrubs it, so the same effect works on touch screens.
heroScreen.addEventListener('pointermove', event => {
  if (!finePointer.matches || reducedMotion.matches || event.pointerType === 'touch') return;
  const bounds = heroScreen.getBoundingClientRect();
  targetFrame = clamp((event.clientX - bounds.left) / bounds.width);
  startAnimation();
}, { passive: true });

window.addEventListener('scroll', updateScroll, { passive: true });
window.addEventListener('resize', updateScroll);
placesPhotos.forEach(photo => photo.addEventListener('load', updateScroll));
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    cancelAnimationFrame(animationFrame);
    animationFrame = null;
    previousTime = null;
    finishCounter();
    placesPhotos.forEach(photo => photo.style.removeProperty('transform'));
  } else {
    updateScroll();
  }
});
if (!reducedMotion.matches) {
  loadFrame(0);
  updateScroll();
}

// The introduction now leads into the next screen.
document.querySelector('.explore').addEventListener('click', () => {
  document.querySelector('#about').scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
});
document.querySelector('.navigation-link[aria-label="О проекте"]').addEventListener('click', () => {
  document.querySelector('#about').scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
});
