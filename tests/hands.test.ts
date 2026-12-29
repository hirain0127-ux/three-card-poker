/// <reference types="vite/client" />
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
const { HAND_SPRITES } = await import('../src/ui/hands');
const { canvasHeightFor, gameHeightFor } = await import('../src/config/game');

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

  it('reaches the bottom of the screen when the phone is turned upright after loading sideways', () => {
    const arm = HAND_SPRITES['left-front'];
    for (const loaded of [gameHeightFor(844, 390), 1200, 1400, 1600]) {
      const canvas = canvasHeightFor(390, 844, loaded);
      // 直式螢幕要整個填滿，不能留空帶
      expect(canvas).toBeGreaterThanOrEqual(gameHeightFor(390, 844));
      const armBottom = arm.y + arm.height + 130 + (loaded - 1280) / 2;
      expect(armBottom).toBeGreaterThanOrEqual((loaded + canvas) / 2);
    }
  });

  it('keeps the table size when the phone is turned sideways', () => {
    expect(canvasHeightFor(844, 390, 1558)).toBe(1558);
    expect(canvasHeightFor(844, 390, 1280)).toBe(1280);
  });
});
