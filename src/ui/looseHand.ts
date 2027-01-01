import type Phaser from 'phaser';

/**
 * 右手牌後那一層，被牌蓋住的手指在圖上是切平的。手離開牌的那一下會看到斷面，
 * 所以離開時換用修圓指尖的版本。只在載入後的複本上裁掉幾個角，圖檔不動（決策者 2027-01-01 19:34）。
 * 座標是圖上的像素，範圍內的去掉。
 */
type Point = readonly [number, number];
const TRIM: Record<'side' | 'corner', readonly (readonly Point[])[]> = {
  side: [[[90, 225], [176, 225], [150, 238], [133, 258], [126, 285], [129, 308], [140, 326], [160, 340], [150, 375], [90, 375]]],
  corner: [
    [[95, -5], [178, -5], [156, 3], [141, 17], [134, 36], [133, 62], [140, 84], [95, 60]],
    [[92, 150], [150, 188], [160, 200], [166, 214], [140, 207], [92, 205]],
  ],
};

export const LOOSE = '-loose';

export function addLooseTexture(scene: Phaser.Scene, key: string, grip: 'side' | 'corner'): void {
  if (scene.textures.exists(key + LOOSE) || !scene.textures.exists(key)) {
    return;
  }
  const source = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  for (const points of TRIM[grip]) {
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.fill();
  }
  scene.textures.addCanvas(key + LOOSE, canvas);
}
