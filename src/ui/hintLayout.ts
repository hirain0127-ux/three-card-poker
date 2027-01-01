/** 咪牌提示框放哪裡、字多大，只有計算，不碰 Phaser。黑底不能蓋到手或牌（決策者 2027-01-01 21:35）。 */
import { DESIGN_OFFSET_Y, GAME_WIDTH } from '../config/game';

export type HintKind = 'slide' | 'last' | 'side' | 'corner';

/**
 * 行高是字級的幾倍。手機的中文字型行高差很多（桌機約 1.1、Android 約 1.27），
 * 照字型走的話同樣四行在 Android 上會高出一截，壓到手。
 */
export const HINT_LINE = 1.1;

/** 放得下時的字級。邊咪、咪角比較大，390 寬的手機上約 28px（決策者 2027-01-01 18:54），其他約 24px。 */
export const HINT_SIZE: Record<HintKind, number> = { slide: 44, last: 44, side: 52, corner: 52 };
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

export interface HintBox {
  /** 含黑底。 */
  width: number;
  height: number;
  /** 換成這句時，手已經往右移了多遠。 */
  shift: number;
}

/** 框中心的 x。邊咪靠左放，離右上進來的手遠一點。 */
export function hintX(kind: HintKind, width: number): number {
  return kind === 'side' ? Math.min(GAME_WIDTH / 2, width / 2 + EDGE) : GAME_WIDTH / 2;
}

/** 箭頭只有往右、往下兩組，四種咪法共用（決策者 2027-01-01 22:08）。 */
export type ArrowWay = 'right' | 'down';
export const ARROW_WAY: Record<HintKind, ArrowWay> = { slide: 'right', last: 'down', side: 'right', corner: 'right' };
/** 箭頭離提示框這麼遠；粗細在 thin 和 thick 之間，照空間決定。span 是往下那組最多滑過的範圍。 */
const ARROW = { gap: 8, thin: 32, thick: 56, right: { length: 170, travel: 110 }, down: { span: 200, head: 0.62 } };
/** 橫式往下咪：手和牌最高到這裡。咪角：左手指和牌最高到這裡。 */
const LAST_TOP = 344;
const CORNER_TOP = 336;

/** 剛進入這種咪法時，箭頭最低可以到哪裡（以原始高度排的 y）。x 是箭頭的中心。 */
function arrowFloor(kind: HintKind, x: number): number {
  if (kind === 'last') return LAST_TOP - GAP;
  if (kind === 'corner') return CORNER_TOP - GAP;
  return handTop(kind, x + (ARROW.right.length + ARROW.right.travel) / 2) - GAP;
}

/**
 * 從平常的字級往下找，第一個放得進畫面上緣和手之間的，和框的上緣。
 * boxes 是這個字級下，這種咪法會出現的每一句各多大，第一個是剛進入時的那句，它下面還要留箭頭的位置。
 * 每一句共用一個字級和上緣，拉牌時才不會跳。橫式往下咪的字跟往右咪放在同一個地方。
 */
export function fitHint(
  kind: HintKind,
  boxes: (size: number) => readonly HintBox[],
  offset = DESIGN_OFFSET_Y,
): { size: number; top: number } {
  if (kind === 'last') {
    return fitHint('slide', boxes, offset);
  }
  for (let size = HINT_SIZE[kind]; ; size -= 1) {
    const all = boxes(size);
    const entry = all[0]!;
    const floor = arrowFloor(kind, hintX(kind, entry.width)) + offset - entry.height - ARROW.gap;
    const textTop = Math.min(
      ...all.map(({ width, height, shift }) => handTop(kind, hintX(kind, width) + width / 2 - shift) + offset - GAP - height),
    );
    if (Math.min(textTop, floor - ARROW.thin) >= EDGE || size <= SMALLEST) {
      return { size, top: Math.max(EDGE, Math.min(CENTER_Y + offset - entry.height / 2, textTop, floor - ARROW.thick)) };
    }
  }
}

/** 黑底在文字外面留多少。 */
export const HINT_PAD = { x: 26, y: 10 };

/** 箭頭滑過的範圍：中心、箭頭的長和粗、來回的距離。 */
export interface GuideArea {
  x: number;
  y: number;
  length: number;
  thickness: number;
  travel: number;
  way: ArrowWay;
}

/** 箭頭在提示框和手之間，沿著拉的方向滑。box 是剛進入時的提示框。 */
export function guideArea(
  kind: HintKind,
  box: { x: number; top: number; height: number },
  offset = DESIGN_OFFSET_Y,
): GuideArea {
  const from = box.top + box.height + ARROW.gap;
  const room = arrowFloor(kind, box.x) + offset - from;
  const way = ARROW_WAY[kind];
  if (way === 'down') {
    const span = Math.min(ARROW.down.span, room);
    const length = span * ARROW.down.head;
    return { x: box.x, y: from + span / 2, length, thickness: ARROW.thick, travel: span - length, way };
  }
  const thickness = Math.min(ARROW.thick, room);
  return { x: box.x, y: from + thickness / 2, ...ARROW.right, thickness, way };
}
