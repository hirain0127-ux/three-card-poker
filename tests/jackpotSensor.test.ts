import { describe, expect, it } from 'vitest';
import { JACKPOT_CONTRIBUTION, JACKPOT_POOL_RATE, JACKPOT_WAGER } from '../src/config/game';
import { jackpotSensorLook } from '../src/game/jackpotSensor';

describe('jackpot sensor and pool rate', () => {
  it('keeps the sensor dark while betting, even after a jackpot wager', () => {
    expect(
      jackpotSensorLook({ phase: 'betting', jackpotBet: true, accepting: false }),
    ).toBe('dark');
    expect(
      jackpotSensorLook({ phase: 'betting', jackpotBet: false, accepting: false }),
    ).toBe('dark');
  });

  it('lights the sensor only after the dealer has collected a jackpot wager', () => {
    expect(
      jackpotSensorLook({ phase: 'decision', jackpotBet: true, accepting: true }),
    ).toBe('dark');
    expect(
      jackpotSensorLook({ phase: 'decision', jackpotBet: true, accepting: false }),
    ).toBe('lit');
    expect(
      jackpotSensorLook({ phase: 'settled', jackpotBet: true, accepting: false }),
    ).toBe('lit');
    expect(
      jackpotSensorLook({ phase: 'decision', jackpotBet: false, accepting: false }),
    ).toBe('dark');
  });

  it('sends the configured share of the jackpot wager into the pool', () => {
    expect(JACKPOT_POOL_RATE).toBe(1);
    expect(JACKPOT_CONTRIBUTION).toBe(JACKPOT_WAGER * JACKPOT_POOL_RATE);
    expect(JACKPOT_CONTRIBUTION).toBe(100);
  });
});
