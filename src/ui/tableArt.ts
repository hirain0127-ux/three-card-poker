import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { SHARED_JP_LAMP } from './sharedLayout';

export function ensureTableTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('table-felt')) {
    const canvas = document.createElement('canvas');
    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;
    drawTable(canvas);
    scene.textures.addCanvas('table-felt', canvas);
  }
  ensureJpSensorTextures(scene);
}

/** JP 感應器各部分的半徑，radius 是 JP 圓的半徑。脈動到最大時光也不會超出圓盤。 */
export function jpLampRadii(radius: number): { disc: number; lamp: number; glow: number; reach: number } {
  const { disc, lamp, reach, pulse } = SHARED_JP_LAMP;
  return { disc: radius * disc, lamp: radius * lamp, glow: (radius * reach) / pulse, reach: radius * reach };
}

function ensureJpSensorTextures(scene: Phaser.Scene): void {
  const add = (key: string, draw: (ctx: CanvasRenderingContext2D) => void): void => {
    if (scene.textures.exists(key)) {
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx);
    }
    scene.textures.addCanvas(key, canvas);
  };
  add('jp-sensor-dark', drawJpSensor);
  add('jp-lamp', (ctx) => {
    drawDisc(ctx, 96, SHARED_JP_LAMP.lampStops);
    ctx.fillStyle = 'rgba(255, 235, 225, 0.5)';
    ctx.beginPath();
    ctx.ellipse(96 * 0.72, 96 * 0.5, 96 * 0.3, 96 * 0.14, -0.5, 0, Math.PI * 2);
    ctx.fill();
  });
  add('jp-glow', (ctx) => drawDisc(ctx, 96, SHARED_JP_LAMP.glowStops));
}

/** 填滿整張貼圖的圓，顏色由圓心往外漸變。 */
function drawDisc(ctx: CanvasRenderingContext2D, r: number, stops: ReadonlyArray<readonly [number, string]>): void {
  const fill = ctx.createRadialGradient(r, r, 0, r, r, r);
  stops.forEach(([at, color]) => fill.addColorStop(at, color));
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2);
  ctx.fill();
}

/** 沒亮的感應器。 */
function drawJpSensor(ctx: CanvasRenderingContext2D): void {
  const cx = 96;
  const cy = 96;

  ctx.beginPath();
  ctx.ellipse(cx + 4, cy + 10, 78, 70, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fill();

  const rim = ctx.createRadialGradient(cx - 18, cy - 22, 12, cx, cy, 86);
  rim.addColorStop(0, '#a33a34');
  rim.addColorStop(0.55, '#6a1414');
  rim.addColorStop(1, '#3a0a0a');
  ctx.beginPath();
  ctx.arc(cx, cy, 84, 0, Math.PI * 2);
  ctx.fillStyle = rim;
  ctx.fill();

  const body = ctx.createRadialGradient(cx - 22, cy - 26, 10, cx, cy + 6, 70);
  body.addColorStop(0, '#8a2420');
  body.addColorStop(0.45, '#7a1616');
  body.addColorStop(1, '#4a0c0c');
  ctx.beginPath();
  ctx.arc(cx, cy, 70, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 70, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(180, 70, 64, 0.7)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx - 16, cy - 20, 22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,220,210,0.12)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy - 4, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#9a2424';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(240, 176, 168, 0.45)';
  ctx.stroke();
}

function drawTable(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#1a100c';
  ctx.fillRect(0, 0, w, h);

  drawWoodRail(ctx, w, h);
  drawFelt(ctx, w, h);
  drawGoldTrim(ctx, w, h);
}

function drawWoodRail(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  roundRect(ctx, 2, 2, w - 4, h - 4, 46);
  ctx.clip();
  const wood = ctx.createLinearGradient(0, 0, w, h);
  wood.addColorStop(0, '#5a3420');
  wood.addColorStop(0.35, '#3b2216');
  wood.addColorStop(0.7, '#6a3d24');
  wood.addColorStop(1, '#2a1810');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < h / 28 + 1; i += 1) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,214,160,0.07)' : 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(-20, 18 + i * 28);
    ctx.bezierCurveTo(180, 8 + i * 28, 420, 36 + i * 28, w + 20, 14 + i * 28);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFelt(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  roundRect(ctx, 14, 14, w - 28, h - 28, 36);
  ctx.clip();
  ctx.fillStyle = '#4a1d24';
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w / 2, h * 0.42, 40, w / 2, h * 0.48, 620);
  glow.addColorStop(0, 'rgba(112, 42, 48, 0.45)');
  glow.addColorStop(0.45, 'rgba(74, 29, 36, 0.2)');
  glow.addColorStop(1, 'rgba(28, 12, 14, 0.72)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < h / 44; i += 1) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(20, 6, 8, 0.9)' : 'rgba(90, 36, 40, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const y = 50 + i * 44;
    ctx.moveTo(10, y);
    ctx.bezierCurveTo(180, y - 28, 420, y + 32, w - 10, y - 8);
    ctx.stroke();
  }
  ctx.restore();

  for (let y = 14; y < h; y += 3) {
    for (let x = 14; x < w; x += 3) {
      const n = ((x * 13 + y * 29) % 17) / 17;
      ctx.fillStyle = n > 0.55 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  ctx.restore();
}

function drawGoldTrim(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  roundRect(ctx, 12, 12, w - 24, h - 24, 38);
  ctx.strokeStyle = '#d4b36a';
  ctx.lineWidth = 3;
  ctx.stroke();
  roundRect(ctx, 6, 6, w - 12, h - 12, 42);
  ctx.strokeStyle = 'rgba(90, 52, 28, 0.9)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}
