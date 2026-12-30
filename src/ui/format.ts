import { formatAmount } from '../config/game';
import { formatCard, type Card } from '../rules/cards';
import type { SessionSnapshot } from '../game/session';
import { formatHand3 } from '../rules/hand3';
import { HAND5_NAME } from '../rules/hand5';
import type { BetSettlement } from '../rules/settle';

export function cardsText(cards: readonly Card[]): string {
  return cards.map(formatCard).join(' ');
}

/** 玩家牌型那一行；棄牌局在後面標出來，跟莊家的「（不合格）」同一個寫法（決策者 2026-12-30 17:36）。 */
export function playerHandLine({ playerHand, settlement }: Pick<SessionSnapshot, 'playerHand' | 'settlement'>): string {
  return playerHand ? `玩家：${formatHand3(playerHand)}${settlement?.folded ? '（棄牌）' : ''}` : '';
}

/** JP 有賠付時，慶祝面板要顯示的牌型與總額；沒中、沒押、棄牌或還沒開都是 null。 */
export function jackpotPrize({ jackpot }: Pick<SessionSnapshot, 'jackpot'>): { hand: string; amount: number } | null {
  return jackpot?.hand && jackpot.returned > 0 ? { hand: HAND5_NAME[jackpot.hand.category].zh, amount: jackpot.returned } : null;
}

export function signedAmount(value: number): string {
  if (value > 0) {
    return `+${formatAmount(value)}`;
  }
  return formatAmount(value);
}

export function betLine(label: string, bet: BetSettlement | null, skipped = '未下注'): string {
  if (!bet || bet.result === 'none') {
    return `${label}：${skipped}`;
  }
  const resultText =
    bet.result === 'win' ? '贏' : bet.result === 'lose' ? '輸' : '退回';
  return `${label}：${resultText} ${signedAmount(bet.net)}`;
}
