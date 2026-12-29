/** 牌背：依實拍牌背的菱格花紋描繪，滿版無邊框。紅藍兩色共用同一個花樣。 */
import type { Ctx } from './pen';
import { pathOf } from './pen';

/** 重複單元的兩個方向（牌寬 750 的座標）。 */
const STEP_A = { x: 55.2, y: 49.5 };
const STEP_B = { x: -14.6, y: 83 };
const MOTIF_SCALE = 0.195;

/** 以白色小方塊為中心的一組花樣：四個三角、八片水滴、四個菱形。 */
const TRIANGLES = 'M-33 -55H22L-7 -95ZM54 -30V32L95 -1ZM-33 55H39L5 92ZM-53 -33V35L-93 3Z';
const DROP = 'M-58 0C-34 -26 -14 -43 12 -43C38 -43 52 -24 52 0C52 24 38 43 12 43C-14 43 -34 26 -58 0Z';
const DIAMOND = 'M-48 3L-7 -43L48 -2L6 43Z';
const DROPS: ReadonlyArray<readonly [number, number, number]> = [
  [-130, -46, 0], [-128, 57, 0], [130, -60, 180], [135, 44, 180],
  [-59, -130, 90], [47, -136, 90], [-46, 132, -90], [60, 128, -90],
];
const DIAMONDS: ReadonlyArray<readonly [number, number, number]> = [
  [-145, 162, 0], [-85, 217, 90], [12, 209, 90], [70, 265, 0],
];

export function drawBackPattern(ctx: Ctx, width: number, height: number, color: string): void {
  ctx.fillStyle = color;
  for (let a = -20; a <= 32; a += 1) {
    for (let b = -20; b <= 28; b += 1) {
      const x = width / 2 + a * STEP_A.x + b * STEP_B.x;
      const y = height / 2 + a * STEP_A.y + b * STEP_B.y;
      if (x < -60 || x > width + 60 || y < -60 || y > height + 60) {
        continue;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(MOTIF_SCALE, MOTIF_SCALE);
      ctx.fill(pathOf(TRIANGLES));
      DROPS.forEach(([dx, dy, degrees]) => stamp(ctx, DROP, dx, dy, degrees));
      DIAMONDS.forEach(([dx, dy, degrees]) => stamp(ctx, DIAMOND, dx, dy, degrees));
      ctx.restore();
    }
  }
}

function stamp(ctx: Ctx, d: string, x: number, y: number, degrees: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((degrees * Math.PI) / 180);
  ctx.fill(pathOf(d));
  ctx.restore();
}
