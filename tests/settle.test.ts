import { describe, expect, it } from 'vitest';
import { settleRound } from '../src/rules/settle';
import { cards } from './helpers';

function settle(player: string, dealer: string, ante: number, pairPlus: number, play: number, folded = false) {
  return settleRound({
    playerCards: cards(player),
    dealerCards: cards(dealer),
    ante,
    pairPlus,
    sixCard: 0,
    play,
    folded,
  });
}

describe('ante / play settlement', () => {
  it('pays ante 1:1 and pushes play when dealer does not qualify', () => {
    const result = settle('9c 8d 2h', 'Jc Td 3s', 100, 0, 100);
    expect(result.dealerQualified).toBe(false);
    expect(result.ante).toMatchObject({ result: 'win', returned: 200, net: 100 });
    expect(result.play).toMatchObject({ result: 'push', returned: 100, net: 0 });
  });

  it('pays both ante and play 1:1 when player wins against a qualified dealer', () => {
    const result = settle('Ac Ad 9h', 'Kc Kd 2s', 100, 0, 100);
    expect(result.dealerQualified).toBe(true);
    expect(result.comparison).toBe(1);
    expect(result.ante.net).toBe(100);
    expect(result.play.net).toBe(100);
  });

  it('loses both ante and play when player loses', () => {
    const result = settle('Kc Kd 2s', 'Ac Ad 9h', 100, 0, 100);
    expect(result.ante).toMatchObject({ result: 'lose', returned: 0, net: -100 });
    expect(result.play).toMatchObject({ result: 'lose', returned: 0, net: -100 });
  });

  it('pushes ante and play on a tie', () => {
    const result = settle('Ac Kd 9h', 'Ah Ks 9d', 100, 0, 100);
    expect(result.comparison).toBe(0);
    expect(result.ante).toMatchObject({ result: 'push', returned: 100, net: 0 });
    expect(result.play).toMatchObject({ result: 'push', returned: 100, net: 0 });
  });

  it('loses ante on fold and still settles pair plus', () => {
    const result = settle('Ac Ad 9h', '2c 3d 4h', 100, 100, 0, true);
    expect(result.folded).toBe(true);
    expect(result.ante.net).toBe(-100);
    expect(result.play.result).toBe('none');
    expect(result.anteBonus.result).toBe('none');
    expect(result.pairPlus).toMatchObject({ result: 'win', net: 100 });
  });
});

describe('ante bonus table', () => {
  it('pays straight flush 5:1 even if the player loses to the dealer', () => {
    const result = settle('4s 5s 6s', 'As Ks Qs', 100, 0, 100);
    expect(result.ante.result).toBe('lose');
    expect(result.anteBonus).toMatchObject({ result: 'win', returned: 500, net: 500 });
  });

  it('pays three of a kind 4:1', () => {
    const result = settle('7c 7d 7h', '2c 3d 8s', 100, 0, 100);
    expect(result.anteBonus.net).toBe(400);
  });

  it('pays straight 1:1', () => {
    const result = settle('4c 5d 6h', '2c 3d 8s', 100, 0, 100);
    expect(result.anteBonus.net).toBe(100);
  });

  it('does not pay ante bonus for flush, pair, or fold', () => {
    expect(settle('2s 7s Js', 'Qc 8d 3h', 100, 0, 100).anteBonus.result).toBe('none');
    expect(settle('Ac Ad 9h', 'Qc 8d 3h', 100, 0, 100).anteBonus.result).toBe('none');
    expect(settle('4c 5d 6h', 'Qc 8d 3h', 100, 0, 0, true).anteBonus.result).toBe('none');
  });
});

describe('pair plus table', () => {
  it.each([
    ['As Ks Qs', 4000],
    ['9c 9d 9h', 3000],
    ['4c 5d 6h', 600],
    ['2s 7s Js', 300],
    ['Ac Ad 9h', 100],
  ] as const)('pays %s with net %s on a 100 wager', (hand, net) => {
    const result = settle(hand, '2c 3d 8s', 0, 100, 0);
    expect(result.pairPlus.result).toBe('win');
    expect(result.pairPlus.net).toBe(net);
    expect(result.pairPlus.returned).toBe(100 + net);
  });

  it('loses pair plus on high card', () => {
    const result = settle('Ac Kd 9h', '2c 3d 8s', 0, 100, 0);
    expect(result.pairPlus).toMatchObject({ result: 'lose', returned: 0, net: -100 });
  });
});
