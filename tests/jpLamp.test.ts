import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawJpLamp } from '../src/ui/jpLamp';
import { SHARED_JP_LAMP } from '../src/ui/sharedLayout';

/** 記下每一筆漸層與圓的假畫布。 */
function fakeCanvas() {
  const fills: Array<{ style: unknown; arc: number[] | null }> = [];
  let arc: number[] | null = null;
  const ctx = {
    fillStyle: null as unknown,
    scale: () => {},
    beginPath: () => { arc = null; },
    arc: (...at: number[]) => { arc = at; },
    ellipse: () => {},
    fill: () => fills.push({ style: ctx.fillStyle, arc }),
    createRadialGradient: (...at: number[]) => {
      const gradient = { at, stops: [] as Array<[number, string]>, addColorStop: (offset: number, color: string) => { gradient.stops.push([offset, color]); } };
      return gradient;
    },
  };
  return { width: 0, height: 0, getContext: () => ctx, fills };
}
type Gradient = { at: number[]; stops: Array<[number, string]> };

// 決策者 2026-12-30 19:10：亮燈完全照另一款。兩邊寫死同一組數字，只改一邊就會紅
describe('lit jackpot lamp', () => {
  beforeEach(() => vi.stubGlobal('document', { createElement: fakeCanvas }));
  afterEach(() => vi.unstubAllGlobals());
  const draw = () => drawJpLamp(100, 2) as unknown as Record<'lamp' | 'glow', ReturnType<typeof fakeCanvas>>;

  it('uses the values agreed with the other table', () => {
    const { lamp, glow } = draw();
    expect([lamp.width, glow.width]).toEqual([400, 580]);
    expect((lamp.fills[0]!.style as Gradient).stops).toEqual([[0, '#ffb09a'], [0.28, '#ff5240'], [0.72, '#e31420'], [0.94, '#93060f'], [1, '#5d0208']]);
    expect((glow.fills[0]!.style as Gradient).stops).toEqual([[0, 'rgba(255,60,50,0.75)'], [0.62, 'rgba(255,50,45,0.5)'], [1, 'rgba(255,40,40,0)']]);
    expect(SHARED_JP_LAMP).toEqual({ inset: 2, pulse: 1.14, pulseMs: 700, ease: 'Sine.InOut' });
  });

  it('fades the glow out to nothing, with no solid disc or hard ring', () => {
    const { fills } = draw().glow;
    expect(fills).toHaveLength(1);
    const { at, stops } = fills[0]!.style as Gradient;
    // 漸層剛好在圓的邊緣淡到 0
    expect(at).toEqual([145, 145, 0, 145, 145, 145]);
    expect(fills[0]!.arc!.slice(0, 3)).toEqual([145, 145, 145]);
    const alphas = stops.map(([, color]) => Number(color.match(/([\d.]+)\)$/)![1]));
    expect(alphas.at(-1)).toBe(0);
    expect(alphas).toEqual([...alphas].sort((a, b) => b - a));
  });
});
