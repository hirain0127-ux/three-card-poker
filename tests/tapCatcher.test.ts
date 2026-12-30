import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Geom: { Rectangle: class { constructor(readonly x: number, readonly y: number, readonly w: number, readonly h: number) {} } } } }));
const { HUD_BAR, TapCatcher } = await import('../src/ui/tapCatcher');

function stage() {
  const zone = { on: false, w: 0, h: 0, x: 0, y: 0, hits: (_area: unknown, _x: number, _y: number): boolean => false, press: (..._args: unknown[]) => {} };
  const catcher = {
    setDepth: () => catcher,
    setInteractive: (_area?: unknown, hits?: typeof zone.hits) => { zone.on = true; if (hits) zone.hits = hits; return catcher; },
    disableInteractive: () => { zone.on = false; return catcher; },
    on: (_name: string, press: typeof zone.press) => { zone.press = press; return catcher; },
  };
  const scene = { add: { zone: (x: number, y: number, w: number, h: number) => Object.assign(zone, { x, y, w, h }) && catcher } };
  const event = { stopPropagation: vi.fn() };
  const onTap = vi.fn();
  const taps = new TapCatcher(scene as never, 1558, (x, y) => x < 300 && y > 1460, onTap);
  return { taps, onTap, zone, event, tap: () => zone.press({}, 0, 0, event) };
}

describe('tap to skip', () => {
  it('covers the whole stage only while active, and the tap goes no further', () => {
    const { taps, zone, event, onTap, tap } = stage();
    expect(zone.on).toBe(false);
    taps.setActive(true);
    expect([zone.on, zone.x, zone.w, zone.y - zone.h / 2 <= 0, zone.y + zone.h / 2 >= 1558]).toEqual([true, 360, 720, true, true]);
    tap();
    expect(event.stopPropagation).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledTimes(1);
    taps.setActive(false);
    expect(zone.on).toBe(false);
  });

  it('leaves the next round and rebet buttons free', () => {
    const { zone } = stage();
    const top = zone.y - zone.h / 2;
    expect(zone.hits(null, 360, 900 - top)).toBe(true);
    expect(zone.hits(null, 162, 1498 - top)).toBe(false);
  });

  // 2026-12-30 19:29：看賠率、規則時，桌上的籌碼要留著等收回
  it.each([['咪牌', 378], ['賠率', 484], ['規則', 570], ['重置', 656]])('leaves %s at the top free', (_name, x) => {
    const { zone } = stage();
    const top = zone.y - zone.h / 2;
    const { y, h } = HUD_BAR;
    expect([y - h / 2, y, y + h / 2].map((at) => zone.hits(null, x, at - top))).toEqual([false, false, false]);
    // 再往下就是牌桌
    expect(zone.hits(null, x, y + h / 2 + 1 - top)).toBe(true);
  });
});
