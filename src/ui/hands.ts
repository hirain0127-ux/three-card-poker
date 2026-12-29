import type Phaser from 'phaser';

export type HandName = 'left-back' | 'left-front' | 'left-thumb' | 'right-thumb';

/**
 * 手部圖層。關節位置照咪牌影片（影片下半部 720 寬的座標），由 tools/render_hands.py 算圖，
 * 位置也是它印出來的。畫面外多留一段，拉牌時手才不會露出斷面。
 */
export const HAND_SPRITES: Record<HandName, { x: number; y: number; width: number; height: number }> = {
  'left-back': { x: -220, y: 311.25, width: 936.875, height: 582.5 },
  'left-front': { x: -220, y: 747.5, width: 858.125, height: 450.625 },
  'left-thumb': { x: -220, y: 330, width: 856.875, height: 600.625 },
  'right-thumb': { x: 356.25, y: 113.75, width: 583.75, height: 421.25 },
};

export function preloadHands(scene: Phaser.Scene): void {
  (Object.keys(HAND_SPRITES) as HandName[]).forEach((name) => {
    scene.load.image(`hand-${name}`, `hands/${name}.webp`);
  });
}
