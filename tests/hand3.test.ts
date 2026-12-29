import { describe, expect, it } from 'vitest';
import { compareHands3, evaluateHand3 } from '../src/rules/hand3';
import { dealerQualifies } from '../src/rules/dealer';
import { cards } from './helpers';

describe('three-card hand evaluation', () => {
  it('detects straight flush, including A-2-3 and Q-K-A', () => {
    expect(evaluateHand3(cards('As Ks Qs')).category).toBe('straightFlush');
    expect(evaluateHand3(cards('As 2s 3s')).ranks).toEqual([3]);
    expect(evaluateHand3(cards('Qs Ks As')).ranks).toEqual([14]);
  });

  it('detects three of a kind, straight, flush, pair, and high card', () => {
    expect(evaluateHand3(cards('Ah Ad Ac')).category).toBe('threeOfAKind');
    expect(evaluateHand3(cards('4c 5d 6h')).category).toBe('straight');
    expect(evaluateHand3(cards('Ah 2h 3h')).category).toBe('straightFlush');
    expect(evaluateHand3(cards('Ah 2d 3c')).category).toBe('straight');
    expect(evaluateHand3(cards('Ah 2d 3c')).ranks).toEqual([3]);
    expect(evaluateHand3(cards('Qh Kd Ac')).category).toBe('straight');
    expect(evaluateHand3(cards('Kh Ad 2c')).category).toBe('highCard');
    expect(evaluateHand3(cards('2s 7s Js')).category).toBe('flush');
    expect(evaluateHand3(cards('9c 9d 2h')).category).toBe('pair');
    expect(evaluateHand3(cards('Ac Kd 9h')).category).toBe('highCard');
  });

  it('ranks A-2-3 as the lowest straight and Q-K-A as the highest', () => {
    const wheel = evaluateHand3(cards('Ah 2d 3c'));
    const next = evaluateHand3(cards('2h 3d 4c'));
    const broadway = evaluateHand3(cards('Qh Kd Ac'));
    expect(compareHands3(next, wheel)).toBe(1);
    expect(compareHands3(broadway, next)).toBe(1);
  });

  it('compares kickers for pairs, flushes, and high cards', () => {
    expect(compareHands3(evaluateHand3(cards('Ah Ad Kc')), evaluateHand3(cards('Ah Ad Qc')))).toBe(1);
    expect(compareHands3(evaluateHand3(cards('As Js 9s')), evaluateHand3(cards('As Js 8s')))).toBe(1);
    expect(compareHands3(evaluateHand3(cards('Ac Kd 9h')), evaluateHand3(cards('Ac Kd 8h')))).toBe(1);
    expect(compareHands3(evaluateHand3(cards('Ac Kd 9h')), evaluateHand3(cards('Ah Ks 9d')))).toBe(0);
  });

  it('orders categories correctly', () => {
    const sf = evaluateHand3(cards('7s 8s 9s'));
    const trips = evaluateHand3(cards('Ah Ad Ac'));
    const straight = evaluateHand3(cards('7c 8d 9h'));
    const flush = evaluateHand3(cards('2s 7s Js'));
    const pair = evaluateHand3(cards('Ac Ad 3h'));
    const high = evaluateHand3(cards('Ac Kd 9h'));
    expect(compareHands3(sf, trips)).toBe(1);
    expect(compareHands3(trips, straight)).toBe(1);
    expect(compareHands3(straight, flush)).toBe(1);
    expect(compareHands3(flush, pair)).toBe(1);
    expect(compareHands3(pair, high)).toBe(1);
  });
});

describe('dealer qualification', () => {
  it('requires queen high or better', () => {
    expect(dealerQualifies(evaluateHand3(cards('Qc 7d 2h')))).toBe(true);
    expect(dealerQualifies(evaluateHand3(cards('Jc Td 8h')))).toBe(false);
    expect(dealerQualifies(evaluateHand3(cards('2c 2d 3h')))).toBe(true);
    expect(dealerQualifies(evaluateHand3(cards('Ah 2d 3c')))).toBe(true);
    expect(dealerQualifies(evaluateHand3(cards('Kc 8d 3h')))).toBe(true);
  });
});
