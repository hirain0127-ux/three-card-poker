import { describe, expect, it } from 'vitest';
import { GAME_WIDTH } from '../src/config/game';
import { RANKS, SUITS, type Rank } from '../src/rules/cards';
import { sideFace, turnsForSide } from '../src/sideSqueeze/cardFace';
import { DEFAULT_SIDE_CONFIG, revealSteps, turnedFace } from '../src/sideSqueeze/core';
import { SIDE_CARD, SIDE_COVERS, cornerPatch, sidePose } from '../src/ui/sideLayout';

const edge = sidePose().x + SIDE_CARD.length / 2;

describe('where the cards sit for the side squeeze', () => {
  it('keeps the pulled card on screen until it is revealed', () => {
    expect(edge + DEFAULT_SIDE_CONFIG.openAt * SIDE_CARD.length).toBeLessThanOrEqual(GAME_WIDTH);
  });

  it('leaves enough of the stack on screen for the left hand to press', () => {
    expect(edge).toBeGreaterThan(GAME_WIDTH * 0.4);
  });

  it('can cover the third card with both cards or with the second one alone', () => {
    expect(SIDE_COVERS.both.first).toEqual({ x: 0, y: 0 });
    // 第一張放到旁邊，跟橫放的疊牌不重疊（本地 x 是畫面上下）
    expect(Math.abs(SIDE_COVERS.second.first.x)).toBeGreaterThan(SIDE_CARD.short / SIDE_CARD.scale);
  });
});

describe('the paper patch over the corner that comes out first', () => {
  const face = sideFace({ rank: 8, suit: 's' });

  it('is not drawn while the stack still covers the corner', () => {
    expect(cornerPatch(face, 0)).toBeNull();
  });

  it.each([...RANKS].flatMap((rank) => SUITS.map((suit) => [rank, suit] as const)))(
    'hides the whole corner of %i%s without touching the stack, up to the reveal',
    (rank, suit) => {
      const card = sideFace({ rank, suit });
      const [, corner] = card.corners;
      const unit = SIDE_CARD.length / card.height;
      for (let pull = 0.01; pull < DEFAULT_SIDE_CONFIG.openAt; pull += 0.01) {
        const cornerRight = edge - SIDE_CARD.length + (corner.bottom * unit) + pull * SIDE_CARD.length;
        const cornerLeft = cornerRight - (corner.bottom - corner.top) * unit;
        if (cornerRight <= edge) continue;
        const patch = cornerPatch(card, pull)!;
        expect(patch.x).toBeGreaterThanOrEqual(edge);
        expect(patch.x).toBeLessThanOrEqual(Math.max(edge, cornerLeft));
        expect(patch.x + patch.width).toBeGreaterThanOrEqual(cornerRight);
        // 牌逆時針轉 90 度：牌的右邊朝上
        expect(patch.y).toBeLessThanOrEqual(sidePose().y - (corner.right - card.width / 2) * unit);
        expect(patch.y + patch.height).toBeGreaterThanOrEqual(sidePose().y - (corner.left - card.width / 2) * unit);
      }
    },
  );

  it('shows nothing of the far corner before the reveal', () => {
    for (const rank of RANKS) {
      const card = sideFace({ rank, suit: 's' });
      const farCornerFrom = (card.height - card.corners[0].bottom) / card.height;
      expect(farCornerFrom).toBeGreaterThan(DEFAULT_SIDE_CONFIG.openAt);
      expect(revealSteps(card).at(-1)!.kind).toBe('corner');
    }
  });
});

describe('which way round the third card lies', () => {
  const middles = (rank: Rank) =>
    revealSteps(sideFace({ rank, suit: 's' })).filter(({ kind }) => kind === 'middle').map(({ from }) => from);

  it('shows the single middle pip of the 7 first, where the 8 shows its first one', () => {
    expect(middles(7)).toHaveLength(1);
    expect(middles(8)).toHaveLength(2);
    expect(middles(7)[0]).toBeCloseTo(middles(8)[0]!, 6);
    // 第一卡點之後、第二卡點之前就看到；要過了第二卡點才知道有沒有第二顆
    const [first, second] = DEFAULT_SIDE_CONFIG.stops;
    expect(middles(7)[0]).toBeGreaterThan(first!.at);
    expect(middles(7)[0]).toBeLessThan(second!.at);
    expect(middles(8)[1]).toBeGreaterThan(second!.at);
  });

  it('turns the 7 and nothing else', () => {
    for (const suit of SUITS) {
      expect(RANKS.filter((rank) => turnsForSide({ rank, suit }))).toEqual([7]);
    }
  });

  it('needs no turn for the others: turned round, their middle pips come out at the same places', () => {
    for (const rank of RANKS.filter((each) => each !== 7 && each <= 10)) {
      const face = sideFace({ rank, suit: 's' });
      const middle = (from: typeof face) =>
        revealSteps(from).filter(({ kind }) => kind === 'middle').map(({ from: at }) => Number(at.toFixed(6)));
      expect(middle(turnedFace(face))).toEqual(middle(face));
    }
  });
});
