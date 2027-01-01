import { describe, expect, it } from 'vitest';
import { CORNER_HINT, FAST_OPEN, HAS_CORNER_SQUEEZE, SIDE_ASK, sideHint } from '../src/ui/sideHint';
import { SIDE_CARD, hintY, sidePose } from '../src/ui/sideLayout';

describe('the hint of the side squeeze', () => {
  it('asks the question on a line of its own in every phase', () => {
    for (const phase of ['sides', 'first', 'second'] as const) {
      expect(sideHint(phase).split('\n')).toHaveLength(4);
      expect(sideHint(phase).split('\n')[1]).toBe(SIDE_ASK);
    }
    expect(SIDE_ASK).toBe('吹？還是頂？');
    expect(FAST_OPEN).toBe('快速拉 直接開牌');
  });

  it('says what a double tap does, with and without a corner squeeze', () => {
    expect(HAS_CORNER_SQUEEZE).toBe(true);
    expect(sideHint('sides')).toBe(sideHint('sides', true));
    expect(CORNER_HINT).toBe('點兩下開牌\n快速拉 直接開牌');
    expect(sideHint('sides', false)).toMatch(/\n點兩下開牌\n快速拉 直接開牌$/);
    expect(sideHint('sides', true)).toMatch(/\n點兩下 咪角\n快速拉 直接開牌$/);
  });

  it('stays on the screen and clear of the cards, also on the lowest screen', () => {
    for (const [height, offset] of [170, 250].flatMap((each) => [-40, 0, 139, 160].map((at) => [each, at] as const))) {
      const y = hintY(height, offset);
      expect(y - height / 2).toBeGreaterThanOrEqual(0);
      expect(y + height / 2).toBeLessThan(sidePose().y + offset - SIDE_CARD.short / 2);
    }
  });
});
