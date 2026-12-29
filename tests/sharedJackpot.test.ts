import { describe, expect, it } from 'vitest';
import {
  JACKPOT_CONTRIBUTION,
  JACKPOT_SEED,
  JACKPOT_STORAGE_KEY,
} from '../src/config/game';
import {
  applyJackpotWin,
  contributeJackpot,
  parseJackpotState,
  readJackpot,
  resetJackpot,
  serializeJackpotState,
} from '../src/jackpot/sharedJackpot';
import { memoryStorage } from './helpers';

describe('shared jackpot storage', () => {
  it('uses the fixed key and JSON shape', () => {
    expect(JACKPOT_STORAGE_KEY).toBe('shared-poker-jp-v1');
    const storage = memoryStorage();
    const state = readJackpot(storage);
    expect(state).toEqual({
      version: 1,
      amount: JACKPOT_SEED,
      seed: JACKPOT_SEED,
      lastWin: null,
    });
    expect(JSON.parse(storage.getItem(JACKPOT_STORAGE_KEY) ?? '')).toEqual(state);
    expect(JACKPOT_SEED).toBe(1_000_000);
    expect(JACKPOT_CONTRIBUTION).toBe(100);
  });

  it('adds the configured contribution for each wager', () => {
    const storage = memoryStorage();
    readJackpot(storage);
    const next = contributeJackpot(JACKPOT_CONTRIBUTION, storage);
    expect(next.amount).toBe(JACKPOT_SEED + JACKPOT_CONTRIBUTION);
  });

  it('deducts only the 10% prize from the pool', () => {
    const storage = memoryStorage();
    resetJackpot(JACKPOT_SEED, storage);
    contributeJackpot(20, storage);
    const after = applyJackpotWin(
      {
        hand: 'Straight Flush',
        payout: 100_002,
        fromPool: true,
        resetPool: false,
      },
      storage,
    );
    expect(after.amount).toBe(JACKPOT_SEED + 20 - 100_002);
    expect(after.lastWin?.amount).toBe(100_002);
    expect(after.seed).toBe(JACKPOT_SEED);
  });

  it('resets to seed after a 100% jackpot win', () => {
    const storage = memoryStorage();
    resetJackpot(JACKPOT_SEED, storage);
    contributeJackpot(20, storage);
    const pool = readJackpot(storage).amount;
    const after = applyJackpotWin(
      {
        game: 'three-card-poker',
        hand: 'Royal Flush',
        payout: pool,
        fromPool: true,
        resetPool: true,
      },
      storage,
    );
    expect(after.amount).toBe(JACKPOT_SEED);
    expect(after.lastWin).toMatchObject({
      game: 'three-card-poker',
      hand: 'Royal Flush',
      amount: pool,
    });
  });

  it('does not change the pool for fixed-odds prizes', () => {
    const storage = memoryStorage();
    resetJackpot(JACKPOT_SEED, storage);
    const after = applyJackpotWin(
      {
        hand: 'Three of a Kind',
        payout: 900,
        fromPool: false,
        resetPool: false,
      },
      storage,
    );
    expect(after.amount).toBe(JACKPOT_SEED);
  });

  it('rejects malformed payloads and recreates defaults', () => {
    expect(parseJackpotState('{"version":2}')).toBeNull();
    const storage = memoryStorage({ [JACKPOT_STORAGE_KEY]: 'not-json' });
    expect(readJackpot(storage).amount).toBe(JACKPOT_SEED);
    expect(serializeJackpotState(readJackpot(storage))).toContain('"version":1');
  });
});
