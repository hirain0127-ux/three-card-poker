import { describe, expect, it } from 'vitest';
import { CORNER_HINT, FAST_OPEN, HAS_CORNER_SQUEEZE, LAST_HINT, SIDE_ASK, SIDE_HINTS, SLIDE_HINTS, sideHint } from '../src/ui/sideHint';

describe('the hint of the side squeeze', () => {
  it('asks the question on a line of its own in every phase', () => {
    for (const phase of ['sides', 'first', 'second'] as const) {
      expect(sideHint(phase).split('\n')).toContain(SIDE_ASK);
    }
    expect(SIDE_ASK).toBe('吹？還是頂？');
    expect(FAST_OPEN).toBe('快速拉 直接開牌');
  });

  it('keeps what to look at later, and has nothing to say before that', () => {
    expect(sideHint('sides')).toBe('吹？還是頂？\n點兩下 咪角\n快速拉 直接開牌');
    expect(sideHint('first').split('\n')[0]).toBe('再拉，看中間有沒有');
    expect(sideHint('second').split('\n')[0]).toBe('再拉，中間還有沒有');
  });

  // 決策者 2027-01-01 21:56：方向一律用箭頭
  it('never spells the direction out in any squeeze, and leaves no empty line behind', () => {
    for (const text of [...SLIDE_HINTS, LAST_HINT, CORNER_HINT, ...SIDE_HINTS.map((each) => each.text)]) {
      expect(text).not.toMatch(/往[上下左右]|[→↓]/);
      expect(text.split('\n').every((line) => line.length > 0)).toBe(true);
    }
  });

  it('still says what to look at first when pulling down', () => {
    expect(LAST_HINT).toBe('先看邊上花色\n點兩下換咪牌方式\n快速拉 直接開牌');
  });

  it('says what a double tap does, with and without a corner squeeze', () => {
    expect(HAS_CORNER_SQUEEZE).toBe(true);
    expect(sideHint('sides')).toBe(sideHint('sides', true));
    expect(CORNER_HINT).toBe('點兩下開牌\n快速拉 直接開牌');
    expect(sideHint('sides', false)).toMatch(/\n點兩下開牌\n快速拉 直接開牌$/);
    expect(sideHint('sides', true)).toMatch(/\n點兩下 咪角\n快速拉 直接開牌$/);
  });
});
