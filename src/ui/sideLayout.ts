/** 邊咪的擺放位置，只有計算，不碰 Phaser。牌逆時針轉 90 度橫放：牌頂朝左、牌底朝右。 */
import { DESIGN_OFFSET_Y } from '../config/game';
import { cornerCover, type SideFace } from '../sideSqueeze/core';

/** 橫拉時的牌寬；牌組縮放以它為準。 */
const SLIDE_CARD_WIDTH = 472;
const SLIDE_CARD_LENGTH = (SLIDE_CARD_WIDTH * 3.5) / 2.5;

/** 牌和手一起放大的倍率（決策者 2027-01-01 18:40）。 */
export const SIDE_ZOOM = 1.2;
const BASE_LENGTH = 500;
const LENGTH = BASE_LENGTH * SIDE_ZOOM;
const SCALE = LENGTH / SLIDE_CARD_LENGTH;
/** 橫放的牌在畫面上的長邊（左右）與短邊（上下）。 */
export const SIDE_CARD = { length: LENGTH, short: SLIDE_CARD_WIDTH * SCALE, scale: SCALE };

/** 手指走同樣的距離，拉出的進度是原本的幾倍（決策者 2027-01-01 18:49）。 */
const PULL_RATE = 2;

/** 手指往右移 dx（畫面單位）是多少進度（牌長的比例）。以放大前的牌長算，放大才不會把靈敏度吃掉。 */
export function pullOf(dx: number): number {
  return (dx * PULL_RATE) / BASE_LENGTH;
}

/**
 * 疊牌右緣在畫面上的 x。右手會把第三張往右帶 0.74 個牌長，
 * 所以整疊靠左、左半截在畫面外，第三張到揭曉前才不會出畫面。
 */
const STACK_RIGHT = 266;

export function sidePose(): { x: number; y: number; rotation: number; scale: number } {
  return { x: STACK_RIGHT - LENGTH / 2, y: 620 + DESIGN_OFFSET_Y, rotation: -Math.PI / 2, scale: SCALE };
}

/** 提示下緣最低到這裡，再下去就碰到手。 */
const HINT_BOTTOM = 222;

/** 三種咪法提示框中心的 y。行數多時往上移，不碰到手；矮螢幕以上緣不出畫面優先。 */
export function hintY(height: number, offset = DESIGN_OFFSET_Y): number {
  return Math.max(Math.min(112, HINT_BOTTOM - height / 2) + offset, height / 2 + 8);
}

/** 揭曉時整組往左移這麼多，抽出來的第三張剛好在畫面正中間。 */
export const REVEAL_SHIFT = 360 - (STACK_RIGHT + LENGTH / 2);

/**
 * 誰蓋住第三張。both：前兩張疊在一起。second：只有第二張，第一張放到上方。
 * 位置是牌組的本地座標（x 正向是畫面上方）；露出順序不受影響。
 */
export const SIDE_COVERS = {
  both: { first: { x: 0, y: 0 } },
  second: { first: { x: SLIDE_CARD_WIDTH * 1.06, y: 0 } },
} as const;

/** 決策者還沒選（2027-01-01），先照建議用 both；要換只改這一行。 */
export const SIDE_COVER: keyof typeof SIDE_COVERS = 'both';

/** 先露出那一頭的角標，用同紙色蓋住；只蓋已經從疊牌底下出來的部分。還沒出來是 null。 */
export function cornerPatch(
  face: SideFace,
  pull: number,
): { x: number; y: number; width: number; height: number } | null {
  const unit = LENGTH / face.height;
  const pose = sidePose();
  const box = cornerCover(face);
  const cardLeft = pose.x - LENGTH / 2 + pull * LENGTH;
  const x = Math.max(STACK_RIGHT, cardLeft + box.top * unit);
  const width = cardLeft + box.bottom * unit - x;
  return width <= 0
    ? null
    : {
        x,
        y: pose.y - (box.right - face.width / 2) * unit,
        width,
        height: (box.right - box.left) * unit,
      };
}
