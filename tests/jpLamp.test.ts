import { describe, expect, it, vi } from 'vitest';
import { gameHeightFor } from '../src/config/game';
import { SHARED_JP_LAMP } from '../src/ui/sharedLayout';
import { tableLayout } from '../src/ui/tableLayout';

vi.mock('phaser', () => ({ default: {} }));
const { jpLampRadii } = await import('../src/ui/tableArt');

// 決策者 2026-12-30 19:03：燈亮起來的紅光不能溢出 JP 圓區
describe('lit jackpot lamp', () => {
  it.each([
    ['portrait', 390, 844],
    ['short portrait', 390, 664],
    ['landscape', 844, 390],
  ])('keeps its light inside the jackpot circle in %s, even at the widest pulse', (_name, width, height) => {
    const { radius } = tableLayout(gameHeightFor(width, height));
    const { disc, lamp, glow, reach } = jpLampRadii(radius);
    expect(reach).toBeCloseTo(glow * SHARED_JP_LAMP.pulse, 6);
    expect(reach).toBeLessThanOrEqual(disc);
    expect(disc).toBeLessThanOrEqual(radius);
    // 燈比圓盤小，留一圈給光暈
    expect(lamp).toBeLessThan(glow);
    expect(lamp).toBeGreaterThan(radius * 0.6);
  });

  it('fades to nothing at the edge instead of ending in a hard ring', () => {
    const { glowStops } = SHARED_JP_LAMP;
    expect(glowStops.at(-1)).toEqual([1, 'rgba(255,40,40,0)']);
  });
});
