import { createDeck, type Card } from './cards';

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const next = items.slice();
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const current = next[i];
    const picked = next[j];
    if (current === undefined || picked === undefined) {
      continue;
    }
    next[i] = picked;
    next[j] = current;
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
 * 發牌順序：玩家 3、莊家 3。只有這局有押 JP 時才再發 2 張 JP CARDS。
 * JP CARDS 只用於 JP，不影響 Three Card Poker 主遊戲。
 */
export function dealRound(deck: readonly Card[], includeJackpotCards = false): DealtRound {
  const needed = includeJackpotCards ? 8 : 6;
  if (deck.length < needed) {
    throw new Error('Deck does not have enough cards');
  }
  return {
    player: deck.slice(0, 3),
    dealer: deck.slice(3, 6),
    community: includeJackpotCards ? deck.slice(6, 8) : [],
    remaining: deck.slice(needed),
  };
}
