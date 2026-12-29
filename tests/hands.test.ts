/// <reference types="vite/client" />
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
const { HAND_SPRITES } = await import('../src/ui/hands');

describe('squeeze hands', () => {
  it('ships exactly the layers that are placed on screen', () => {
    const files = Object.keys(import.meta.glob('../public/hands/*.webp')).map((path) => path.split('/').pop());
    expect(files.sort()).toEqual(Object.keys(HAND_SPRITES).map((name) => `${name}.webp`).sort());
  });

  it('runs the hands past the screen edges so no cut end shows while pulling', () => {
    // 右手切在影片右緣，只會往右走
    for (const name of ['right-back', 'right-front'] as const) {
      expect(HAND_SPRITES[name].x + HAND_SPRITES[name].width).toBeGreaterThan(720);
    }
    // 手腕切在影片下緣，最高的手機畫面（1600，牌組往下移 290）也要蓋到底
    expect(HAND_SPRITES['left-front'].y + HAND_SPRITES['left-front'].height + 290).toBeGreaterThanOrEqual(1600);
  });
});
