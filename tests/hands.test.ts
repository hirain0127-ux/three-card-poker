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
    // 右手跟著第一張往右走，左邊的圖層則不動或往右走
    expect(HAND_SPRITES['right-thumb'].x + HAND_SPRITES['right-thumb'].width).toBeGreaterThan(720);
    for (const name of ['left-back', 'left-front', 'left-thumb'] as const) {
      expect(HAND_SPRITES[name].x).toBeLessThanOrEqual(-200);
    }
  });
});
