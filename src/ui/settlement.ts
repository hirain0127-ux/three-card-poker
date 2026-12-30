import type { SessionSnapshot } from '../game/session';
import { signedAmount } from './format';

export type Verdict = 'win' | 'lose' | 'push';

/** 桌上會派彩的位置；Ante Bonus 沒有注區，放在 Ante 旁邊。 */
export type SettledSpot = 'ante' | 'play' | 'anteBonus' | 'pairPlus' | 'sixCard' | 'jackpot';

export interface SettlementBet {
  spot: SettledSpot;
  label: string;
  /** 沒有輸贏金額時為 null，改顯示 note。 */
  net: number | null;
  note: string;
}

export interface SettlementSummary {
  verdict: Verdict;
  /** 整局輸贏的一句話，例如「本局 +1,200」。結算畫面不顯示（決策者 2026-12-30 17:28）。 */
  headline: string;
  /** 跟著 headline 的補充，沒有就是空的；同樣不顯示。 */
  caption: string;
  total: number;
  bets: SettlementBet[];
}

export const verdictOf = (net: number): Verdict => (net > 0 ? 'win' : net < 0 ? 'lose' : 'push');

/** 每一注與本局合計的輸贏，金額都是扣掉本金後的淨額。JP 還沒開時先不算進合計。 */
export function settlementSummary(snap: SessionSnapshot): SettlementSummary | null {
  const { settlement: s, jackpot, jackpotPending } = snap;
  if (!s) {
    return null;
  }
  const total = s.mainNet + (jackpot?.net ?? 0);
  const line = (spot: SettledSpot, label: string, bet: { net: number; result: string }, note = '未下注'): SettlementBet => ({
    spot,
    label,
    net: bet.result === 'none' ? null : bet.net,
    note,
  });
  return {
    verdict: verdictOf(total),
    headline: `${s.folded ? '棄牌　' : ''}本局 ${total === 0 ? '平手' : signedAmount(total)}`,
    caption: jackpotPending ? 'JP 開牌中' : '',
    total,
    bets: [
      line('ante', 'Ante', s.ante),
      line('play', 'Play', s.play, s.folded ? '已棄牌' : '未跟注'),
      line('anteBonus', 'Ante Bonus', s.anteBonus, '無'),
      line('pairPlus', 'Pair Plus', s.pairPlus),
      line('sixCard', '6 Card', s.sixCard),
      {
        spot: 'jackpot',
        label: 'JP',
        net: jackpot?.wagered ? jackpot.net : null,
        note: jackpotPending ? '開牌中' : '未下注',
      },
    ],
  };
}
