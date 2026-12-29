import { describe, expect, it } from 'vitest';
import { layoutSmileArc } from '../src/ui/smileArc';

describe('dealer smile arc', () => {
  it('reads left to right with letter tops up on a downward smile', () => {
    const glyphs = layoutSmileArc('DEALER PLAYS WITH QUEEN HIGH OR BETTER', 360, 372, 300);
    const letters = glyphs.filter((glyph) => glyph.char !== ' ');
    expect(letters[0]?.char).toBe('D');
    expect(letters.at(-1)?.char).toBe('R');
    expect(letters[0]!.x).toBeLessThan(letters.at(-1)!.x);
    expect(letters[0]!.angle).toBeGreaterThan(0);
    expect(letters.at(-1)!.angle).toBeLessThan(0);

    const middle = letters[Math.floor(letters.length / 2)]!;
    expect(middle.y).toBeGreaterThan(letters[0]!.y);
    expect(middle.y).toBeGreaterThan(letters.at(-1)!.y);
    expect(Math.abs(middle.angle)).toBeLessThan(8);
    expect(letters.at(-1)!.x - letters[0]!.x).toBeGreaterThan(280);
    expect(middle.y).toBeLessThan(424);
  });
});
