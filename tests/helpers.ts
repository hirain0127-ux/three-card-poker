import { parseCards, type Card } from '../src/rules/cards';
import type { StorageLike } from '../src/jackpot/sharedJackpot';

export function cards(text: string): Card[] {
  return parseCards(text);
}

export function memoryStorage(initial: Record<string, string> = {}): StorageLike {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
  };
}

/** 組成一副以指定牌開頭的牌堆，方便固定發牌。 */
export function stackedDeck(front: string): Card[] {
  const used = new Set(cards(front).map((card) => `${card.rank}${card.suit}`));
  const rest: Card[] = [];
  const suits = ['s', 'h', 'd', 'c'] as const;
  for (const suit of suits) {
    for (let rank = 2; rank <= 14; rank += 1) {
      const key = `${rank}${suit}`;
      if (!used.has(key)) {
        rest.push({ rank: rank as Card['rank'], suit });
      }
    }
  }
  return [...cards(front), ...rest];
}
