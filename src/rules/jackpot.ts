import { JACKPOT_PAYTABLE, type JackpotPayRow } from '../config/payouts';
import { evaluateHand5, type Hand5, type Hand5Category } from './hand5';
import type { Card } from './cards';

export interface JackpotResolution {
  hand: Hand5;
  row: JackpotPayRow | null;
  win: boolean;
  payout: number;
  fromPool: boolean;
  resetPool: boolean;
}

export function findJackpotPayRow(
  category: Hand5Category,
  table: readonly JackpotPayRow[] = JACKPOT_PAYTABLE,
): JackpotPayRow | null {
  return table.find((row) => row.category === category) ?? null;
}

/**
 * 計算 JP 派彩。
 * - 百分比：獎金 = 彩池 × 百分比，從彩池扣除；100% 後呼叫端應把彩池重置回起始值。
 * - for 1：獎金 = 倍數 × 押注（含本金），由莊家支付，不扣彩池。
 * - 原押注不另退回。
 */
export function resolveJackpot(
  cards: readonly Card[],
  poolAmount: number,
  wager: number,
  table: readonly JackpotPayRow[] = JACKPOT_PAYTABLE,
): JackpotResolution {
  const hand = evaluateHand5(cards);
  const row = findJackpotPayRow(hand.category, table);
  if (!row) {
    return {
      hand,
      row: null,
      win: false,
      payout: 0,
      fromPool: false,
      resetPool: false,
    };
  }

  if (row.kind === 'percent') {
    const payout = Math.floor((poolAmount * row.value) / 100);
    return {
      hand,
      row,
      win: payout > 0,
      payout,
      fromPool: true,
      resetPool: row.value >= 100,
    };
  }

  return {
    hand,
    row,
    win: true,
    payout: row.value * wager,
    fromPool: false,
    resetPool: false,
  };
}
