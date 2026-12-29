import type Phaser from 'phaser';

export type HandName =
  | 'left-back'
  | 'left-finger-a'
  | 'left-finger-b'
  | 'left-front'
  | 'left-thumb'
  | 'right-back'
  | 'right-thumb';

/**
 * 手部圖層。輪廓與位置依咪牌影片描繪（影片下半部 720 寬的座標），
 * 圖檔為兩倍解析度，畫面外多留一段，拉牌時手才不會露出斷面。
 */
export const HAND_SPRITES: Record<HandName, { x: number; y: number; width: number; height: number }> = {
  'left-back': { x: -220, y: 284, width: 484, height: 704 },
  'left-finger-a': { x: 286.5, y: 438.5, width: 446.5, height: 191 },
  'left-finger-b': { x: 286.5, y: 638.5, width: 440, height: 188 },
  'left-front': { x: -220, y: 734.5, width: 870, height: 488.5 },
  'left-thumb': { x: -220, y: 316.5, width: 807.5, height: 650 },
  'right-back': { x: 439, y: 281.5, width: 501, height: 297.5 },
  'right-thumb': { x: 449, y: 79.5, width: 491, height: 412 },
};

export function preloadHands(scene: Phaser.Scene): void {
  (Object.keys(HAND_SPRITES) as HandName[]).forEach((name) => {
    scene.load.image(`hand-${name}`, `hands/${name}.webp`);
  });
}
