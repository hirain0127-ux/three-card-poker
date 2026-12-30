import type { SessionSnapshot } from '../game/session';
import { signedAmount } from './format';
import { SHARED_SETTLE } from './sharedLayout';

/** 只列輸贏、總額與各注結果，牌型看牌面；高度到第二條線的位置再留一點邊，與 Ultimate Texas Hold'em 相同。 */
export const SETTLE_PANEL_H = SHARED_SETTLE.rules[1] + 18;

export type Verdict = 'win' | 'lose' | 'push';

export interface SettlementBet {
  label: string;
  /** 沒有輸贏金額時為 null，改顯示 note。 */
  net: number | null;
  note: string;
}

export interface SettlementSummary {
  verdict: Verdict;
  /** 面板上的大字，例如「贏 +1,200」。 */
  headline: string;
  caption: string;
  total: number;
  bets: SettlementBet[];
}

const WORD: Record<Verdict, string> = { win: '贏', lose: '輸', push: '平手' };

export const verdictOf = (net: number): Verdict => (net > 0 ? 'win' : net < 0 ? 'lose' : 'push');
export const verdictWord = (net: number): string => WORD[verdictOf(net)];

/** 每一注與本局合計的輸贏，金額都是扣掉本金後的淨額。JP 還沒開時先不算進合計。 */
export function settlementSummary(snap: SessionSnapshot): SettlementSummary | null {
  const { settlement: s, jackpot, jackpotPending } = snap;
  if (!s) {
    return null;
  }
  const total = s.mainNet + (jackpot?.net ?? 0);
  const line = (label: string, bet: { net: number; result: string }, note = '未下注'): SettlementBet => ({
    label,
    net: bet.result === 'none' ? null : bet.net,
    note,
  });
  return {
    verdict: verdictOf(total),
    headline: `${s.folded ? '棄牌　' : ''}${verdictWord(total)} ${signedAmount(total)}`,
    caption: jackpotPending ? '本局合計（JP 開牌中）' : '本局合計',
    total,
    bets: [
      line('Ante', s.ante),
      line('Play', s.play, s.folded ? '已棄牌' : '未跟注'),
      line('Ante Bonus', s.anteBonus, '無'),
      line('Pair Plus', s.pairPlus),
      line('6 Card', s.sixCard),
      {
        label: 'JP',
        net: jackpot?.wagered ? jackpot.net : null,
        note: jackpotPending ? '開牌中' : '未下注',
      },
    ],
  };
}
