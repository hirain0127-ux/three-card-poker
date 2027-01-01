/** 邊咪換到咪角的連續動作，只有計算，不碰 Phaser。照分鏡 v2（決策者 2027-01-01 19:34）。 */
import { DEFAULT_CORNER_CONFIG } from '../sideSqueeze/corner';
import { CORNER_STACK_RIGHT, STACK_RIGHT } from './sideLayout';

/**
 * 每一段結束的時間（毫秒）：收齊、右手滑出、右手伸回牌下、輕拉出白邊。
 * 共 660，照分鏡。中間放慢過，決策者 2027-01-01 21:06 改回來：太快的是玩家自己拉的時候，見 cornerPullOf。
 */
export const CROSS = { gather: 220, out: 360, back: 540, nudge: 660 } as const;

/** 右手要完全離開畫面才換圖，不能看到切換。 */
const OUT = { x: 480, y: 70, rotation: 18 };

export interface CrossFrame {
  /** 疊牌右緣在畫面上的 x；左手跟著它走。 */
  stack: number;
  /** 第三張拉開多少（牌長的比例）。 */
  pull: number;
  /** 右手是哪一種拿法。 */
  grip: 'side' | 'corner';
  /** 右手離開牌的距離與轉角（度）。 */
  right: { x: number; y: number; rotation: number };
}

const AT_CARD = { x: 0, y: 0, rotation: 0 };

export function crossFrame(ms: number, fromPull: number): CrossFrame {
  const part = (from: number, to: number) => Math.min(1, Math.max(0, (ms - from) / (to - from)));
  if (ms < CROSS.gather) {
    const t = smooth(part(0, CROSS.gather));
    return { stack: STACK_RIGHT + (CORNER_STACK_RIGHT - STACK_RIGHT) * t, pull: fromPull * (1 - t), grip: 'side', right: AT_CARD };
  }
  const covered = { stack: CORNER_STACK_RIGHT, pull: 0 };
  if (ms < CROSS.out) {
    const t = part(CROSS.gather, CROSS.out) ** 2;
    return { ...covered, grip: 'side', right: { x: OUT.x * t, y: OUT.y * t, rotation: OUT.rotation * t } };
  }
  const away = (1 - part(CROSS.out, CROSS.back)) ** 2;
  return {
    stack: CORNER_STACK_RIGHT,
    pull: DEFAULT_CORNER_CONFIG.nudge * smooth(part(CROSS.back, CROSS.nudge)),
    grip: 'corner',
    right: { x: OUT.x * away, y: OUT.y * away, rotation: 0 },
  };
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}
