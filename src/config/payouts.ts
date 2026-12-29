import type { Hand3Category } from '../rules/hand3';
import type { Hand5Category } from '../rules/hand5';

/**
 * 主遊戲賠率表。數字代表「幾賠 1」，不含本金。
 * 例如 5 表示押 100 可拿回 100 + 500。
 */
export const ANTE_PLAY_ODDS = {
  win: 1,
} as const;

export const ANTE_BONUS_ODDS: Partial<Record<Hand3Category, number>> = {
  straightFlush: 5,
  threeOfAKind: 4,
  straight: 1,
};

export const PAIR_PLUS_ODDS: Partial<Record<Hand3Category, number>> = {
  straightFlush: 40,
  threeOfAKind: 30,
  straight: 6,
  flush: 3,
  pair: 1,
};

/**
 * 6-Card Bonus 賠率，to 1，不含本金。
 * 三條以上才贏；兩對以下皆輸。
 */
export const SIX_CARD_BONUS_ODDS: Partial<Record<Hand5Category, number>> = {
  royalFlush: 1000,
  straightFlush: 200,
  fourOfAKind: 50,
  fullHouse: 25,
  flush: 20,
  straight: 10,
  threeOfAKind: 5,
};

export type JackpotPayKind = 'percent' | 'for1';

export interface JackpotPayRow {
  category: Hand5Category;
  kind: JackpotPayKind;
  /** percent：彩池百分比（100 = 100%）；for1：含本金的倍數。 */
  value: number;
}

/**
 * Multi Game Link Progressive PTMGL01。
 * 「for 1」包含本金，且中獎後原押注不另退回。
 * 百分比獎金從彩池扣；固定倍數由莊家支付、不扣彩池。
 */
export const JACKPOT_PAYTABLE: readonly JackpotPayRow[] = [
  { category: 'royalFlush', kind: 'percent', value: 100 },
  { category: 'straightFlush', kind: 'percent', value: 10 },
  { category: 'fourOfAKind', kind: 'for1', value: 300 },
  { category: 'fullHouse', kind: 'for1', value: 50 },
  { category: 'flush', kind: 'for1', value: 40 },
  { category: 'straight', kind: 'for1', value: 30 },
  { category: 'threeOfAKind', kind: 'for1', value: 9 },
];

export const DEALER_QUALIFY_RANK = 12; // Queen
