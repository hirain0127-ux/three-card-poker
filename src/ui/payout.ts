import type { ChipDenomination } from '../config/game';
import { breakdownAmount } from './chips';
import { signedAmount } from './format';
import type { SessionSnapshot } from '../game/session';
import type { SettledSpot, SettlementSummary, Verdict } from './settlement';
import { SHARED_COLLECT, SHARED_PAYOUT } from './sharedLayout';
import type { TableLayout } from './tableLayout';

export const {
  pileMax: PAYOUT_PILE_MAX,
  lift: PAYOUT_LIFT,
  timing: PAYOUT_TIMING,
  text: PAYOUT_TEXT,
  total: PAYOUT_TOTAL,
} = SHARED_PAYOUT;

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
  /** 每個輸的注從第幾毫秒開始收。 */
  collectAt: number[];
  /** 每個贏的注從第幾毫秒開始推。 */
  winAt: number[];
  totalAt: number;
  end: number;
}

/** JP 的注開局就收走了，所以 JP 輸不用再收一次。 */
export const collectsChips = ({ spot, kind }: PayoutItem): boolean => kind === 'lose' && spot !== 'jackpot';

export function payoutSchedule(items: readonly PayoutItem[]): PayoutSchedule {
  const { collect, collectStagger, fade, push, stagger, pop } = PAYOUT_TIMING;
  const collectAt = items.filter(collectsChips).map((_, index) => index * collectStagger);
  const start = collectAt.length > 0 ? collectAt.at(-1)! + collect + fade : 0;
  const winAt = items.filter(({ kind }) => kind === 'win').map((_, index) => start + index * stagger);
  const totalAt = winAt.length > 0 ? winAt.at(-1)! + push : start;
  return { collectAt, winAt, totalAt, end: totalAt + pop };
}

/** 這一局回到玩家手上的總額：退回的本金加賠付，JP 開完才算進來。 */
export function returnedAmount({ settlement, jackpot }: Pick<SessionSnapshot, 'settlement' | 'jackpot'>): number {
  return (settlement?.mainReturned ?? 0) + (jackpot?.returned ?? 0);
}

/** 收回 count 疊籌碼的節奏，從第一疊出發算起。 */
export function collectSchedule(count: number): { flyAt: number[]; rollAt: number; fadeAt: number; end: number } {
  const { flyMs, staggerMs, rollMs, float } = SHARED_COLLECT;
  const flyAt = Array.from({ length: count }, (_, index) => index * staggerMs);
  const landed = (flyAt.at(-1) ?? 0) + flyMs;
  const fadeAt = Math.max(landed, flyMs + rollMs);
  return { flyAt, rollAt: flyMs, fadeAt, end: fadeAt + float.fadeMs };
}

/** 籌碼從哪裡推出來、收回哪裡：莊家三張牌下緣的正中央。 */
export function dealerSpot(l: TableLayout): { x: number; y: number } {
  return { x: 360, y: l.dealerY + l.cardHeight / 2 };
}

export interface PayoutPlace {
  /** 派彩那疊最底下一顆的中心。 */
  chip: { x: number; y: number };
  text: { x: number; y: number; originX: 0 | 0.5 | 1; maxW: number };
  /** 名稱標籤的 y，只有 Ante Bonus 用。 */
  tagY?: number;
}

/** 派彩籌碼的貼圖尺寸，比注區籌碼小一點；看得到的圓盤是 0.875 倍。 */
export const payoutChipSize = (radius: number): number => Math.round(radius * 1.42);

/** 「平手」貼在注區右邊，跟輸的小字同一側。 */
export function pushLabelX(l: TableLayout, spot: SettledSpot): number {
  return 360 + (spot === 'play' ? l.play.box / 2 : l.diamondHalf) + 10;
}

/**
 * 每一注的派彩放哪（決策者 2026-12-30 16:30）：Pair Plus、Ante、Play 與 Ante Bonus 在左，6 Card 在右，
 * 金額緊貼在籌碼下方。左側分兩欄：靠注區的是 Ante 與 Play，外側是 Pair Plus 與 Ante Bonus。
 * 有發 JP 牌時，Pair Plus 正左邊被牌佔住，改放牌的正下方。
 */
export function payoutPlaces(l: TableLayout, jpCards: boolean): Record<SettledSpot, PayoutPlace> {
  const half = payoutChipSize(l.radius) * 0.4375;
  const rise = (PAYOUT_PILE_MAX - 1) * PAYOUT_LIFT;
  /** 金額的半高，含描邊。 */
  const textHalf = Math.ceil(PAYOUT_TEXT.win * 0.36 + PAYOUT_TEXT.stroke / 2);
  const tagHalf = 11;
  /** 桌面可以放字的左右邊界，以及左側兩欄的分界。 */
  const [edgeL, edgeR, outer] = [24, 698, 144];
  /** 疊滿時上緣剛好在 top 之下的底座位置。 */
  const below = (top: number): number => top + 2 + rise + half;
  const textUnder = (chipY: number): number => chipY + half + 2 + textHalf;
  /** 籌碼與金額都靠右對齊在 right。 */
  const leftOf = (right: number, chipY: number, edge: number, textRight = right): PayoutPlace => ({
    chip: { x: right - half, y: chipY },
    text: { x: textRight, y: textUnder(chipY), originX: 1, maxW: textRight - edge },
  });

  const pairBottom = l.pair.y + l.radius;
  const playLeft = 360 - l.play.box / 2 - 6;
  const ante = leftOf(360 - l.diamondHalf - 6, Math.max(l.anteY, below(pairBottom)), outer + 4, playLeft);
  const play = leftOf(playLeft, Math.max(l.play.y, below(ante.text.y + textHalf)), outer + 4);

  const jpBottom = l.jpCards.y + (l.cardHeight * l.jpCards.scale) / 2;
  const underCards = leftOf(outer, below(jpBottom), edgeL);
  const pairPlus = jpCards ? underCards : leftOf(l.pair.x - l.radius - 6, l.pair.y, edgeL);
  // Ante Bonus 多一行名稱，位置不隨有沒有 JP 牌改變
  const bonusY = Math.max(play.chip.y - half, below(underCards.text.y + textHalf));
  const tagY = bonusY + half + 1 + tagHalf;
  const bonus = leftOf(outer, bonusY, edgeL);

  const sixX = l.sixCard.x + l.radius + 6;
  const discTop = l.jpY - l.radius;
  return {
    ante,
    play,
    anteBonus: { ...bonus, text: { ...bonus.text, y: tagY + tagHalf + textHalf }, tagY },
    pairPlus,
    sixCard: {
      chip: { x: sixX + half, y: l.sixCard.y },
      text: { x: sixX, y: textUnder(l.sixCard.y), originX: 0, maxW: edgeR - sixX },
    },
    // JP 圓盤的注開局就收走了，派彩放在圓盤上；金額放圓盤上半部，兩旁的圓圈在那個高度還沒開始變寬
    jackpot: {
      chip: { x: 360, y: discTop + textHalf * 2 + half + 14 },
      text: { x: 360, y: discTop + textHalf, originX: 0.5, maxW: 166 },
    },
  };
}
