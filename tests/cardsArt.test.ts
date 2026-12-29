import { describe, expect, it } from 'vitest';
import { pipLayout } from '../src/ui/cards';
import type { Rank } from '../src/rules/cards';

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
