/**
 * 牌面的排版數據，照實體牌照片量出來的：先把每張牌做透視校正成 750×1050 的正面，
 * 再量花色與數字的中心和大小。實體牌左上與右下對稱，所以取兩邊的平均。
 * 不依賴 Phaser，也不需要任何圖檔。
 */
import type { Rank, Suit } from '../../rules/cards';

/** 牌面座標。寬高比就是 2.5:3.5。 */
export const FACE_WIDTH = 750;
export const FACE_HEIGHT = 1050;

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Size {
  width: number;
  height: number;
}

const CENTER_X = FACE_WIDTH / 2;
const CENTER_Y = FACE_HEIGHT / 2;

/** 點數牌花色的大小。梅花與方塊直接量自照片，紅心與黑桃依角標和人頭牌的花色比例換算。 */
export const PIP_SIZE: Record<Suit, Size> = {
  c: { width: 182.7, height: 178.3 },
  d: { width: 148, height: 194.5 },
  h: { width: 162, height: 188 },
  s: { width: 155, height: 193 },
};

/** 左右兩欄夾在中段的花色，實體牌印得稍窄。 */
const INNER_WIDTH = 0.974;

export interface Pip {
  x: number;
  y: number;
  /** 倒過來印。 */
  down: boolean;
  widthScale: number;
}

/** 四角花色離牌中心的距離，與中段花色往內縮之後的距離。 */
const CORNER_DX = 175;
const INNER_DX = 166.5;
const CORNER_DY = 318.7;
/** 9、10 的四列等距。 */
const INNER_DY = CORNER_DY / 3;
/** 7、8 中欄的花色落在上下兩列正中間；10 的落在第一、二列正中間。 */
const HALF_DY = CORNER_DY / 2;
const TEN_DY = (CORNER_DY + INNER_DY) / 2;

const pip = (dx: number, dy: number, down = dy > 0, widthScale = 1): Pip => ({
  x: CENTER_X + dx,
  y: CENTER_Y + dy,
  down,
  widthScale,
});
const pair = (dx: number, dy: number, down?: boolean): Pip[] =>
  [-dx, dx].map((x) => pip(x, dy, down, dx === INNER_DX ? INNER_WIDTH : 1));
const corners = [...pair(CORNER_DX, -CORNER_DY), ...pair(CORNER_DX, CORNER_DY)];

/** A 到 10 的花色排列與方向，跟照片裡的梅花一樣；其他花色用同一組位置。 */
export const PIPS: Partial<Record<Rank, readonly Pip[]>> = {
  14: [pip(0, 0, true)],
  2: [pip(0, -CORNER_DY), pip(0, CORNER_DY)],
  3: [pip(0, -CORNER_DY), pip(0, 0, true), pip(0, CORNER_DY)],
  4: corners,
  5: [...corners, pip(0, 0, false)],
  6: [...corners, ...pair(INNER_DX, 0, true)],
  7: [...corners, ...pair(INNER_DX, 0, false), pip(0, -HALF_DY)],
  8: [...corners, ...pair(INNER_DX, 0, false), pip(0, -HALF_DY), pip(0, HALF_DY)],
  9: [...corners, ...pair(INNER_DX, -INNER_DY), ...pair(INNER_DX, INNER_DY), pip(0, 0, true)],
  10: [...corners, ...pair(INNER_DX, -INNER_DY), ...pair(INNER_DX, INNER_DY), pip(0, -TEN_DY), pip(0, TEN_DY)],
};

/** 黑桃 A 的 HB 字樣實際的範圍，畫法在 spadeAHbLow.ts。 */
export const SPADE_A_HB: Box = { left: 298, right: 450, top: 836, bottom: 912 };

/** 黑桃 A 整片圖樣的範圍，從花環頂到 HB 字樣。 */
export const SPADE_A_ART: Box = { left: 38, right: 705, top: 184, bottom: SPADE_A_HB.bottom };

/** 人頭牌的框線。 */
export const COURT_FRAME: Box = { left: 123.7, right: 626.3, top: 117.5, bottom: 932.5 };
export const COURT_FRAME_LINE = 5.5;

/** 人頭牌框內左上角的花色；右下角是它轉 180 度。方塊沒有照片，依其他花色的比例換算。 */
export const COURT_SUIT: Record<Suit, Size & { x: number; y: number }> = {
  c: { x: 216, y: 210.7, width: 152.5, height: 154.7 },
  h: { x: 202.5, y: 220, width: 129, height: 159.2 },
  s: { x: 206.5, y: 225, width: 125.5, height: 164.8 },
  d: { x: 199, y: 220, width: 117, height: 159 },
};

/** 角標數字下方的小花色。 */
const INDEX_SUIT_CENTER = { x: 61, y: 197.8 };
const INDEX_SUIT_SIZE: Record<Suit, Size> = {
  c: { width: 68.3, height: 69.8 },
  s: { width: 59, height: 75.7 },
  d: { width: 55.2, height: 73.2 },
  h: { width: 63.8, height: 74 },
};

export function indexSuitBox(suit: Suit): Box {
  const { width, height } = INDEX_SUIT_SIZE[suit];
  const { x, y } = INDEX_SUIT_CENTER;
  return { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 };
}

/** 角標的一個字：fill 是填滿的外形，strokes 是等粗的筆畫（平頭、尖角）。 */
export interface IndexGlyph {
  fill?: string;
  strokes?: ReadonlyArray<{ d: string; width: number }>;
  /** 字在描圖座標裡的範圍，畫的時候移到固定的中心。 */
  box: Box;
}

const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, right, top, bottom });

/** 每個字都照放大的照片描，牌面座標的單位。 */
export const INDEX_GLYPHS: Record<Rank, IndexGlyph> = {
  14: {
    fill: 'M56 38H67L86.5 128H94V137.5H68V128H75.2L72 113.7H50.5L47.2 128H53.5V137.5H27.5V128H35.8ZM61.2 62.5L52 104H70.5Z',
    box: box(27.5, 38, 94, 137.5),
  },
  2: {
    strokes: [
      {
        d: 'M39.2 65.5V61C39.2 46 48 36.8 61 36.8C74.5 36.8 84.2 46 84.2 59C84.2 70 79.5 77 72 83.5L53 97.5C44 104.5 39.2 111 39.2 121V132.8H84.6V115',
        width: 11.2,
      },
    ],
    box: box(33.6, 31.2, 90.2, 138.4),
  },
  3: {
    fill: 'M32.5 32H89V39.5L69.5 60.5V67L58 79L50.2 82L45.5 72.5L70 42.5H44V54H32.5Z',
    strokes: [{ d: 'M48.5 77C54 73 60 71.7 66 71.7C82 71.7 91.5 85 91.5 102.5C91.5 120 82 132.5 64.5 132.5C50 132.5 40.5 125 36.8 110.8', width: 11 }],
    box: box(31.5, 32, 97, 138),
  },
  4: {
    fill: 'M69 34H79.5V103.5H90.5V114.2H79.5V130H83.5V141H65V130H69V114.2H28V103ZM69 59.5L43.5 103.5H69Z',
    box: box(28, 34, 90.5, 141),
  },
  5: {
    strokes: [
      { d: 'M86 39.6H38.6V80.8', width: 11.2 },
      { d: 'M39 76C44 68 51 64.2 60 64.2C76 64.2 86.2 78.5 86.2 101.5C86.2 122 77 135.4 59 135.4C45.5 135.4 37 127 34.6 112', width: 11.2 },
    ],
    box: box(29.1, 34, 91.8, 141),
  },
  6: {
    strokes: [
      { d: 'M82 55.5C78 47 71.5 41.2 61 41.2C44 41.2 35.6 56 35.6 80V105', width: 11.2 },
      { d: 'M35.6 105C35.6 84 46 70.6 60.2 70.6C74.5 70.6 84.6 84 84.6 105C84.6 126 74.5 139.2 60.2 139.2C46 139.2 35.6 126 35.6 105Z', width: 11.2 },
    ],
    box: box(30, 35.6, 90.2, 144.8),
  },
  7: {
    fill: 'M32 37H90.5V49.5C77 73 63 107 60 144H48.2C50.5 108 62 74 76.5 48.5H44V61H32Z',
    box: box(32, 37, 90.5, 144),
  },
  8: {
    fill: 'M41.5 79H79.5V93.5H41.5Z',
    strokes: [
      { d: 'M36.4 63.7C36.4 51 47 41.4 60.4 41.4C74 41.4 84.4 51 84.4 63.7C84.4 76.4 74 86 60.4 86C47 86 36.4 76.4 36.4 63.7Z', width: 11.2 },
      { d: 'M31.9 113.8C31.9 98.5 44.5 87 60.4 87C76.5 87 89 98.5 89 113.8C89 129 76.5 140.8 60.4 140.8C44.5 140.8 31.9 129 31.9 113.8Z', width: 11.2 },
    ],
    box: box(26.3, 35.8, 94.6, 146.4),
  },
  9: {
    strokes: [
      { d: 'M38.2 124.9C42.2 133.4 48.7 139.2 59.2 139.2C76.2 139.2 84.6 124.4 84.6 100.4V75.4', width: 11.2 },
      { d: 'M84.6 75.4C84.6 96.4 74.2 109.8 60 109.8C45.7 109.8 35.6 96.4 35.6 75.4C35.6 54.4 45.7 41.2 60 41.2C74.2 41.2 84.6 54.4 84.6 75.4Z', width: 11.2 },
    ],
    box: box(30, 35.6, 90.2, 144.8),
  },
  10: {
    fill: 'M29.8 37H41.8V141.5H29.8Z',
    strokes: [{ d: 'M55.4 56C55.4 46.5 61.5 40.6 70.6 40.6C79.8 40.6 85.8 46.5 85.8 56V123.5C85.8 133 79.8 138.9 70.6 138.9C61.5 138.9 55.4 133 55.4 123.5Z', width: 10.4 }],
    box: box(29.8, 35.4, 91, 144.1),
  },
  11: {
    fill: 'M56 35H86.5V45H56Z',
    strokes: [{ d: 'M71.3 40V112C71.3 127 64.5 134.6 53 134.6C41 134.6 34.5 125 34.5 108.3', width: 10.4 }],
    box: box(29.3, 35, 86.5, 139.8),
  },
  12: {
    strokes: [
      { d: 'M46.7 56.5C46.7 46.5 53 40.7 63 40.7C73 40.7 79.4 46.5 79.4 56.5V123C79.4 133 73 138.9 63 138.9C53 138.9 46.7 133 46.7 123Z', width: 9.4 },
      { d: 'M34 103.3H48C60 103.3 68 118 74.5 126C79 132 82 135.8 91 135.8', width: 9.8 },
    ],
    box: box(34, 36, 91, 143.6),
  },
  13: {
    fill: 'M31 38H57V48H49.4V83.5H51.8L74 48H63V38H93V48H83.6L64.6 78.5L85.6 129H93V139H64V129H74.6L59 90L49.4 104V129H57V139H31V129H39.4V48H31Z',
    box: box(31, 38, 93, 139),
  },
};

/** 所有數字共用的中心。 */
const INDEX_CENTER = { x: 60.8, y: 89.2 };

/** 描圖座標移到牌面上的距離。 */
export function indexGlyphShift(rank: Rank): { x: number; y: number } {
  const { left, right, top, bottom } = INDEX_GLYPHS[rank].box;
  return { x: INDEX_CENTER.x - (left + right) / 2, y: INDEX_CENTER.y - (top + bottom) / 2 };
}

/** 左上角數字在牌面上的範圍。 */
export function indexNumberBox(rank: Rank): Box {
  const { left, right, top, bottom } = INDEX_GLYPHS[rank].box;
  const { x, y } = indexGlyphShift(rank);
  return { left: left + x, right: right + x, top: top + y, bottom: bottom + y };
}

/** 牌中央的花色最左會到哪裡；瞇牌時不能從這裡露餡。 */
export const BODY_LEFT = CENTER_X - CORNER_DX - PIP_SIZE.c.width / 2;
