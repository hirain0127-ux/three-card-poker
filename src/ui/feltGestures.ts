import type { SessionSnapshot } from '../game/session';
import type { FooterButton } from './footerButtons';
import { SHARED_BALANCE, SHARED_FOOTER, SHARED_GESTURE } from './sharedLayout';
import type { GestureActions } from './tableGestures';
import type { TableLayout } from './tableLayout';
import { HUD_BAR } from './tapCatcher';

export type TableAction = 'fold' | 'start' | 'rebet';

/** 手勢成功時牌桌中間的字。 */
export const GESTURE_WORDS: Record<TableAction, string> = { fold: '棄牌', start: '開始', rebet: '重複下注' };

/**
 * 這一刻各手勢代表什麼，跟著看得見的按鈕走（決策者 2026-12-30 20:45、20:48）。
 * ready：那顆按鈕現在按得到，防連點也過了。
 */
export function feltActions(ready: (button: FooterButton) => boolean): GestureActions<TableAction> {
  if (ready('fold')) {
    return { swipeUp: 'fold' };
  }
  return {
    ...(ready('start') ? { doubleTap: 'start' as const } : {}),
    // 等待收回時中格是「收回籌碼」，上滑等於連按它再按重複下注
    ...(ready('rebet') || ready('collect') ? { swipeUp: 'rebet' as const } : {}),
  };
}

/** 右下選籌碼那一排只在下注階段出現；按下「開始」就收，沒有動畫，兩款一致。 */
export const chipTrayShown = (phase: SessionSnapshot['phase']): boolean => phase === 'betting';

/**
 * 牌桌空白處：不在上方按鈕列、注區（含外圍一圈），也不在左下籌碼框以下。牌由外面另外判斷。
 * trayShown：看得到籌碼時，籌碼與外圍一圈不算；收起後那一塊就是空白處（決策者 2026-12-31 01:18）。
 */
export function onBlankFelt(l: TableLayout, stageHeight: number, x: number, y: number, trayShown: boolean): boolean {
  const { spotMargin: margin } = SHARED_GESTURE;
  const near = (at: { x: number; y: number }, radius: number): boolean => Math.hypot(x - at.x, y - at.y) <= radius + margin;
  const { chips } = SHARED_FOOTER;
  const half = l.play.box / 2 + margin;
  return (
    y > HUD_BAR.y + HUD_BAR.h / 2 &&
    y < stageHeight - SHARED_BALANCE.fromBottom - SHARED_BALANCE.h / 2 &&
    !near(l.pair, l.radius) &&
    !near(l.sixCard, l.radius) &&
    !near({ x: 360, y: l.jpY }, l.radius) &&
    !near({ x: 360, y: l.anteY }, l.diamondHalf) &&
    !(Math.abs(x - 360) <= half && Math.abs(y - l.play.y) <= half) &&
    !(trayShown && chips.fromBottom.some((up) => near({ x: chips.x, y: stageHeight - up }, chips.hitRadius)))
  );
}
