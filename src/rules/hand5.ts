import type { Card } from './cards';

export const HAND5_ORDER = [
  'royalFlush',
  'straightFlush',
  'fourOfAKind',
  'fullHouse',
  'flush',
  'straight',
  'threeOfAKind',
  'twoPair',
  'pair',
  'highCard',
] as const;

export type Hand5Category = (typeof HAND5_ORDER)[number];

export const HAND5_NAME: Record<Hand5Category, { zh: string; en: string }> = {
  royalFlush: { zh: '皇家同花順', en: 'Royal Flush' },
  straightFlush: { zh: '同花順', en: 'Straight Flush' },
  fourOfAKind: { zh: '四條', en: 'Four of a Kind' },
  fullHouse: { zh: '葫蘆', en: 'Full House' },
  flush: { zh: '同花', en: 'Flush' },
  straight: { zh: '順子', en: 'Straight' },
  threeOfAKind: { zh: '三條', en: 'Three of a Kind' },
  twoPair: { zh: '兩對', en: 'Two Pair' },
  pair: { zh: '一對', en: 'Pair' },
  highCard: { zh: '高牌', en: 'High Card' },
};

export interface Hand5 {
  category: Hand5Category;
  ranks: number[];
  cards: Card[];
  nameZh: string;
  nameEn: string;
}

function isFlush(cards: readonly Card[]): boolean {
  return cards.every((card) => card.suit === cards[0]?.suit);
}

/** 回傳順子高張；A-2-3-4-5 視為 5 高。不是順子則回傳 null。 */
export function straightHigh5(cards: readonly Card[]): number | null {
  const ranks = [...new Set(cards.map((card) => card.rank))].sort((a, b) => a - b);
  if (ranks.length !== 5) {
    return null;
  }
  if (ranks[0] === 2 && ranks[1] === 3 && ranks[2] === 4 && ranks[3] === 5 && ranks[4] === 14) {
    return 5;
  }
  for (let i = 1; i < ranks.length; i += 1) {
    if (ranks[i] !== (ranks[i - 1] ?? 0) + 1) {
      return null;
    }
  }
  return ranks[4] ?? null;
}

function rankCounts(cards: readonly Card[]): Array<{ rank: number; count: number }> {
  const counts = new Map<number, number>();
  for (const card of cards) {
    counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([rank, count]) => ({ rank, count }))
    .sort((a, b) => b.count - a.count || b.rank - a.rank);
}

export function evaluateHand5(cards: readonly Card[]): Hand5 {
  if (cards.length !== 5) {
    throw new Error('Jackpot hands must have exactly 5 cards');
  }

  const flush = isFlush(cards);
  const straightHigh = straightHigh5(cards);
  const groups = rankCounts(cards);
  const group0 = groups[0] ?? { rank: 0, count: 0 };
  const group1 = groups[1] ?? { rank: 0, count: 0 };
  const group2 = groups[2] ?? { rank: 0, count: 0 };
  const ranksDesc = cards.map((card) => card.rank).sort((a, b) => b - a);

  let category: Hand5Category;
  let ranks: number[];

  if (flush && straightHigh === 14) {
    category = 'royalFlush';
    ranks = [14];
  } else if (flush && straightHigh !== null) {
    category = 'straightFlush';
    ranks = [straightHigh];
  } else if (group0.count === 4) {
    category = 'fourOfAKind';
    ranks = [group0.rank, group1.rank];
  } else if (group0.count === 3 && group1.count === 2) {
    category = 'fullHouse';
    ranks = [group0.rank, group1.rank];
  } else if (flush) {
    category = 'flush';
    ranks = ranksDesc;
  } else if (straightHigh !== null) {
    category = 'straight';
    ranks = [straightHigh];
  } else if (group0.count === 3) {
    category = 'threeOfAKind';
    ranks = [group0.rank, ...groups.slice(1).map((group) => group.rank)];
  } else if (group0.count === 2 && group1.count === 2) {
    category = 'twoPair';
    const pairs = [group0.rank, group1.rank].sort((a, b) => b - a);
    ranks = [...pairs, group2.rank];
  } else if (group0.count === 2) {
    category = 'pair';
    ranks = [group0.rank, ...groups.slice(1).map((group) => group.rank)];
  } else {
    category = 'highCard';
    ranks = ranksDesc;
  }

  const names = HAND5_NAME[category];
  return {
    category,
    ranks,
    cards: cards.slice(),
    nameZh: names.zh,
    nameEn: names.en,
  };
}

export function compareHands5(a: Hand5, b: Hand5): number {
  const categoryDiff = HAND5_ORDER.indexOf(b.category) - HAND5_ORDER.indexOf(a.category);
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

export function formatHand5(hand: Hand5): string {
  return `${hand.nameZh}（${hand.nameEn}）`;
}
