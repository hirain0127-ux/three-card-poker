import { describe, expect, it } from 'vitest';
import { GAME_WIDTH } from '../src/config/game';
import { RANKS, SUITS } from '../src/rules/cards';
import { sideFace, uprightFace } from '../src/sideSqueeze/cardFace';
import { turnedFace } from '../src/sideSqueeze/core';
import { DEFAULT_CORNER_CONFIG, dragCorner } from '../src/sideSqueeze/corner';
import { CROSS, crossFrame } from '../src/ui/cornerMove';
import { CARD_EDGE, CORNER_STACK_RIGHT, HAND_ART, SIDE_CARD, STACK_RIGHT, cornerPullOf, leftHandAt, middlePatch, pullOf, rightHandAt, sidePose } from '../src/ui/sideLayout';

/** 右手實際輪廓的左緣（圖上的像素），圖框其餘是透明的。 */
const LEFT_EDGE = {
  side: [[386, 0], [194, 60], [74, 120], [1, 180], [115, 240], [115, 360], [399, 420], [493, 540], [466, 675]],
  corner: [[128, 0], [63, 60], [45, 100], [104, 180], [0, 230], [0, 240], [204, 300], [240, 360], [274, 418]],
} as const;

/** 圖的四個角在畫面上的 x。 */
function spanOf(art: (typeof HAND_ART)['side'], x: number, extra = 0): { left: number; right: number } {
  const angle = ((art.rotation + extra) * Math.PI) / 180;
  const xs = [[0, 0], [art.width, 0], [0, art.height], [art.width, art.height]].map(
    ([px, py]) => x + art.scale * ((px! - art.anchor.x) * Math.cos(angle) - (py! - art.anchor.y) * Math.sin(angle)),
  );
  return { left: Math.min(...xs), right: Math.max(...xs) };
}

describe('changing from the side squeeze to the corner squeeze', () => {
  // 決策者 2027-01-01 21:06：改回最初的 660 毫秒
  it('takes 0.66 s, as on the storyboard, and pushes the card out over the last 120 ms', () => {
    expect(CROSS.nudge).toBe(660);
    expect([CROSS.gather, CROSS.out - CROSS.gather, CROSS.back - CROSS.out, CROSS.nudge - CROSS.back]).toEqual(
      [220, 140, 180, 120],
    );
    // 底牌往外推只發生在最後這一段，推完剛好是白邊
    expect(crossFrame(CROSS.nudge - 120, 0.5).pull).toBe(0);
    expect(crossFrame(CROSS.nudge - 60, 0.5).pull).toBeCloseTo(0.01, 6);
    expect(crossFrame(CROSS.nudge, 0.5).pull).toBeCloseTo(0.02, 6);
  });

  it('moves the cards once, 116 px to the right on a 390 wide phone', () => {
    expect(crossFrame(0, 0.5)).toMatchObject({ stack: STACK_RIGHT, pull: 0.5, grip: 'side' });
    expect(((CORNER_STACK_RIGHT - STACK_RIGHT) * 390) / GAME_WIDTH).toBeCloseTo(116, 0);
    for (let ms = CROSS.gather; ms <= CROSS.nudge; ms += 5) expect(crossFrame(ms, 0.5).stack).toBe(CORNER_STACK_RIGHT);
  });

  it('swaps the right hand only while both grips are off the screen', () => {
    const before = crossFrame(CROSS.out - 0.001, 0.5);
    const after = crossFrame(CROSS.out, 0.5);
    expect([before.grip, after.grip]).toEqual(['side', 'corner']);
    for (const { grip, stack, pull, right } of [before, after]) {
      const { anchor, scale, rotation } = HAND_ART[grip];
      const angle = ((rotation + right.rotation) * Math.PI) / 180;
      for (const [px, py] of LEFT_EDGE[grip]) {
        const x = (px - anchor.x) * Math.cos(angle) - (py - anchor.y) * Math.sin(angle);
        expect(rightHandAt(stack, pull).x + right.x + scale * x).toBeGreaterThan(GAME_WIDTH);
      }
    }
  });

  // 決策者 2027-01-01 22:36：再不敏感一點，手指多走 1/0.7 倍（原本 7 倍、最少 3.5 倍）
  describe('how far the finger goes to show the corner', () => {
    const { nudge, stopAt } = DEFAULT_CORNER_CONFIG;
    const fingerFrom = (startX: number) => (stopAt - nudge) / cornerPullOf(1, startX);
    const phone = (x: number) => (x * 390) / GAME_WIDTH;

    it('takes 10 times as much as the side squeeze, 298 px on a 390 wide phone', () => {
      for (const startX of [0, 60, 140]) {
        expect(fingerFrom(startX)).toBeCloseTo(((stopAt - nudge) / pullOf(1)) * 10, 6);
        expect(phone(fingerFrom(startX))).toBeCloseTo(298, 0);
      }
    });

    it('takes all the room there is when that does not fit, and never less than 149 px', () => {
      for (const startX of [200, 300, 400]) expect(startX + fingerFrom(startX)).toBeCloseTo(GAME_WIDTH - 24, 6);
      for (let x = 0; x <= GAME_WIDTH; x += 10) expect(phone(fingerFrom(x))).toBeGreaterThan(148.9);
    });

    it('needs a second pull when the first one starts on the thumb', () => {
      const thumb = rightHandAt(CORNER_STACK_RIGHT, nudge).x;
      expect(phone(fingerFrom(thumb))).toBeCloseTo(149, 0);
      expect(fingerFrom(thumb)).toBeGreaterThan(GAME_WIDTH - thumb);
      expect(fingerFrom(thumb)).toBeLessThan((GAME_WIDTH - thumb) * 2);
    });
  });

  it('ends with a white edge only: less than where the first number starts', () => {
    const { pull } = crossFrame(CROSS.nudge, 0.5);
    for (const rank of RANKS) {
      const face = uprightFace({ rank, suit: 's' });
      expect(pull).toBeLessThan((face.height - face.corners[1].bottom) / face.height);
    }
  });

  it('moves the left hand with the cards and nothing else', () => {
    expect(leftHandAt(CORNER_STACK_RIGHT).x - leftHandAt(STACK_RIGHT).x).toBe(CORNER_STACK_RIGHT - STACK_RIGHT);
    expect(leftHandAt(CORNER_STACK_RIGHT).y).toBe(leftHandAt(STACK_RIGHT).y);
    // 手臂的切口一直在畫面左邊外面
    expect(spanOf(HAND_ART.left, leftHandAt(CORNER_STACK_RIGHT).x).left).toBeLessThan(0);
  });
});

describe('what the corner squeeze shows', () => {
  const { stopAt, nudge } = DEFAULT_CORNER_CONFIG;

  it('stops between a white edge and the whole corner', () => {
    expect(stopAt).toBe(0.24);
    expect((stopAt * SIDE_CARD.length * 390) / GAME_WIDTH).toBeCloseTo(78, 0);
    expect(dragCorner(nudge, 5)).toBe(stopAt);
    expect(dragCorner(0.1, -5)).toBe(nudge);
    expect(dragCorner(0.1, 0.05)).toBeCloseTo(0.15, 6);
  });

  // 讓太寬的話，2、3、10 的中間花色會沿著上牌的邊線漏出一條
  it('leaves room beside the stack for its edge line only', () => {
    expect(CARD_EDGE).toBeLessThanOrEqual(1);
  });

  it.each(RANKS.flatMap((rank) => SUITS.map((suit) => [rank, suit] as const)))('shows the corner of %i%s and no middle pip', (rank, suit) => {
    const face = uprightFace({ rank, suit });
    const from = (top: number) => (face.height - top) / face.height;
    expect(from(face.corners[1].top)).toBeLessThanOrEqual(stopAt);
    const unit = SIDE_CARD.length / face.height;
    for (const pull of [nudge, 0.12, 0.2, 0.22, stopAt]) {
      const cardLeft = CORNER_STACK_RIGHT - SIDE_CARD.length + pull * SIDE_CARD.length;
      const patch = middlePatch(face, pull);
      for (const { box } of face.marks.filter(({ kind }) => kind === 'middle')) {
        const right = cardLeft + box.bottom * unit;
        if (right <= CORNER_STACK_RIGHT + CARD_EDGE) continue;
        expect(patch!.x).toBeLessThanOrEqual(Math.max(CORNER_STACK_RIGHT + CARD_EDGE, cardLeft + box.top * unit));
        expect(patch!.x + patch!.width).toBeGreaterThanOrEqual(right);
        expect(patch!.y).toBeLessThanOrEqual(sidePose().y - (box.right - face.width / 2) * unit);
        expect(patch!.y + patch!.height).toBeGreaterThanOrEqual(sidePose().y - (box.left - face.width / 2) * unit);
      }
      if (patch) {
        // 遮片不會碰到角標
        const corner = sidePose().y - (face.corners[1].left - face.width / 2) * unit;
        expect(patch.y).toBeGreaterThan(corner);
      }
    }
  });

  it('has the card upright again, not turned round as in the side squeeze', () => {
    expect(turnedFace(uprightFace({ rank: 8, suit: 's' }))).toEqual(sideFace({ rank: 8, suit: 's' }));
  });
});
