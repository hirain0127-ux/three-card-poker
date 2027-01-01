import { describe, expect, it } from 'vitest';
import { CORNER_HINT, FAST_OPEN, HAS_CORNER_SQUEEZE, LAST_HINT, SIDE_ASK, SLIDE_HINTS, sideHint } from '../src/ui/sideHint';

describe('the hint of the side squeeze', () => {
  // 決策者 2027-01-01 22:33：拉到哪裡都是這三行
  it('asks the question, and says the same all the way', () => {
    expect(sideHint()).toBe('吹？還是頂？\n點兩下 咪角\n快速拉 直接開牌');
    expect(SIDE_ASK).toBe('吹？還是頂？');
    expect(FAST_OPEN).toBe('快速拉 直接開牌');
  });

  // 決策者 2027-01-01 21:56：方向一律用箭頭
  it('never spells the direction out in any squeeze, and leaves no empty line behind', () => {
    for (const text of [...SLIDE_HINTS, LAST_HINT, CORNER_HINT, sideHint()]) {
      expect(text).not.toMatch(/往[上下左右]|[→↓]/);
      expect(text.split('\n').every((line) => line.length > 0)).toBe(true);
    }
  });

  it('says what a double tap does, with and without a corner squeeze', () => {
    expect(HAS_CORNER_SQUEEZE).toBe(true);
    expect(sideHint()).toBe(sideHint(true));
    expect(CORNER_HINT).toBe('點兩下開牌\n快速拉 直接開牌');
    expect(sideHint(false)).toMatch(/\n點兩下開牌\n快速拉 直接開牌$/);
    expect(sideHint(true)).toMatch(/\n點兩下 咪角\n快速拉 直接開牌$/);
  });
});
