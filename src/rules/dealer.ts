import { DEALER_QUALIFY_RANK } from '../config/payouts';
import type { Hand3 } from './hand3';

/** 莊家要 Queen 高以上才合格：任何成牌，或高牌且最大張至少為 Q。 */
export function dealerQualifies(hand: Hand3): boolean {
  if (hand.category !== 'highCard') {
    return true;
  }
  return (hand.ranks[0] ?? 0) >= DEALER_QUALIFY_RANK;
}
