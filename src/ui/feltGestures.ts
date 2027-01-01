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
 * 注區與籌碼 hit 物件的名字：手指從這些地方開始只能上滑，
 * 雙擊不搶（點注區是加注、點籌碼是選籌碼）。兩桌同名同規則。
 */
export const GESTURE_SWIPE_ONLY = 'gesture-swipe-only';

/**
 * 這一點能做哪些手勢（2027-01-01 放寬，兩桌共用同一套）：
 * 牌面與空白處雙擊、上滑都可以——以前只認空白處，牌和注區
 * 佔掉大半張桌，手勢幾乎沒地方做，等於沒有這個功能。
 * 注區與籌碼盤只能上滑（拖曳本來就會取消加注／選籌碼）；
 * Play 區點下去就是跟注、上方按鈕列與左下籌碼框以下不做手勢。
 * trayShown：籌碼盤收起後那一塊就是一般桌面。
 */
export type GestureZone = 'full' | 'swipe' | 'none';

export function feltGestureZone(l: TableLayout, stageHeight: number, x: number, y: number, trayShown: boolean): GestureZone {
  const { spotMargin: margin } = SHARED_GESTURE;
  const near = (at: { x: number; y: number }, radius: number): boolean => Math.hypot(x - at.x, y - at.y) <= radius + margin;
  const { chips } = SHARED_FOOTER;
  const half = l.play.box / 2 + margin;
  if (
    y <= HUD_BAR.y + HUD_BAR.h / 2 ||
    y >= stageHeight - SHARED_BALANCE.fromBottom - SHARED_BALANCE.h / 2 ||
    (Math.abs(x - 360) <= half && Math.abs(y - l.play.y) <= half)
  ) {
    return 'none';
  }
  if (
    near(l.pair, l.radius) ||
    near(l.sixCard, l.radius) ||
    near({ x: 360, y: l.jpY }, l.radius) ||
    near({ x: 360, y: l.anteY }, l.diamondHalf) ||
    (trayShown && chips.fromBottom.some((up) => near({ x: chips.x, y: stageHeight - up }, chips.hitRadius)))
  ) {
    return 'swipe';
  }
  return 'full';
}
