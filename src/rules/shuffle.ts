import { createDeck, type Card } from './cards';

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const next = items.slice();
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = next[i];
    next[i] = next[j];
    next[j] = tmp;
  }
  return next;
}

export function shuffledDeck(rng: () => number): Card[] {
  return shuffle(createDeck(), rng);
}

export interface DealtRound {
  player: Card[];
  dealer: Card[];
  community: Card[];
  remaining: Card[];
}

/**
 * 發牌順序：玩家 3、莊家 3、JP 公共牌 2。
 * 公共牌只用於 JP，不影響三張撲克主遊戲。
 */
export function dealRound(deck: readonly Card[]): DealtRound {
  if (deck.length < 8) {
    throw new Error('Deck does not have enough cards');
  }
  return {
    player: deck.slice(0, 3),
    dealer: deck.slice(3, 6),
    community: deck.slice(6, 8),
    remaining: deck.slice(8),
  };
}
