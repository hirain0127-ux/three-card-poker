import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FACE_HEIGHT, FACE_WIDTH, SPADE_A_HB } from '../src/ui/cardArt/cardLayout';
import { drawAceOfSpades } from '../src/ui/cardArt/aceOfSpades';
import { drawSpadeAHbLow } from '../src/ui/cardArt/spadeAHbLow';
import { sideFace } from '../src/sideSqueeze/cardFace';
import { DEFAULT_SIDE_CONFIG, revealSteps } from '../src/sideSqueeze/core';

interface Word { y: number; font: string; align: string; color: string; clipTop: number | null }

/** 只記「HB」畫在哪裡，以及當時的裁切範圍。 */
function wordsOf(draw: (ctx: CanvasRenderingContext2D) => void): Word[] {
  const words: Word[] = [];
  let clipTop: number | null = null;
  let rectTop: number | null = null;
  const saved: Array<number | null> = [];
  const state: Record<string, unknown> = {
    save: () => saved.push(clipTop),
    restore: () => { clipTop = saved.pop() ?? null; },
    rect: (_x: number, y: number) => { rectTop = y; },
    clip: () => { clipTop = rectTop; },
    fillText: (text: string, x: number, y: number) => {
      if (text === 'HB') {
        expect(x).toBe(372);
        words.push({ y, font: String(state.font), align: String(state.textAlign), color: String(state.fillStyle), clipTop });
      }
    },
  };
  draw(new Proxy(state, { get: (target, key) => target[key as string] ?? (() => undefined) }) as unknown as CanvasRenderingContext2D);
  return words;
}

// 決策者 2027-01-01 20:44：HB 移到大黑桃下方
describe('the ace of spades with HB below the spade', () => {
  beforeEach(() => vi.stubGlobal('Path2D', class {}));

  it('draws the same HB, only lower, and nothing of the old one', () => {
    const [before] = wordsOf(drawAceOfSpades);
    const shown = wordsOf(drawSpadeAHbLow).filter(({ y, clipTop }) => clipTop === null || y > clipTop);
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({ font: before!.font, align: before!.align, color: before!.color });
    expect(shown[0]!.y).toBeGreaterThan(FACE_HEIGHT / 2);
  });

  it('keeps HB on the lower half, centred like the spade and clear of the index', () => {
    expect(SPADE_A_HB.top).toBeGreaterThan(819);
    expect(SPADE_A_HB.bottom).toBeLessThan(FACE_HEIGHT - 90);
    expect(SPADE_A_HB.right).toBeLessThan(FACE_WIDTH - 110);
  });

  it('shows HB in the side squeeze only after the reveal', () => {
    expect(SPADE_A_HB.top / FACE_HEIGHT).toBeGreaterThan(DEFAULT_SIDE_CONFIG.openAt);
    expect(revealSteps(sideFace({ rank: 14, suit: 's' }))[0]!.from).toBeCloseTo(0.17, 1);
    expect(revealSteps(sideFace({ rank: 14, suit: 's' }))[0]!.from).toBeGreaterThan(0.16);
  });
});
