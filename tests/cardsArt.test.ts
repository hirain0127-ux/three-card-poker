import { describe, expect, it } from 'vitest';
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
import type { Rank } from '../src/rules/cards';

describe('standard card proportions', () => {
  it('uses the 2.5 by 3.5 poker ratio for texture and table size', () => {
    expect(CARD_ASPECT).toBeCloseTo(2.5 / 3.5, 6);
    expect(CARD_TEX_WIDTH / CARD_TEX_HEIGHT).toBeCloseTo(CARD_ASPECT, 6);
    expect(CARD_DISPLAY_WIDTH / CARD_DISPLAY_HEIGHT).toBeCloseTo(CARD_ASPECT, 6);
    expect(CARD_RED).toBe('#d0122d');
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
});
