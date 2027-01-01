import { describe, expect, it } from 'vitest';
import { HAS_CORNER_SQUEEZE, SIDE_ASK, sideHint } from '../src/ui/sideHint';
import { SIDE_CARD, sideHintY, sidePose } from '../src/ui/sideLayout';

describe('the hint of the side squeeze', () => {
  it('asks the question on a line of its own in every phase', () => {
    for (const phase of ['sides', 'first', 'second'] as const) {
      expect(sideHint(phase).split('\n')).toHaveLength(3);
      expect(sideHint(phase).split('\n')[1]).toBe(SIDE_ASK);
    }
    expect(SIDE_ASK).toBe('吹？還是頂？');
  });

  it('says what a double tap does now, and what it will do once there is a corner squeeze', () => {
    expect(HAS_CORNER_SQUEEZE).toBe(false);
    expect(sideHint('sides')).toMatch(/\n點兩下開牌$/);
    expect(sideHint('sides', true)).toMatch(/\n點兩下 咪角$/);
  });

  it('stays on the screen and clear of the cards, also on the lowest screen', () => {
    const height = 230;
    for (const offset of [-40, 0, 139, 160]) {
      const y = sideHintY(height, offset);
      expect(y - height / 2).toBeGreaterThanOrEqual(0);
      expect(y + height / 2).toBeLessThan(sidePose().y + offset - SIDE_CARD.short / 2);
    }
  });
});
