// Midas Fortune: 3-reel, single-payline slot engine.
// Reels are symbol strips translated on the compositor; outcomes are decided
// up front and the animation stops each reel on the chosen index.

import {
  getWalletSnapshot, tryDebit, creditWin, subscribeWallet,
  formatAmount, currencyLabel,
} from './wallet.js';
import { showToast, announce, coinBurstAt, reducedMotionQuery } from './ui.js';

const BASE_STRIP = [
  'cherry', 'bell', 'bar', 'seven', 'cherry', 'diamond', 'bar', 'bell', 'cherry',
  'crown', 'bar', 'bell', 'diamond', 'cherry', 'seven', 'bell', 'bar', 'cherry',
];
const STRIP_LENGTH = BASE_STRIP.length;
// Each reel window shows 3 rows; 4 strip copies plus 2 spare cells cover every
// stop index without the strip running out of cells mid-travel.
const STRIP_COPIES = 4;

const PAYTABLE = Object.freeze({ crown: 50, seven: 25, diamond: 15, bell: 8, bar: 5, cherry: 3 });
const TWO_CHERRY_MULTIPLIER = 2;
const ONE_CHERRY_MULTIPLIER = 1;
const BIG_WIN_THRESHOLD = 20;

const BET_LADDERS = Object.freeze({
  gc: [100, 250, 500, 1000, 2500],
  sc: [25, 50, 100, 200, 500],
});

const REEL_SPIN_DURATIONS_MS = [1300, 1750, 2200];
const REDUCED_SPIN_DURATIONS_MS = [220, 300, 380];
const ANTICIPATION_EXTRA_MS = 650;
const SETTLE_DELAY_MS = 130;
const REEL_STOP_FALLBACK_SLACK_MS = 400;
const WIN_COIN_COUNT = 14;
const BIG_WIN_COIN_COUNT = 26;

function rotateStrip(sourceStrip, rotateBy) {
  return sourceStrip.slice(rotateBy).concat(sourceStrip.slice(0, rotateBy));
}

const REEL_STRIPS = [BASE_STRIP, rotateStrip(BASE_STRIP, 7), rotateStrip(BASE_STRIP, 13)];

const slotWindow = document.getElementById('slot-window');
const reelElements = [...slotWindow.querySelectorAll('.reel')];
const stripElements = reelElements.map((reel) => reel.querySelector('.reel-strip'));
const spinButton = document.getElementById('spin-btn');
const betMinusButton = document.getElementById('bet-minus');
const betPlusButton = document.getElementById('bet-plus');
const betAmountLabel = document.getElementById('bet-amount');
const slotBalanceLabel = document.getElementById('slot-balance');
const winReadout = document.getElementById('win-readout');
const bigWinOverlay = document.getElementById('bigwin-overlay');
const bigWinAmountLabel = document.getElementById('bigwin-amount');

let reelStopIndexes = REEL_STRIPS.map((strip) => Math.floor(Math.random() * strip.length));
let betLevelIndex = 0;
let isSpinning = false;
let cellHeightPx = 0;
let bigWinHideTimer = 0;

function buildReelStrips() {
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const xlinkNamespace = 'http://www.w3.org/1999/xlink';
  stripElements.forEach((stripElement, reelIndex) => {
    const strip = REEL_STRIPS[reelIndex];
    const cellSymbols = [];
    for (let copyIndex = 0; copyIndex < STRIP_COPIES; copyIndex += 1) cellSymbols.push(...strip);
    cellSymbols.push(strip[0], strip[1]);

    for (const symbolName of cellSymbols) {
      const cellElement = document.createElement('div');
      cellElement.className = 'reel-cell';
      const symbolSvg = document.createElementNS(svgNamespace, 'svg');
      const symbolUse = document.createElementNS(svgNamespace, 'use');
      symbolUse.setAttribute('href', `#sym-${symbolName}`);
      symbolUse.setAttributeNS(xlinkNamespace, 'xlink:href', `#sym-${symbolName}`);
      symbolSvg.append(symbolUse);
      cellElement.append(symbolSvg);
      stripElement.append(cellElement);
    }
  });
}

function measureCellHeight() {
  cellHeightPx = stripElements[0].firstElementChild.getBoundingClientRect().height;
}

function canonicalOffsetPx(stopIndex) {
  // Rest position keeps the stop symbol on the middle row of strip copy 1,
  // leaving full copies above and below for the next spin's travel.
  return -cellHeightPx * (STRIP_LENGTH + stopIndex - 1);
}

function snapReelToCanonical(reelIndex) {
  const stripElement = stripElements[reelIndex];
  stripElement.style.transition = 'none';
  stripElement.style.transform = `translate3d(0, ${canonicalOffsetPx(reelStopIndexes[reelIndex])}px, 0)`;
}

function spinTargetOffsetPx(stopIndex) {
  const targetCopyIndex = reducedMotionQuery.matches ? 2 : 3;
  return -cellHeightPx * (targetCopyIndex * STRIP_LENGTH + stopIndex - 1);
}

function currentBetAmount() {
  const { activeCurrency } = getWalletSnapshot();
  return BET_LADDERS[activeCurrency][betLevelIndex];
}

function renderBetControls() {
  const { activeCurrency } = getWalletSnapshot();
  betAmountLabel.textContent = formatAmount(activeCurrency, currentBetAmount());
  betMinusButton.disabled = isSpinning || betLevelIndex === 0;
  betPlusButton.disabled = isSpinning || betLevelIndex === BET_LADDERS.gc.length - 1;
  spinButton.disabled = isSpinning;
}

function renderSlotBalance(walletSnapshot) {
  const balance = walletSnapshot.activeCurrency === 'gc' ? walletSnapshot.gcBalance : walletSnapshot.scCents;
  slotBalanceLabel.textContent =
    `${formatAmount(walletSnapshot.activeCurrency, balance)} ${walletSnapshot.activeCurrency.toUpperCase()}`;
}

function middleRowSymbols() {
  return reelStopIndexes.map((stopIndex, reelIndex) => REEL_STRIPS[reelIndex][stopIndex]);
}

function evaluateMultiplier(lineSymbols) {
  const [first, second, third] = lineSymbols;
  if (first === second && second === third) return PAYTABLE[first];
  const cherryCount = lineSymbols.filter((symbolName) => symbolName === 'cherry').length;
  if (cherryCount === 2) return TWO_CHERRY_MULTIPLIER;
  if (cherryCount === 1) return ONE_CHERRY_MULTIPLIER;
  return 0;
}

function highlightWinningCells(lineSymbols, isThreeOfAKind) {
  reelElements.forEach((reelElement, reelIndex) => {
    if (!isThreeOfAKind && lineSymbols[reelIndex] !== 'cherry') return;
    const middleCellIndex = STRIP_LENGTH + reelStopIndexes[reelIndex];
    stripElements[reelIndex].children[middleCellIndex].classList.add('is-winning');
  });
}

function clearWinHighlights() {
  for (const winningCell of slotWindow.querySelectorAll('.reel-cell.is-winning')) {
    winningCell.classList.remove('is-winning');
  }
}

function rollUpWinReadout(currencyCode, payoutAmount) {
  const rollUpStart = performance.now();
  const rollUpDurationMs = reducedMotionQuery.matches ? 0 : 700;
  const paintFrame = (frameTime) => {
    const progress = rollUpDurationMs === 0 ? 1 : Math.min(1, (frameTime - rollUpStart) / rollUpDurationMs);
    const shownAmount = Math.round(payoutAmount * progress);
    winReadout.textContent = `WIN ${formatAmount(currencyCode, shownAmount)} ${currencyCode.toUpperCase()}`;
    if (progress < 1) requestAnimationFrame(paintFrame);
  };
  requestAnimationFrame(paintFrame);
}

function showBigWin(currencyCode, payoutAmount) {
  bigWinAmountLabel.textContent = `${formatAmount(currencyCode, payoutAmount)} ${currencyCode.toUpperCase()}`;
  bigWinOverlay.hidden = false;
  clearTimeout(bigWinHideTimer);
  bigWinHideTimer = setTimeout(() => { bigWinOverlay.hidden = true; }, 2800);
}

function settleSpin(stakeCurrency, stakeAmount) {
  reelStopIndexes.forEach((_, reelIndex) => snapReelToCanonical(reelIndex));

  const lineSymbols = middleRowSymbols();
  const winMultiplier = evaluateMultiplier(lineSymbols);
  const payoutAmount = stakeAmount * winMultiplier;

  if (payoutAmount > 0) {
    creditWin(stakeCurrency, payoutAmount);
    const isThreeOfAKind = lineSymbols[0] === lineSymbols[1] && lineSymbols[1] === lineSymbols[2];
    highlightWinningCells(lineSymbols, isThreeOfAKind);
    rollUpWinReadout(stakeCurrency, payoutAmount);
    const windowRect = slotWindow.getBoundingClientRect();
    coinBurstAt(windowRect.left + windowRect.width / 2, windowRect.top + windowRect.height / 2,
      winMultiplier >= BIG_WIN_THRESHOLD ? BIG_WIN_COIN_COUNT : WIN_COIN_COUNT);
    if (winMultiplier >= BIG_WIN_THRESHOLD) showBigWin(stakeCurrency, payoutAmount);
    announce(`Won ${formatAmount(stakeCurrency, payoutAmount)} ${currencyLabel(stakeCurrency)}`);
  } else {
    announce('No win');
  }

  isSpinning = false;
  renderBetControls();
}

function waitForReelStop(reelIndex, spinDurationMs) {
  const stripElement = stripElements[reelIndex];
  return new Promise((resolve) => {
    let resolved = false;
    const finish = () => {
      if (resolved) return;
      resolved = true;
      stripElement.removeEventListener('transitionend', finish);
      reelElements[reelIndex].classList.remove('is-spinning', 'is-anticipating');
      resolve();
    };
    stripElement.addEventListener('transitionend', finish);
    // Background tabs can swallow transitionend; the timer keeps the game consistent.
    setTimeout(finish, spinDurationMs + REEL_STOP_FALLBACK_SLACK_MS);
  });
}

async function spin() {
  if (isSpinning) return;
  const { activeCurrency } = getWalletSnapshot();
  const stakeAmount = currentBetAmount();
  if (!tryDebit(activeCurrency, stakeAmount)) {
    showToast(`Not enough ${currencyLabel(activeCurrency)}. Claim the daily chest in the lobby.`);
    return;
  }

  isSpinning = true;
  renderBetControls();
  clearWinHighlights();
  winReadout.textContent = '';

  const nextStopIndexes = REEL_STRIPS.map((strip) => Math.floor(Math.random() * strip.length));
  const spinDurations = (reducedMotionQuery.matches ? REDUCED_SPIN_DURATIONS_MS : REEL_SPIN_DURATIONS_MS)
    .slice();

  // Two matching reels already locked in: stretch the last reel for suspense.
  const anticipationActive = !reducedMotionQuery.matches
    && REEL_STRIPS[0][nextStopIndexes[0]] === REEL_STRIPS[1][nextStopIndexes[1]];
  if (anticipationActive) spinDurations[2] += ANTICIPATION_EXTRA_MS;

  reelStopIndexes.forEach((_, reelIndex) => snapReelToCanonical(reelIndex));
  // Force style flush so the transition below animates from the snapped position.
  void slotWindow.offsetHeight;

  const reelStopPromises = stripElements.map((stripElement, reelIndex) => {
    reelElements[reelIndex].classList.add('is-spinning');
    if (anticipationActive && reelIndex === 2) {
      setTimeout(() => reelElements[2].classList.add('is-anticipating'), spinDurations[1]);
    }
    stripElement.style.transition =
      `transform ${spinDurations[reelIndex]}ms cubic-bezier(.15,.6,.25,1.06)`;
    stripElement.style.transform = `translate3d(0, ${spinTargetOffsetPx(nextStopIndexes[reelIndex])}px, 0)`;
    return waitForReelStop(reelIndex, spinDurations[reelIndex]);
  });

  reelStopIndexes = nextStopIndexes;
  await Promise.all(reelStopPromises);
  setTimeout(() => settleSpin(activeCurrency, stakeAmount), SETTLE_DELAY_MS);
}

export function initSlot() {
  buildReelStrips();
  measureCellHeight();
  reelStopIndexes.forEach((_, reelIndex) => snapReelToCanonical(reelIndex));

  const reelResizeObserver = new ResizeObserver(() => {
    if (isSpinning) return;
    measureCellHeight();
    reelStopIndexes.forEach((_, reelIndex) => snapReelToCanonical(reelIndex));
  });
  reelResizeObserver.observe(reelElements[0]);

  spinButton.addEventListener('click', spin);
  betMinusButton.addEventListener('click', () => {
    betLevelIndex = Math.max(0, betLevelIndex - 1);
    renderBetControls();
  });
  betPlusButton.addEventListener('click', () => {
    betLevelIndex = Math.min(BET_LADDERS.gc.length - 1, betLevelIndex + 1);
    renderBetControls();
  });
  bigWinOverlay.addEventListener('click', () => { bigWinOverlay.hidden = true; });

  subscribeWallet((walletSnapshot) => {
    renderSlotBalance(walletSnapshot);
    renderBetControls();
  });
}
