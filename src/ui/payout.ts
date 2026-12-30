import type { ChipDenomination } from '../config/game';
import { breakdownAmount } from './chips';
import { signedAmount } from './format';
import type { SettledSpot, SettlementSummary, Verdict } from './settlement';
import type { TableLayout } from './tableLayout';

/** 一疊最多幾顆；再多就只疊到這裡，正確金額看旁邊的數字。 */
export const PAYOUT_PILE_MAX = 5;
/** 疊起來時每顆往上錯開的距離。 */
export const PAYOUT_LIFT = 7;

/** 派彩的節奏（毫秒）：先收輸的，再一注一注推贏的。 */
export const PAYOUT_TIMING = { collect: 320, push: 360, stagger: 110, pop: 220 } as const;

/** 本局合計那一行：左下籌碼的右邊、按鈕上方，跟籌碼同一個高度。 */
export const PAYOUT_TOTAL = { x: 476, fromBottom: 120, w: 408, h: 44, fontSize: 32, noteSize: 18 } as const;

/** 注區旁的字級與最粗的描邊。 */
export const PAYOUT_TEXT = { win: 46, push: 32, tag: 18, stroke: 8 } as const;

export interface PayoutItem {
  spot: SettledSpot;
  kind: Verdict;
  net: number;
  /** 注區旁的字：贏 +400、輸 -100、平手。 */
  text: string;
  /** 沒有自己注區的派彩要另外標名稱。 */
  tag?: string;
}

/** 桌面上每一注的派彩，金額全部來自 settlementSummary；沒押或還沒開的不列。 */
export function payoutItems(summary: SettlementSummary): PayoutItem[] {
  return summary.bets.flatMap(({ spot, label, net }) => {
    if (net === null) {
      return [];
    }
    const kind: Verdict = net > 0 ? 'win' : net < 0 ? 'lose' : 'push';
    const text = kind === 'push' ? '平手' : signedAmount(net);
    return [{ spot, kind, net, text, ...(spot === 'anteBonus' ? { tag: label } : {}) }];
  });
}

/** 推過去的那疊籌碼，面額大的在下面。 */
export function payoutPile(amount: number): ChipDenomination[] {
  return breakdownAmount(amount).slice(0, PAYOUT_PILE_MAX);
}

export interface PayoutSchedule {
  /** 每個贏的注從第幾毫秒開始推。 */
  winAt: number[];
  totalAt: number;
  end: number;
}

/** JP 的注開局就收走了，所以 JP 輸不用再收一次。 */
export const collectsChips = ({ spot, kind }: PayoutItem): boolean => kind === 'lose' && spot !== 'jackpot';

export function payoutSchedule(items: readonly PayoutItem[]): PayoutSchedule {
  const { collect, push, stagger, pop } = PAYOUT_TIMING;
  const start = items.some(collectsChips) ? collect : 0;
  const winAt = items.filter(({ kind }) => kind === 'win').map((_, index) => start + index * stagger);
  const totalAt = winAt.length > 0 ? winAt.at(-1)! + push : start;
  return { winAt, totalAt, end: totalAt + pop };
}

export interface PayoutPlace {
  /** 派彩那疊最底下一顆的中心。 */
  chip: { x: number; y: number };
  text: { x: number; y: number; originX: 0 | 0.5 | 1; maxW: number };
}

/** 派彩籌碼的貼圖尺寸，比注區籌碼小一點；看得到的圓盤是 0.875 倍。 */
export const payoutChipSize = (radius: number): number => Math.round(radius * 1.42);

/** 每一注的派彩放哪：都貼著自己的注區，不碰牌、按鈕與其他注的派彩。 */
export function payoutPlaces(l: TableLayout): Record<SettledSpot, PayoutPlace> {
  const half = payoutChipSize(l.radius) * 0.4375;
  const rise = (PAYOUT_PILE_MAX - 1) * PAYOUT_LIFT;
  /** 桌面可以放字的左右邊界。 */
  const [edgeL, edgeR] = [24, 698];
  const toRight = (x: number, y: number): PayoutPlace => {
    const textX = x + half + 8;
    return { chip: { x, y }, text: { x: textX, y, originX: 0, maxW: edgeR - textX } };
  };
  const toLeft = (x: number, y: number): PayoutPlace => {
    const textX = x - half - 8;
    return { chip: { x, y }, text: { x: textX, y, originX: 1, maxW: textX - edgeL } };
  };
  // Pair Plus 左邊是 JP 牌，所以往下放；Ante Bonus 再往下，在 Ante 的左側
  const pairY = l.pair.y + l.radius + 2 + rise + half;
  const bonus = toLeft(216, pairY + half * 2 + rise + 4);
  const sixX = l.sixCard.x + l.radius + 6 + half;
  const sixY = l.sixCard.y - 14;
  return {
    ante: toRight(360 + l.diamondHalf + 6 + half, l.anteY),
    play: toRight(360 + l.play.box / 2 + 6 + half, l.play.y),
    anteBonus: { ...bonus, text: { ...bonus.text, y: bonus.text.y + 8 } },
    pairPlus: toLeft(216, pairY),
    sixCard: { chip: { x: sixX, y: sixY }, text: { x: 610, y: sixY + half + 22, originX: 0.5, maxW: 172 } },
    // JP 圓盤的注開局就收走了，派彩直接放在圓盤上
    jackpot: { chip: { x: 360, y: l.jpY + 7 }, text: { x: 360, y: l.jpY + l.radius - 14, originX: 0.5, maxW: 156 } },
  };
}
