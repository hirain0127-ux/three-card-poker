import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  CARD_ASPECT,
  CARD_DISPLAY_HEIGHT,
  CARD_DISPLAY_WIDTH,
  CARD_RED,
  CARD_TEX_HEIGHT,
  CARD_TEX_WIDTH,
  INDEX_CORNER,
  pipLayout,
} from '../src/ui/cards';
import { SUITS, type Rank } from '../src/rules/cards';
import { COURT_FIGURES } from '../src/ui/cardArt/courts';
import { Pen } from '../src/ui/cardArt/pen';

describe('standard card proportions', () => {
  it('uses the 2.5 by 3.5 poker ratio for texture and table size', () => {
    expect(CARD_ASPECT).toBeCloseTo(2.5 / 3.5, 6);
    expect(CARD_TEX_WIDTH / CARD_TEX_HEIGHT).toBeCloseTo(CARD_ASPECT, 6);
    expect(CARD_DISPLAY_WIDTH / CARD_DISPLAY_HEIGHT).toBeCloseTo(CARD_ASPECT, 6);
    expect(CARD_RED).toMatch(/^#d[0-9a-f]{5}$/);
    expect(INDEX_CORNER.width).toBeLessThan(0.28);
    expect(INDEX_CORNER.height).toBeLessThan(0.3);
  });
});

describe('standard pip layouts', () => {
  it('places the same number of pips as the card rank', () => {
    for (let rank = 2; rank <= 10; rank += 1) {
      expect(pipLayout(rank as Rank)).toHaveLength(rank);
    }
  });

  it('uses the standard two-column groups for 7 through 10', () => {
    const seven = pipLayout(7);
    expect(seven.filter((pip) => pip.x === 0.5)).toMatchObject([{ x: 0.5, y: expect.closeTo(0.3475, 6), invert: false }]);
    expect(seven.filter((pip) => pip.y < 0.5)).toHaveLength(3);
    expect(seven.filter((pip) => pip.y === 0.5)).toHaveLength(2);
    expect(seven.filter((pip) => pip.y > 0.5)).toHaveLength(2);

    const eight = pipLayout(8);
    expect(eight.filter((pip) => pip.x === 0.5).map((pip) => pip.y)).toEqual([expect.closeTo(0.3475, 6), expect.closeTo(0.6525, 6)]);

    const nine = pipLayout(9);
    expect(nine.filter((pip) => pip.y < 0.5)).toHaveLength(4);
    expect(nine.filter((pip) => pip.y === 0.5)).toHaveLength(1);
    expect(nine.filter((pip) => pip.y > 0.5)).toHaveLength(4);

    const ten = pipLayout(10);
    const middle = ten.filter((pip) => pip.x === 0.5);
    expect(middle).toHaveLength(2);
    expect(middle[0]!.y + middle[1]!.y).toBeCloseTo(1, 6);
    expect(ten.filter((pip) => pip.y < 0.5)).toHaveLength(5);
    expect(ten.filter((pip) => pip.y > 0.5)).toHaveLength(5);
  });

  it('keeps the top half upright and the bottom half inverted', () => {
    for (let rank = 2; rank <= 10; rank += 1) {
      for (const pip of pipLayout(rank as Rank)) {
        if (pip.y < 0.5) {
          expect(pip.invert).toBe(false);
        }
        if (pip.y > 0.5) {
          expect(pip.invert).toBe(true);
        }
      }
    }
  });

  it('is point symmetric except the single extra pip on 7', () => {
    for (const rank of [2, 4, 8, 9, 10] as Rank[]) {
      const layout = pipLayout(rank);
      for (const pip of layout) {
        expect(
          layout.some((other) => Math.abs(other.x + pip.x - 1) < 1e-9 && Math.abs(other.y + pip.y - 1) < 1e-9),
        ).toBe(true);
      }
    }
  });
});

/** 只記下每一筆畫了什麼的假畫布，用來比較兩張圖是否不同。 */
function recordStrokes(draw: (pen: Pen) => void): string {
  const calls: string[] = [];
  const target: Record<string, unknown> = {};
  const ctx = new Proxy(target, {
    get: (_, key) => (...args: unknown[]) => {
      calls.push(`${String(key)}(${args.map((arg) => (arg instanceof FakePath ? arg.d : String(arg))).join()})`);
    },
    set: () => true,
  });
  draw(new Pen(ctx as unknown as CanvasRenderingContext2D));
  return calls.join('\n');
}

class FakePath {
  constructor(readonly d: string) {}
}

describe('court cards', () => {
  beforeAll(() => vi.stubGlobal('Path2D', FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it('draws a different figure on each of the 12 court cards', () => {
    const drawings = ([11, 12, 13] as const).flatMap((rank) =>
      SUITS.map((suit) =>
        recordStrokes((pen) => {
          const { base, over, belt } = COURT_FIGURES[rank][suit](pen);
          base();
          over?.();
          belt?.();
        }),
      ),
    );
    expect(drawings.every((drawing) => drawing.split('\n').length > 100)).toBe(true);
    expect(new Set(drawings).size).toBe(12);
  });
});
