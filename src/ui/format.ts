import { formatAmount } from '../config/game';
import { formatCard, type Card } from '../rules/cards';
import type { BetSettlement } from '../rules/settle';

export function cardsText(cards: readonly Card[]): string {
  return cards.map(formatCard).join(' ');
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
