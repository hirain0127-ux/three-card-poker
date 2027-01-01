import { describe, expect, it } from 'vitest';
import { GAME_WIDTH } from '../src/config/game';
import { RANKS, SUITS } from '../src/rules/cards';
import { sideFace } from '../src/sideSqueeze/cardFace';
import { DEFAULT_SIDE_CONFIG, revealSteps } from '../src/sideSqueeze/core';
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
