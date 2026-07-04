// Dual-currency wallet: Gold Coins (integers) and Sweeps Coins (integer cents).
// Integer cents avoid float drift on SC balances, the same way you would in C++.

const WALLET_STORAGE_KEY = 'aurum.wallet.v1';
const DAILY_CHEST_STORAGE_KEY = 'aurum.dailyChest.v1';

const STARTING_BALANCES = Object.freeze({ gcBalance: 50000, scCents: 2500 });
export const DAILY_CHEST_REWARD = Object.freeze({ gcBalance: 5000, scCents: 100 });

const balanceListeners = [];
let walletState = loadWalletState();

function loadWalletState() {
  try {
    const storedWallet = JSON.parse(localStorage.getItem(WALLET_STORAGE_KEY) ?? 'null');
    if (
      storedWallet &&
      Number.isInteger(storedWallet.gcBalance) &&
      Number.isInteger(storedWallet.scCents) &&
      (storedWallet.activeCurrency === 'gc' || storedWallet.activeCurrency === 'sc')
    ) {
      return storedWallet;
    }
  } catch {
    // Private mode or corrupted JSON: fall through to a fresh session wallet.
  }
  return { ...STARTING_BALANCES, activeCurrency: 'gc' };
}

function persistWalletState() {
  try {
    localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(walletState));
  } catch {
    // Private mode: balances live for the session only.
  }
}

function notifyBalanceListeners() {
  for (const listener of balanceListeners) listener({ ...walletState });
}

export function subscribeWallet(listener) {
  balanceListeners.push(listener);
  listener({ ...walletState });
}

export function getWalletSnapshot() {
  return { ...walletState };
}

export function setActiveCurrency(currencyCode) {
  if (currencyCode !== 'gc' && currencyCode !== 'sc') return;
  walletState.activeCurrency = currencyCode;
  persistWalletState();
  notifyBalanceListeners();
}

export function tryDebit(currencyCode, stakeAmount) {
  const balanceKey = currencyCode === 'gc' ? 'gcBalance' : 'scCents';
  if (walletState[balanceKey] < stakeAmount) return false;
  walletState[balanceKey] -= stakeAmount;
  persistWalletState();
  notifyBalanceListeners();
  return true;
}

export function creditWin(currencyCode, winAmount) {
  const balanceKey = currencyCode === 'gc' ? 'gcBalance' : 'scCents';
  walletState[balanceKey] += winAmount;
  persistWalletState();
  notifyBalanceListeners();
}

function todayStamp() {
  return new Date().toISOString().slice(0, 10);
}

export function isDailyChestClaimed() {
  try {
    return localStorage.getItem(DAILY_CHEST_STORAGE_KEY) === todayStamp();
  } catch {
    // Private mode: treat the chest as unclaimed.
    return false;
  }
}

export function claimDailyChest() {
  if (isDailyChestClaimed()) return false;
  walletState.gcBalance += DAILY_CHEST_REWARD.gcBalance;
  walletState.scCents += DAILY_CHEST_REWARD.scCents;
  try {
    localStorage.setItem(DAILY_CHEST_STORAGE_KEY, todayStamp());
  } catch {
    // Private mode: the chest stays claimable next load, acceptable for a demo.
  }
  persistWalletState();
  notifyBalanceListeners();
  return true;
}

export function resetDemoBalances() {
  walletState = { ...STARTING_BALANCES, activeCurrency: walletState.activeCurrency };
  try {
    localStorage.removeItem(DAILY_CHEST_STORAGE_KEY);
  } catch {
    // Private mode: nothing stored, nothing to clear.
  }
  persistWalletState();
  notifyBalanceListeners();
}

const goldCoinsFormat = new Intl.NumberFormat('en-US');
const sweepsCoinsFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatAmount(currencyCode, amount) {
  if (currencyCode === 'gc') return goldCoinsFormat.format(amount);
  return sweepsCoinsFormat.format(amount / 100);
}

export function currencyLabel(currencyCode) {
  return currencyCode === 'gc' ? 'Gold Coins' : 'Sweeps Coins';
}
