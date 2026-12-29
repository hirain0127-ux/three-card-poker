import { SQUEEZE_STORAGE_KEY } from '../config/game';
import type { StorageLike } from '../jackpot/sharedJackpot';

export type RevealMode = 'squeeze' | 'direct';

function defaultStorage(): StorageLike | null {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  return localStorage;
}

export function readRevealMode(storage: StorageLike | null = defaultStorage()): RevealMode {
  if (!storage) {
    return 'squeeze';
  }
  return storage.getItem(SQUEEZE_STORAGE_KEY) === 'direct' ? 'direct' : 'squeeze';
}

export function writeRevealMode(
  mode: RevealMode,
  storage: StorageLike | null = defaultStorage(),
): void {
  storage?.setItem(SQUEEZE_STORAGE_KEY, mode);
}
