/** 咪牌提示框放哪裡、字多大，只有計算，不碰 Phaser。黑底不能蓋到手或牌（決策者 2027-01-01 21:35）。 */
import { DESIGN_OFFSET_Y, GAME_WIDTH } from '../config/game';

export type HintKind = 'slide' | 'last' | 'side' | 'corner';

/**
 * 行高是字級的幾倍。手機的中文字型行高差很多（桌機約 1.1、Android 約 1.27），
 * 照字型走的話同樣四行在 Android 上會高出一截，壓到手。
 */
export const HINT_LINE = 1.1;

/** 放得下時的字級。邊咪、咪角比較大，390 寬的手機上約 28px（決策者 2027-01-01 18:54），其他約 24px。 */
const SIZE: Record<HintKind, number> = { slide: 44, last: 44, side: 52, corner: 52 };
const SMALLEST = 34;
/** 離畫面上緣和左緣。 */
const EDGE = 8;
/** 離手至少這麼遠。 */
const GAP = 10;
/** 上方夠空時，框的中心在這裡。 */
const CENTER_Y = 112;

/** 橫拉的右手最高到這裡，16 款主題手套也一樣。換橫式往下咪時這隻手還在淡出，所以共用。 */
const SLIDE_HAND_TOP = 208;
/** 邊咪的右手從右上斜著進來：畫面 x 左邊，手的上緣最高在 y。拉牌時手往右移，只會更遠。 */
const SIDE_HAND_TOP = [[240, 316], [280, 296], [320, 277], [360, 264], [400, 248], [440, 237], [480, 224], [520, 214], [560, 202], [600, 192], [640, 187], [720, 182]] as const;

/** 框的右緣在 right 時，下面的手最高到哪裡（以原始高度排的 y）。 */
function handTop(kind: HintKind, right: number): number {
  if (kind === 'slide' || kind === 'last') {
    return SLIDE_HAND_TOP;
  }
  // 換到咪角時字先變，邊咪的右手還沒離開
  const next = SIDE_HAND_TOP.findIndex(([x]) => right <= x);
  if (next <= 0) {
    return SIDE_HAND_TOP[next === 0 ? 0 : SIDE_HAND_TOP.length - 1]![1];
  }
  const [[x0, y0], [x1, y1]] = [SIDE_HAND_TOP[next - 1]!, SIDE_HAND_TOP[next]!];
  return y0 + ((y1 - y0) * (right - x0)) / (x1 - x0);
}

/** 從平常的字級往下找，第一個放得進畫面上緣和手之間的。measure 量出這個字級的框多大（含黑底）。 */
export function fitHint(
  kind: HintKind,
  measure: (size: number) => { width: number; height: number },
  offset = DESIGN_OFFSET_Y,
): { size: number; x: number; y: number } {
  for (let size = SIZE[kind]; ; size -= 1) {
    const { width, height } = measure(size);
    // 邊咪靠左放，離右上進來的手遠一點
    const x = kind === 'side' ? Math.min(GAME_WIDTH / 2, width / 2 + EDGE) : GAME_WIDTH / 2;
    const lowest = handTop(kind, x + width / 2) + offset - GAP;
    if (height + EDGE <= lowest || size <= SMALLEST) {
      return { size, x, y: Math.max(EDGE + height / 2, Math.min(CENTER_Y + offset, lowest - height / 2)) };
    }
  }
}
