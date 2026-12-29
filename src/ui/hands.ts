import type Phaser from 'phaser';

export type HandName = 'left-back' | 'right-back' | 'left-front' | 'right-front';

/**
 * 手部圖層直接從咪牌影片去背，由 tools/cut_video_hands.py 切出來，位置也是它印的。
 * 右手和它的手指跟著第一張走，左手固定；右手切在畫面右緣外，手腕往下拉長到畫面底部。
 */
export const HAND_SPRITES: Record<HandName, { x: number; y: number; width: number; height: number }> = {
  'left-back': { x: -12.05, y: 427.44, width: 778.49, height: 493.68 },
  'right-back': { x: 256.23, y: 71.57, width: 537.78, height: 763.79 },
  'left-front': { x: -36.55, y: 306.16, width: 572.08, height: 1022.26 },
  'right-front': { x: 392.81, y: 71.57, width: 401.19, height: 763.79 },
};

export function preloadHands(scene: Phaser.Scene): void {
  (Object.keys(HAND_SPRITES) as HandName[]).forEach((name) => {
    scene.load.image(`hand-${name}`, `hands/${name}.webp`);
  });
}
