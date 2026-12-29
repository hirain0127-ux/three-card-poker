import type { SessionSnapshot } from '../game/session';
import { formatCard, type Card } from '../rules/cards';
import { HAND3_NAME } from '../rules/hand3';
import { HAND5_NAME } from '../rules/hand5';
import { signedAmount } from './format';

export type Verdict = 'win' | 'lose' | 'push';

export interface SettlementBet {
  label: string;
  /** 沒有輸贏金額時為 null，改顯示 note。 */
  net: number | null;
  note: string;
}

export interface SettlementSummary {
  verdict: Verdict;
  /** 正中間的大字，例如「贏 +1,200」。 */
  headline: string;
  caption: string;
  total: number;
  bets: SettlementBet[];
  /** 面板下方兩行：有押 6 Card、JP 就列那手牌，否則列玩家、莊家。 */
  hands: [string, string];
}

const WORD: Record<Verdict, string> = { win: '贏', lose: '輸', push: '和' };

export const verdictOf = (net: number): Verdict => (net > 0 ? 'win' : net < 0 ? 'lose' : 'push');
export const verdictWord = (net: number): string => WORD[verdictOf(net)];

const handLine = (who: string, name: string, cards: readonly Card[]): string =>
  `${who}　${name}　${cards.map(formatCard).join(' ')}`;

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
  const jpHand = jackpot?.wagered ? jackpot.hand : null;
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
    hands: [
      s.sixCardHand
        ? handLine('6 Card', HAND5_NAME[s.sixCardHand.category].zh, s.sixCardHand.cards)
        : handLine('玩家', HAND3_NAME[s.playerHand.category].zh, s.playerHand.cards),
      jpHand
        ? handLine(jackpot?.foldedOut ? 'JP 棄牌不賠' : 'JP', HAND5_NAME[jpHand.category].zh, jpHand.cards)
        : handLine('莊家', HAND3_NAME[s.dealerHand.category].zh, s.dealerHand.cards),
    ],
  };
}
