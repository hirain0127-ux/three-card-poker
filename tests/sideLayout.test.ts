import { describe, expect, it } from 'vitest';
import { GAME_WIDTH } from '../src/config/game';
import { RANKS, SUITS, type Rank } from '../src/rules/cards';
import { sideFace, uprightFace } from '../src/sideSqueeze/cardFace';
import { DEFAULT_SIDE_CONFIG, revealSteps, turnedFace } from '../src/sideSqueeze/core';
import { REVEAL_SHIFT, SIDE_CARD, SIDE_COVERS, SIDE_ZOOM, pullOf, cornerPatch, sidePose } from '../src/ui/sideLayout';

const edge = sidePose().x + SIDE_CARD.length / 2;

describe('where the cards sit for the side squeeze', () => {
  it('keeps the pulled card on screen until it is revealed', () => {
    expect(edge + DEFAULT_SIDE_CONFIG.openAt * SIDE_CARD.length).toBeLessThanOrEqual(GAME_WIDTH);
  });

  it('leaves enough of the stack on screen for the left hand to press', () => {
    expect(edge).toBeGreaterThan(GAME_WIDTH * 0.35);
  });

  it('draws the cards 1.2 times as big as before', () => {
    expect(SIDE_ZOOM).toBe(1.2);
    expect(SIDE_CARD.length).toBeCloseTo(500 * 1.2, 6);
    expect(SIDE_CARD.short / SIDE_CARD.length).toBeCloseTo(2.5 / 3.5, 6);
  });

  it('gets as far with half the finger travel it took before', () => {
    // 放大前牌長 500、手指和牌 1:1
    for (const progress of [0.1, 0.2, 0.55, 0.74]) expect(pullOf((progress * 500) / 2)).toBeCloseTo(progress, 6);
  });

  it('fits the opened card on the smallest phone, clear of the hint and the button', () => {
    const middle = edge + SIDE_CARD.length / 2 + REVEAL_SHIFT;
    expect(middle).toBeCloseTo(GAME_WIDTH / 2, 6);
    expect(SIDE_CARD.length).toBeLessThan(GAME_WIDTH);
    // 測試環境的畫布是最矮的 720x1280，跟 375x667 一樣
    expect(sidePose().y - SIDE_CARD.short / 2).toBeGreaterThan(300);
    expect(sidePose().y + SIDE_CARD.short / 2).toBeLessThan(1000);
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
  const CARD_MIDDLE = uprightFace({ rank: 7, suit: 's' }).height / 2;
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

  // 決策者 2027-01-01 20:09：所有牌都轉，最終方向跟 7 一致
  it('turns every card round, whatever the rank and suit', () => {
    for (const rank of RANKS) {
      for (const suit of SUITS) {
        const card = { rank, suit };
        expect(sideFace(card)).toEqual(turnedFace(uprightFace(card)));
      }
    }
  });

  // 決策者 2027-01-01 20:10：7 已經是對的，不能再轉一次
  it('leaves the 7 as it was, with its single middle pip coming out at about 26%', () => {
    for (const suit of SUITS) {
      const card = { rank: 7, suit } as const;
      const [pip] = sideFace(card).marks.filter(({ kind }) => kind === 'middle');
      const [dealt] = uprightFace(card).marks.filter(({ kind }) => kind === 'middle');
      expect((dealt!.box.top + dealt!.box.bottom) / 2).toBeLessThan(CARD_MIDDLE);
      expect((pip!.box.top + pip!.box.bottom) / 2).toBeGreaterThan(CARD_MIDDLE);
    }
    expect(middles(7)[0]).toBeCloseTo(0.256, 3);
  });

  it('does not change when the pips of the other cards come out', () => {
    const steps = (face: ReturnType<typeof sideFace>) =>
      revealSteps(face).map(({ kind, count, from }) => [kind, count, Number(from.toFixed(6))]);
    for (const rank of RANKS.filter((each) => each !== 7)) {
      for (const suit of SUITS) {
        // 黑桃 A 是整片圖樣、偏上，轉了會提早
        if (rank === 14 && suit === 's') continue;
        expect(steps(sideFace({ rank, suit }))).toEqual(steps(uprightFace({ rank, suit })));
      }
    }
  });
});
