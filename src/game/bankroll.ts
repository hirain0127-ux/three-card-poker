import { BANKROLL_STORAGE_KEY, STARTING_BANKROLL } from '../config/game';
import type { StorageLike } from '../jackpot/sharedJackpot';
import { hbStorage } from '../../casino-integration/pokerOriginal/hbStorage';

// HB Casino Club: the bankroll IS the player's HB籌碼 wallet on the
// server (see ../../hbStorage.ts), not a localStorage number.
function defaultStorage(): StorageLike | null {
  return hbStorage;
}

export function readBankroll(
  storage: StorageLike | null = defaultStorage(),
  fallback: number = STARTING_BANKROLL,
): number {
  if (!storage) {
    return fallback;
  }
  const raw = storage.getItem(BANKROLL_STORAGE_KEY);
  if (raw === null) {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return Math.floor(value);
}

export function writeBankroll(
  amount: number,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) {
    return;
  }
  storage.setItem(BANKROLL_STORAGE_KEY, String(Math.max(0, Math.floor(amount))));
}

export function resetBankroll(
  storage: StorageLike | null = defaultStorage(),
): number {
  writeBankroll(STARTING_BANKROLL, storage);
  return STARTING_BANKROLL;
}
