import Phaser from 'phaser';
import { CASINO_FONT, GAME_HEIGHT, GAME_WIDTH } from '../config/game';

export function ensureTableTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('table-felt')) {
    const canvas = document.createElement('canvas');
    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;
    drawTable(canvas);
    scene.textures.addCanvas('table-felt', canvas);
  }
  if (!scene.textures.exists('card-back')) {
    const canvas = document.createElement('canvas');
    canvas.width = 176;
    canvas.height = 232;
    drawCardBack(canvas);
    scene.textures.addCanvas('card-back', canvas);
  }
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
  drawWatermark(ctx, w, h);
}

function drawWoodRail(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  roundRect(ctx, 10, 10, w - 20, h - 20, 78);
  ctx.clip();
  const wood = ctx.createLinearGradient(0, 0, w, h);
  wood.addColorStop(0, '#5a3420');
  wood.addColorStop(0.35, '#3b2216');
  wood.addColorStop(0.7, '#6a3d24');
  wood.addColorStop(1, '#2a1810');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i += 1) {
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
  roundRect(ctx, 34, 34, w - 68, h - 68, 62);
  ctx.clip();
  ctx.fillStyle = '#0d4a32';
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w / 2, h * 0.42, 40, w / 2, h * 0.48, 620);
  glow.addColorStop(0, 'rgba(46, 122, 78, 0.55)');
  glow.addColorStop(0.45, 'rgba(16, 78, 50, 0.2)');
  glow.addColorStop(1, 'rgba(4, 22, 14, 0.72)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  for (let y = 40; y < h; y += 3) {
    for (let x = 40; x < w; x += 3) {
      const n = ((x * 13 + y * 29) % 17) / 17;
      ctx.fillStyle = n > 0.55 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  ctx.restore();
}

function drawGoldTrim(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  roundRect(ctx, 28, 28, w - 56, h - 56, 66);
  ctx.strokeStyle = '#d4b36a';
  ctx.lineWidth = 3;
  ctx.stroke();
  roundRect(ctx, 18, 18, w - 36, h - 36, 72);
  ctx.strokeStyle = 'rgba(90, 52, 28, 0.9)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();
}

function drawWatermark(ctx: CanvasRenderingContext2D, w: number, _h: number): void {
  ctx.save();
  ctx.translate(w / 2, 500);
  ctx.rotate(-0.08);
  ctx.fillStyle = 'rgba(232, 206, 140, 0.10)';
  ctx.font = `700 54px ${CASINO_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HB POKER CLUB', 0, 0);
  ctx.font = `600 22px ${CASINO_FONT}`;
  ctx.fillText('THREE CARD POKER', 0, 36);
  ctx.restore();
}

function drawCardBack(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  roundRect(ctx, 4, 4, 168, 224, 14);
  ctx.fillStyle = '#123d2c';
  ctx.fill();
  ctx.strokeStyle = '#d4b36a';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.save();
  roundRect(ctx, 14, 14, 148, 204, 10);
  ctx.clip();
  ctx.fillStyle = '#0f3326';
  ctx.fillRect(0, 0, 176, 232);
  ctx.strokeStyle = 'rgba(212, 179, 106, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = -8; i < 16; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 18, 0);
    ctx.lineTo(i * 18 + 120, 232);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i * 18, 232);
    ctx.lineTo(i * 18 + 120, 0);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(232, 206, 140, 0.9)';
  ctx.font = `700 22px ${CASINO_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HB', 88, 108);
  ctx.font = `600 12px ${CASINO_FONT}`;
  ctx.fillText('POKER CLUB', 88, 128);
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
