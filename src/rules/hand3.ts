import type { Card } from './cards';

export const HAND3_ORDER = [
  'straightFlush',
  'threeOfAKind',
  'straight',
  'flush',
  'pair',
  'highCard',
] as const;

export type Hand3Category = (typeof HAND3_ORDER)[number];

export const HAND3_NAME: Record<Hand3Category, { zh: string; en: string }> = {
  straightFlush: { zh: '同花順', en: 'Straight Flush' },
  threeOfAKind: { zh: '三條', en: 'Three of a Kind' },
  straight: { zh: '順子', en: 'Straight' },
  flush: { zh: '同花', en: 'Flush' },
  pair: { zh: '一對', en: 'Pair' },
  highCard: { zh: '高牌', en: 'High Card' },
};

export interface Hand3 {
  category: Hand3Category;
  /** 由高到低的比牌鍵。A-2-3 順子以 3 為高張。 */
  ranks: number[];
  cards: Card[];
  nameZh: string;
  nameEn: string;
}

function sortedRanksDesc(cards: readonly Card[]): number[] {
  return cards.map((card) => card.rank).sort((a, b) => b - a);
}

function isFlush(cards: readonly Card[]): boolean {
  return cards.every((card) => card.suit === cards[0]?.suit);
}

/** 回傳順子高張；A-2-3 視為 3 高，Q-K-A 視為 A 高。不是順子則回傳 null。 */
export function straightHigh3(cards: readonly Card[]): number | null {
  const ranks = [...new Set(cards.map((card) => card.rank))].sort((a, b) => a - b);
  if (ranks.length !== 3) {
    return null;
  }
  const [low = 0, mid = 0, high = 0] = ranks;
  if (low === 2 && mid === 3 && high === 14) {
    return 3;
  }
  if (mid === low + 1 && high === mid + 1) {
    return high;
  }
  return null;
}

export function evaluateHand3(cards: readonly Card[]): Hand3 {
  if (cards.length !== 3) {
    throw new Error('Three Card Poker hands must have exactly 3 cards');
  }

  const flush = isFlush(cards);
  const straightHigh = straightHigh3(cards);
  const ranksDesc = sortedRanksDesc(cards);
  const counts = new Map<number, number>();
  for (const rank of ranksDesc) {
    counts.set(rank, (counts.get(rank) ?? 0) + 1);
  }

  let category: Hand3Category;
  let ranks: number[];

  if (flush && straightHigh !== null) {
    category = 'straightFlush';
    ranks = [straightHigh];
  } else if ([...counts.values()].includes(3)) {
    category = 'threeOfAKind';
    ranks = [ranksDesc[0] ?? 0];
  } else if (straightHigh !== null) {
    category = 'straight';
    ranks = [straightHigh];
  } else if (flush) {
    category = 'flush';
    ranks = ranksDesc;
  } else if ([...counts.values()].includes(2)) {
    category = 'pair';
    const pairRank = [...counts.entries()].find(([, count]) => count === 2)?.[0] ?? 0;
    const kicker = [...counts.entries()].find(([, count]) => count === 1)?.[0] ?? 0;
    ranks = [pairRank, kicker];
  } else {
    category = 'highCard';
    ranks = ranksDesc;
  }

  const names = HAND3_NAME[category];
  return {
    category,
    ranks,
    cards: cards.slice(),
    nameZh: names.zh,
    nameEn: names.en,
  };
}

export function compareHands3(a: Hand3, b: Hand3): number {
  const categoryDiff = HAND3_ORDER.indexOf(b.category) - HAND3_ORDER.indexOf(a.category);
  if (categoryDiff !== 0) {
    return categoryDiff > 0 ? 1 : -1;
  }
  const len = Math.max(a.ranks.length, b.ranks.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (a.ranks[i] ?? 0) - (b.ranks[i] ?? 0);
    if (diff !== 0) {
      return diff > 0 ? 1 : -1;
    }
  }
  return 0;
}

export function formatHand3(hand: Hand3): string {
  return `${hand.nameZh}（${hand.nameEn}）`;
}
