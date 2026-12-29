/** 結算後接下來要怎麼開牌。 */
export type RevealStep =
  /** 棄牌：莊家與 JP 的牌在桌上原位同時翻開。 */
  | 'all-at-once'
  /** 莊家的牌浮起來逐張翻開。 */
  | 'dealer'
  /** JP 的牌浮起來逐張翻開。 */
  | 'jackpot'
  | 'none';

export function nextReveal(table: { folded: boolean; dealerRevealed: boolean; jackpotPending: boolean }): RevealStep {
  if (!table.dealerRevealed) {
    return table.folded ? 'all-at-once' : 'dealer';
  }
  return table.jackpotPending ? 'jackpot' : 'none';
}
