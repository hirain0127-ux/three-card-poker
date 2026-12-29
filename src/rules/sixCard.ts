import { compareHands5, evaluateHand5, type Hand5 } from './hand5';
import type { Card } from './cards';

/** 從 6 張牌任選 5 張，取最好的五張牌型。同花大於順子。 */
export function bestFiveOfSix(cards: readonly Card[]): Hand5 {
  if (cards.length !== 6) {
    throw new Error('6-Card Bonus needs exactly 6 cards');
  }

  let best: Hand5 | null = null;
  for (let skip = 0; skip < cards.length; skip += 1) {
    const five = cards.filter((_, index) => index !== skip);
    const hand = evaluateHand5(five);
    if (!best || compareHands5(hand, best) > 0) {
      best = hand;
    }
  }
  if (!best) {
    throw new Error('Unable to evaluate 6-card bonus hand');
  }
  return best;
}
