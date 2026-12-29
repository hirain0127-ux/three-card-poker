/** 數字牌花色排列。上下兩排距牌邊約 19.5%，依實拍牌量得。 */
import type { Rank, Suit } from '../../rules/cards';

export interface Pip {
  x: number;
  y: number;
  invert: boolean;
}

/** 角標佔牌面的範圍；寬度決定咪牌時要拉開多少才看得到數字。 */
export const INDEX_CORNER = {
  width: 0.145,
  height: 0.23,
};

/** 角標在 750×1050 牌面上的位置：數字中心與上緣、花色中心與大小。 */
export const INDEX_X = 57;
export const INDEX_TOP = 42;
export const INDEX_SUIT_Y = 200;

/** 梅花與紅心看起來較大，畫小一點。 */
export function indexSuitSize(suit: Suit): number {
  return suit === 'c' || suit === 'h' ? 66 : 72;
}

const LEFT = 0.305;
const CENTER = 0.5;
const RIGHT = 0.695;
const TOP = 0.195;

function pip(x: number, y: number): Pip {
  return { x, y, invert: y > 0.5 };
}

function mirrored(points: ReadonlyArray<readonly [number, number]>): Pip[] {
  return points.flatMap(([x, y]) => (y === 0.5 ? [pip(x, y)] : [pip(x, y), pip(x, 1 - y)]));
}

/** 四排花色時第二排的位置。 */
const SECOND = TOP + (1 - TOP * 2) / 3;
/** 第一、二排之間的中央花色。 */
const BETWEEN_THREE = (TOP + 0.5) / 2;
const BETWEEN_FOUR = (TOP + SECOND) / 2;

const PIP_LAYOUTS: Partial<Record<Rank, Pip[]>> = {
  2: mirrored([[CENTER, TOP]]),
  3: mirrored([[CENTER, TOP], [CENTER, 0.5]]),
  4: mirrored([[LEFT, TOP], [RIGHT, TOP]]),
  5: mirrored([[LEFT, TOP], [RIGHT, TOP], [CENTER, 0.5]]),
  6: mirrored([[LEFT, TOP], [RIGHT, TOP], [LEFT, 0.5], [RIGHT, 0.5]]),
  7: [
    ...mirrored([[LEFT, TOP], [RIGHT, TOP], [LEFT, 0.5], [RIGHT, 0.5]]),
    pip(CENTER, BETWEEN_THREE),
  ],
  8: mirrored([[LEFT, TOP], [RIGHT, TOP], [LEFT, 0.5], [RIGHT, 0.5], [CENTER, BETWEEN_THREE]]),
  9: mirrored([[LEFT, TOP], [RIGHT, TOP], [LEFT, SECOND], [RIGHT, SECOND], [CENTER, 0.5]]),
  10: mirrored([[LEFT, TOP], [RIGHT, TOP], [LEFT, SECOND], [RIGHT, SECOND], [CENTER, BETWEEN_FOUR]]),
};

export function pipLayout(rank: Rank): Pip[] {
  return PIP_LAYOUTS[rank] ?? [];
}
