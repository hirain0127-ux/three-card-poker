/** 把這個遊戲的牌面排版換成邊咪核心看得懂的資料。別的版本牌面不同時，只要重寫這一支。 */
import type { Card } from '../rules/cards';
import {
  COURT_FRAME,
  FACE_HEIGHT,
  FACE_WIDTH,
  PIPS,
  PIP_SIZE,
  indexNumberBox,
  indexSuitBox,
} from '../ui/cardArt/cardLayout';
import { turnedFace, type SideBox, type SideFace, type SideMark } from './core';

/** 牌緣透明的一圈加上圓角。 */
const CORNER_RADIUS = 36;

/** 黑桃 A 是整片的圖樣（HB 字樣到緞帶），不是一個花色，見 cardArt/aceOfSpades.ts。 */
const ACE_OF_SPADES: SideBox = { left: 92, right: 652, top: 90, bottom: 770 };

function marksOf({ rank, suit }: Card): SideMark[] {
  const pips = PIPS[rank];
  if (!pips) {
    return [{ kind: 'picture', box: COURT_FRAME }];
  }
  if (rank === 14 && suit === 's') {
    return [{ kind: 'picture', box: ACE_OF_SPADES }];
  }
  const { width, height } = PIP_SIZE[suit];
  return pips.map(({ x, y, widthScale }) => ({
    kind: x === FACE_WIDTH / 2 ? 'middle' : 'side',
    box: {
      left: x - (width * widthScale) / 2,
      right: x + (width * widthScale) / 2,
      top: y - height / 2,
      bottom: y + height / 2,
    },
  }));
}

/**
 * 邊咪時要不要把牌轉 180 度放（決策者 2027-01-01 18:15）。
 * 邊咪從牌底往牌頂露出；中間的花色偏牌頂的話會太晚出現，轉過來才會先看到那一顆，再猜是 7 還是 8。
 * 照牌面排版判斷，目前只有 7 符合；各點數的檢查見 docs/side-squeeze.md。
 */
export function turnsForSide({ rank }: Card): boolean {
  const middles = (PIPS[rank] ?? []).filter(({ x }) => x === FACE_WIDTH / 2);
  const lean = middles.reduce((sum, { y }) => sum + y - FACE_HEIGHT / 2, 0);
  return lean < -1;
}

/** 邊咪時這張牌擺出來的樣子，該轉的已經轉好。 */
export function sideFace(card: Card): SideFace {
  const face = uprightFace(card);
  return turnsForSide(card) ? turnedFace(face) : face;
}

/** 這張牌正著擺的樣子；咪角用。 */
export function uprightFace(card: Card): SideFace {
  const number = indexNumberBox(card.rank);
  const suit = indexSuitBox(card.suit);
  const near: SideBox = {
    left: Math.min(number.left, suit.left),
    right: Math.max(number.right, suit.right),
    top: number.top,
    bottom: suit.bottom,
  };
  return {
    width: FACE_WIDTH,
    height: FACE_HEIGHT,
    cornerRadius: CORNER_RADIUS,
    marks: marksOf(card),
    corners: [
      near,
      {
        left: FACE_WIDTH - near.right,
        right: FACE_WIDTH - near.left,
        top: FACE_HEIGHT - near.bottom,
        bottom: FACE_HEIGHT - near.top,
      },
    ],
  };
}
