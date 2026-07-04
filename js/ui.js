// Shared UI feedback: toasts, screen-reader announcements, coin particles.

export const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const TOAST_VISIBLE_MS = 2800;
const COIN_FLIGHT_BASE_MS = 750;
const COIN_FLIGHT_JITTER_MS = 350;

const toastElement = document.getElementById('toast');
const announcerElement = document.getElementById('sr-announcer');
let toastHideTimer = 0;

export function showToast(message) {
  toastElement.textContent = message;
  toastElement.classList.add('is-visible');
  clearTimeout(toastHideTimer);
  toastHideTimer = setTimeout(() => toastElement.classList.remove('is-visible'), TOAST_VISIBLE_MS);
}

export function announce(message) {
  announcerElement.textContent = message;
}

export function coinBurstAt(originX, originY, coinCount) {
  if (reducedMotionQuery.matches) return;
  for (let coinIndex = 0; coinIndex < coinCount; coinIndex += 1) {
    const coinElement = document.createElement('div');
    coinElement.className = 'coin-particle';
    coinElement.style.left = `${originX}px`;
    coinElement.style.top = `${originY}px`;
    document.body.append(coinElement);

    const throwAngle = Math.PI * (1.15 + 0.7 * Math.random());
    const throwDistance = 70 + 130 * Math.random();
    const peakX = Math.cos(throwAngle) * throwDistance;
    const peakY = Math.sin(throwAngle) * throwDistance;
    const coinFlight = coinElement.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${peakX}px, ${peakY}px) scale(1.1)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${peakX * 1.3}px, ${peakY + 160}px) scale(0.7)`, opacity: 0 },
      ],
      { duration: COIN_FLIGHT_BASE_MS + COIN_FLIGHT_JITTER_MS * Math.random(), easing: 'cubic-bezier(.2,.6,.4,1)' },
    );
    coinFlight.onfinish = () => coinElement.remove();
  }
}
