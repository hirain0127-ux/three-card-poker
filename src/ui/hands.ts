import type Phaser from 'phaser';

export type HandName = 'left-back' | 'right-back' | 'left-front' | 'right-front';

/**
 * 手部圖層直接從咪牌影片去背，由 tools/cut_video_hands.py 切出來，位置也是它印的。
 * 右手和它的手指跟著第一張走，左手固定；右手切在畫面右緣外，手腕往下拉長到畫面底部。
 */
export const HAND_SPRITES: Record<HandName, { x: number; y: number; width: number; height: number }> = {
  'left-back': { x: -66.38, y: 428.12, width: 763.75, height: 482.50 },
  'right-back': { x: 303.00, y: 79.38, width: 463.12, height: 801.88 },
  'left-front': { x: -67.62, y: 318.75, width: 602.50, height: 1014.38 },
  'right-front': { x: 438.62, y: 81.88, width: 327.50, height: 799.38 },
};

export function preloadHands(scene: Phaser.Scene): void {
  (Object.keys(HAND_SPRITES) as HandName[]).forEach((name) => {
    scene.load.image(`hand-${name}`, `hands/${name}.webp`);
  });
}
