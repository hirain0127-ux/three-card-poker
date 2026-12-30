import { describe, expect, it } from 'vitest';
import { evaluateHand5 } from '../src/rules/hand5';
import { resolveJackpot } from '../src/rules/jackpot';
import { JACKPOT_WAGER } from '../src/config/game';
import { cards } from './helpers';

describe('five-card jackpot evaluation', () => {
  it('detects every paying category and losing hands', () => {
    expect(evaluateHand5(cards('As Ks Qs Js Ts')).category).toBe('royalFlush');
    expect(evaluateHand5(cards('9s 8s 7s 6s 5s')).category).toBe('straightFlush');
    expect(evaluateHand5(cards('As 2s 3s 4s 5s')).category).toBe('straightFlush');
    expect(evaluateHand5(cards('9c 9d 9h 9s 2c')).category).toBe('fourOfAKind');
    expect(evaluateHand5(cards('8c 8d 8h 3s 3c')).category).toBe('fullHouse');
    expect(evaluateHand5(cards('As Js 9s 4s 2s')).category).toBe('flush');
    expect(evaluateHand5(cards('9c 8d 7h 6s 5c')).category).toBe('straight');
    expect(evaluateHand5(cards('Ah 2d 3c 4s 5h')).category).toBe('straight');
    expect(evaluateHand5(cards('7c 7d 7h Ks 2c')).category).toBe('threeOfAKind');
    expect(evaluateHand5(cards('Ac Ad Kc Kd 2h')).category).toBe('twoPair');
    expect(evaluateHand5(cards('Ac Ad 9c 4d 2h')).category).toBe('pair');
    expect(evaluateHand5(cards('Ac Kd 9c 4d 2h')).category).toBe('highCard');
  });
});

describe('PTMGL01 jackpot payouts', () => {
  const pool = 1_000_000;

  it('pays royal flush 100% of the pool', () => {
    const result = resolveJackpot(cards('As Ks Qs Js Ts'), pool, JACKPOT_WAGER);
    expect(result).toMatchObject({
      win: true,
      payout: 1_000_000,
      fromPool: true,
      resetPool: true,
    });
  });

  it('pays straight flush 10% of the pool', () => {
    const result = resolveJackpot(cards('9s 8s 7s 6s 5s'), pool, JACKPOT_WAGER);
    expect(result).toMatchObject({
      win: true,
      payout: 100_000,
      fromPool: true,
      resetPool: false,
    });
  });

  it.each([
    ['9c 9d 9h 9s 2c', 90_000],
    ['8c 8d 8h 3s 3c', 15_000],
    ['As Js 9s 4s 2s', 12_000],
    ['9c 8d 7h 6s 5c', 9_000],
    ['7c 7d 7h Ks 2c', 2_700],
  ] as const)('pays %s a fixed %s for a 300 wager and does not take from the pool', (hand, payout) => {
    const result = resolveJackpot(cards(hand), pool, JACKPOT_WAGER);
    expect(result.win).toBe(true);
    expect(result.payout).toBe(payout);
    expect(result.fromPool).toBe(false);
    expect(result.resetPool).toBe(false);
  });

  it('pays nothing for two pair or worse', () => {
    expect(resolveJackpot(cards('Ac Ad Kc Kd 2h'), pool, JACKPOT_WAGER).payout).toBe(0);
    expect(resolveJackpot(cards('Ac Kd 9c 4d 2h'), pool, JACKPOT_WAGER).win).toBe(false);
  });
});
