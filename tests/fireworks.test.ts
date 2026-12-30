import { afterEach, describe, expect, it, vi } from 'vitest';
import { SHARED_FIREWORKS } from '../src/ui/sharedLayout';

vi.mock('phaser', () => ({ default: { Geom: { Rectangle: class { constructor(readonly x: number, readonly y: number, readonly w: number, readonly h: number) {} } } } }));
const { Fireworks, prefersReducedMotion } = await import('../src/ui/fireworks');
const { TapCatcher } = await import('../src/ui/tapCatcher');

function stage() {
  const timers: Array<{ ms: number; run: () => void; removed: boolean; remove: () => void }> = [];
  const emitters: Array<{ bursts: Array<[number, number, number]>; destroyed: boolean; config: { maxAliveParticles: number } }> = [];
  const zone = { on: false, w: 0, h: 0, x: 0, y: 0, hits: (_area: unknown, _x: number, _y: number): boolean => false, press: (..._args: unknown[]) => {} };
  const catcher = {
    setDepth: () => catcher,
    setInteractive: (_area?: unknown, hits?: typeof zone.hits) => { zone.on = true; if (hits) zone.hits = hits; return catcher; },
    disableInteractive: () => { zone.on = false; return catcher; },
    on: (_name: string, press: typeof zone.press) => { zone.press = press; return catcher; },
  };
  const layer: unknown[] = [];
  const scene = {
    add: {
      container: () => ({ add: (item: unknown) => layer.push(item) }),
      zone: (x: number, y: number, w: number, h: number) => Object.assign(zone, { x, y, w, h }) && catcher,
      particles: (_x: number, _y: number, _key: string, config: { maxAliveParticles: number }) => {
        const emitter = {
          config, bursts: [] as Array<[number, number, number]>, destroyed: false,
          explode: (count: number, x: number, y: number) => { emitter.bursts.push([count, x, y]); },
          destroy: () => { emitter.destroyed = true; },
        };
        emitters.push(emitter);
        return emitter;
      },
    },
    textures: { exists: () => true },
    time: {
      delayedCall: (ms: number, run: () => void) => {
        const timer = { ms, run, removed: false, remove: () => { timer.removed = true; } };
        timers.push(timer);
        return timer;
      },
    },
  };
  const event = { stopPropagation: vi.fn() };
  const view = new Fireworks(scene as never, 1558);
  const onTap = vi.fn();
  const taps = new TapCatcher(scene as never, 1558, (x, y) => x < 300 && y > 1460, onTap);
  /** 沒被取消的計時器依序跑完。 */
  const run = () => [...timers].sort((a, b) => a.ms - b.ms).forEach((timer) => { if (!timer.removed) timer.run(); });
  return { view, taps, onTap, timers, emitters, zone, event, run, tap: () => zone.press({}, 0, 0, event) };
}

describe('jackpot fireworks', () => {
  afterEach(() => vi.unstubAllGlobals());

  // 兩個遊戲的測試都寫死同一組數字，只改一邊就會紅
  it('uses the values agreed with the other table', () => {
    expect(SHARED_FIREWORKS).toEqual({
      ms: 1800, perBurst: 24,
      bursts: [
        { at: 180, x: 0.84, y: 0.76 }, { at: 360, x: 0.16, y: 0.72 }, { at: 540, x: 0.66, y: 0.87 },
        { at: 720, x: 0.5, y: 0.05 }, { at: 1000, x: 0.86, y: 0.62 },
      ],
      colors: [0xffe082, 0xff8a65, 0x8fdcff, 0xf48fb1, 0xfff8e1],
      spark: { size: 28, lifeMs: 800, speedMin: 90, speedMax: 320, gravity: 170, alpha: 0.95, endScale: 0.3 },
    });
    expect(SHARED_FIREWORKS.ms).toBeLessThanOrEqual(2000);
    // 最後一朵也要燒完才結束
    expect(SHARED_FIREWORKS.bursts.at(-1)!.at + SHARED_FIREWORKS.spark.lifeMs).toBeLessThanOrEqual(SHARED_FIREWORKS.ms);
  });

  it('starts at the jackpot, stays under 150 sparks, and cleans up when done', () => {
    const { view, emitters, timers, run } = stage();
    const done = vi.fn();
    view.play({ x: 360, y: 920 }, done);
    expect(emitters[0]!.bursts).toEqual([[24, 360, 920]]);
    expect(Math.max(...timers.map(({ ms }) => ms))).toBe(SHARED_FIREWORKS.ms);
    run();
    const { bursts, destroyed, config } = emitters[0]!;
    expect(bursts.reduce((sum, [count]) => sum + count, 0)).toBeLessThanOrEqual(150);
    expect(config.maxAliveParticles).toBeLessThanOrEqual(150);
    expect([destroyed, done.mock.calls.length]).toEqual([true, 1]);
  });

  it('is gone at once when the table clears, without carrying on', () => {
    const { view, emitters, timers } = stage();
    const done = vi.fn();
    view.play({ x: 360, y: 920 }, done);
    view.stop();
    expect([emitters[0]!.destroyed, done.mock.calls.length]).toEqual([true, 0]);
    expect(timers.every(({ removed }) => removed)).toBe(true);
  });

  it('respects a request for reduced motion', () => {
    expect(prefersReducedMotion()).toBe(false);
    vi.stubGlobal('window', { matchMedia: (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }) });
    expect(prefersReducedMotion()).toBe(true);
  });
});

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
});
