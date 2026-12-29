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
  ensureJpSensorTextures(scene);
}

export function ensureJpSensorTextures(scene: Phaser.Scene): void {
  (['dark', 'lit'] as const).forEach((look) => {
    const key = `jp-sensor-${look}`;
    if (scene.textures.exists(key)) {
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 192;
    drawJpSensor(canvas, look === 'lit');
    scene.textures.addCanvas(key, canvas);
  });
}

function drawJpSensor(canvas: HTMLCanvasElement, lit: boolean): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  const cx = 96;
  const cy = 96;

  ctx.clearRect(0, 0, 192, 192);

  ctx.beginPath();
  ctx.ellipse(cx + 4, cy + 10, 78, 70, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fill();

  const rim = ctx.createRadialGradient(cx - 18, cy - 22, 12, cx, cy, 86);
  rim.addColorStop(0, lit ? '#ff8a80' : '#a33a34');
  rim.addColorStop(0.55, lit ? '#d41818' : '#6a1414');
  rim.addColorStop(1, lit ? '#7a0c0c' : '#3a0a0a');
  ctx.beginPath();
  ctx.arc(cx, cy, 84, 0, Math.PI * 2);
  ctx.fillStyle = rim;
  ctx.fill();

  const body = ctx.createRadialGradient(cx - 22, cy - 26, 10, cx, cy + 6, 70);
  body.addColorStop(0, lit ? '#ff6a60' : '#8a2420');
  body.addColorStop(0.45, lit ? '#ff2a22' : '#7a1616');
  body.addColorStop(1, lit ? '#b01010' : '#4a0c0c');
  ctx.beginPath();
  ctx.arc(cx, cy, 70, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 70, 0, Math.PI * 2);
  ctx.strokeStyle = lit ? 'rgba(255, 210, 200, 0.85)' : 'rgba(180, 70, 64, 0.7)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx - 16, cy - 20, 22, 0, Math.PI * 2);
  ctx.fillStyle = lit ? 'rgba(255,255,255,0.28)' : 'rgba(255,220,210,0.12)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy - 4, 22, 0, Math.PI * 2);
  ctx.fillStyle = lit ? '#ffe8e4' : '#9a2424';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = lit ? '#ffffff' : 'rgba(240, 176, 168, 0.45)';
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
  for (let i = 0; i < 28; i += 1) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(20, 6, 8, 0.9)' : 'rgba(90, 36, 40, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const y = 50 + i * 44;
    ctx.moveTo(30, y);
    ctx.bezierCurveTo(180, y - 28, 420, y + 32, w - 30, y - 8);
    ctx.stroke();
  }
  ctx.restore();

  for (let y = 40; y < h; y += 3) {
    for (let x = 40; x < w; x += 3) {
      const n = ((x * 13 + y * 29) % 17) / 17;
      ctx.fillStyle = n > 0.55 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.04)';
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
  ctx.translate(w / 2, 1078);
  ctx.fillStyle = 'rgba(244, 214, 120, 0.10)';
  ctx.font = `700 28px ${CASINO_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HB POKER CLUB', 0, 0);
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
