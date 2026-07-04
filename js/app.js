// App shell: view switching, lobby interactions, wallet header, PWA registration.

import {
  subscribeWallet, setActiveCurrency, claimDailyChest, isDailyChestClaimed,
  resetDemoBalances, formatAmount, DAILY_CHEST_REWARD,
} from './wallet.js';
import { showToast, coinBurstAt } from './ui.js';
import { initSlot } from './slot.js';

const STAGE_TWO_MESSAGE = 'Coming in the full demo. This build ships the lobby and Midas Fortune.';

const lobbyView = document.getElementById('view-lobby');
const slotView = document.getElementById('view-slot');
const backButton = document.getElementById('back-btn');
const spinButton = document.getElementById('spin-btn');
const gcBalanceLabel = document.getElementById('balance-gc');
const scBalanceLabel = document.getElementById('balance-sc');
const gcSegment = document.getElementById('cur-gc');
const scSegment = document.getElementById('cur-sc');
const dailyClaimButton = document.getElementById('daily-claim');
const dailySubLabel = document.getElementById('daily-sub');

function openView(viewName) {
  document.body.dataset.view = viewName;
  lobbyView.hidden = viewName !== 'lobby';
  slotView.hidden = viewName !== 'slot';
  // preventScroll: focusing SPIN must not scroll the overflow-hidden shell
  if (viewName === 'slot') spinButton.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function renderHeaderBalances(walletSnapshot) {
  gcBalanceLabel.textContent = formatAmount('gc', walletSnapshot.gcBalance);
  scBalanceLabel.textContent = formatAmount('sc', walletSnapshot.scCents);
  gcSegment.setAttribute('aria-pressed', String(walletSnapshot.activeCurrency === 'gc'));
  scSegment.setAttribute('aria-pressed', String(walletSnapshot.activeCurrency === 'sc'));
}

function renderDailyChest() {
  const alreadyClaimed = isDailyChestClaimed();
  dailyClaimButton.disabled = alreadyClaimed;
  dailyClaimButton.textContent = alreadyClaimed ? 'Claimed' : 'Claim';
  dailySubLabel.textContent = alreadyClaimed
    ? 'Back tomorrow'
    : `${formatAmount('gc', DAILY_CHEST_REWARD.gcBalance)} GC + ${formatAmount('sc', DAILY_CHEST_REWARD.scCents)} SC`;
}

function wireLobby() {
  document.getElementById('hero-play').addEventListener('click', () => openView('slot'));
  backButton.addEventListener('click', () => openView('lobby'));
  document.getElementById('brand-home').addEventListener('click', (clickEvent) => {
    clickEvent.preventDefault();
    openView('lobby');
  });

  for (const gameTile of document.querySelectorAll('.game-tile')) {
    gameTile.addEventListener('click', () => {
      if (gameTile.dataset.game === 'midas-fortune') openView('slot');
      else showToast(STAGE_TWO_MESSAGE);
    });
  }

  for (const railItem of document.querySelectorAll('.rail-item')) {
    railItem.addEventListener('click', () => {
      if (railItem.dataset.rail !== 'lobby') showToast(STAGE_TWO_MESSAGE);
    });
  }
  document.getElementById('get-coins-btn').addEventListener('click', () => showToast(STAGE_TWO_MESSAGE));
  document.getElementById('avatar-btn').addEventListener('click', () => showToast(STAGE_TWO_MESSAGE));

  for (const filterChip of document.querySelectorAll('.chip')) {
    filterChip.addEventListener('click', () => {
      for (const siblingChip of document.querySelectorAll('.chip')) {
        siblingChip.classList.toggle('is-active', siblingChip === filterChip);
      }
      const selectedCategory = filterChip.dataset.filter;
      for (const gameTile of document.querySelectorAll('.game-tile')) {
        gameTile.hidden = selectedCategory !== 'all' && gameTile.dataset.category !== selectedCategory;
      }
    });
  }

  dailyClaimButton.addEventListener('click', () => {
    if (!claimDailyChest()) return;
    const buttonRect = dailyClaimButton.getBoundingClientRect();
    coinBurstAt(buttonRect.left + buttonRect.width / 2, buttonRect.top, 16);
    showToast(`Daily chest opened: +${formatAmount('gc', DAILY_CHEST_REWARD.gcBalance)} GC and +${formatAmount('sc', DAILY_CHEST_REWARD.scCents)} SC`);
    renderDailyChest();
  });

  document.getElementById('reset-demo').addEventListener('click', () => {
    resetDemoBalances();
    renderDailyChest();
    showToast('Demo balances reset');
  });

  gcSegment.addEventListener('click', () => setActiveCurrency('gc'));
  scSegment.addEventListener('click', () => setActiveCurrency('sc'));
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {
      // Offline shell is a progressive enhancement; the game runs without it.
    });
  });
}

wireLobby();
subscribeWallet(renderHeaderBalances);
renderDailyChest();
initSlot();
registerServiceWorker();
