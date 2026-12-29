// @ts-expect-error Phaser 沒有替單一模組提供型別；整包載入需要瀏覽器
import TimeStep from 'phaser/src/core/TimeStep.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAME_FPS } from '../src/config/game';
import mainSource from '../src/main.ts?raw';

/** 用遊戲的設定跑 Phaser 真正的時鐘，回傳計時 wait 毫秒實際花了多久。 */
function realTimeFor(wait: number, frameMs: number): number {
  let now = 1000;
  vi.stubGlobal('window', { performance: { now: () => now }, requestAnimationFrame: () => 0 });
  const loop = new TimeStep({}, GAME_FPS);
  let elapsed = 0;
  loop.start((_time: number, delta: number) => {
    elapsed += delta;
  });
  const start = now;
  while (elapsed < wait) {
    now += frameMs;
    loop.step(now);
  }
  return now - start;
}

describe('game clock on slow devices', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('starts the game with this clock', () => {
    expect(mainSource).toContain('fps: GAME_FPS');
  });

  // 開牌每張之間停 520 毫秒。畫面慢時曾經拖到十幾秒，看起來像卡住
  it.each([60, 20, 10, 4, 2])('keeps a 520 ms pause close to 520 ms at %i frames a second', (fps) => {
    const frameMs = 1000 / fps;
    const spent = realTimeFor(520, frameMs);
    expect(spent).toBeGreaterThanOrEqual(520);
    expect(spent).toBeLessThanOrEqual(520 + frameMs + 1);
  });
});
