import { describe, expect, it } from 'vitest';
import { bestFiveOfSix } from '../src/rules/sixCard';
import { settleRound } from '../src/rules/settle';
import { cards } from './helpers';

function settleSix(player: string, dealer: string, sixCard = 100, folded = false) {
  return settleRound({
    playerCards: cards(player),
    dealerCards: cards(dealer),
    ante: 100,
    pairPlus: 0,
    sixCard,
    play: folded ? 0 : 100,
    folded,
  });
}

describe('best five of six', () => {
  it('chooses a flush over a straight when both are possible', () => {
    const hand = bestFiveOfSix(cards('9s 8s 2s 7s 6d 5s'));
    expect(hand.category).toBe('flush');
  });

  it('chooses a full house instead of three of a kind', () => {
    const hand = bestFiveOfSix(cards('Ac Ad Ah Kc Kd 2s'));
    expect(hand.category).toBe('fullHouse');
    expect(hand.cards).toHaveLength(5);
  });

  it('ignores jackpot community cards because only six cards are passed in', () => {
    const hand = bestFiveOfSix(cards('7c 7d 7h Ks 2c 3d'));
    expect(hand.category).toBe('threeOfAKind');
  });
});

describe('6-Card Bonus payouts', () => {
  it.each([
    ['As Ks Qs', 'Js Ts 2h', 'royalFlush', 100_000],
    ['9s 8s 7s', '6s 5s 2h', 'straightFlush', 20_000],
    ['9c 9d 9h', '9s 2c 3d', 'fourOfAKind', 5_000],
    ['8c 8d 8h', '3s 3c 2d', 'fullHouse', 2_500],
    ['As Js 9s', '4s 2s 3h', 'flush', 2_000],
    ['9c 8d 7h', '6s 5c 2d', 'straight', 1_000],
    ['7c 7d 7h', 'Ks 2c 3d', 'threeOfAKind', 500],
  ] as const)('pays %s + %s as %s with net %s', (player, dealer, category, net) => {
    const result = settleSix(player, dealer);
    expect(result.sixCardHand?.category).toBe(category);
    expect(result.sixCard.result).toBe('win');
    expect(result.sixCard.net).toBe(net);
    expect(result.sixCard.returned).toBe(100 + net);
  });

  it('loses on two pair or worse', () => {
    const result = settleSix('Ac Ad 9h', 'Kc Kd 2s');
    expect(result.sixCardHand?.category).toBe('twoPair');
    expect(result.sixCard).toMatchObject({ result: 'lose', returned: 0, net: -100 });
  });

  it('still pays after a fold and does not depend on dealer qualification', () => {
    const result = settleSix('7c 7d 7h', '2c 3d 8s', 100, true);
    expect(result.folded).toBe(true);
    expect(result.dealerQualified).toBe(false);
    expect(result.ante.net).toBe(-100);
    expect(result.sixCardHand?.category).toBe('threeOfAKind');
    expect(result.sixCard.net).toBe(500);
  });
});
