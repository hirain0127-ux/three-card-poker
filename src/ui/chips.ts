import Phaser from 'phaser';
import { FONT_FAMILY, type ChipDenomination } from '../config/game';

export interface ChipStyle {
  body: string;
  stripe: string;
  ink: string;
}

export const CHIP_STYLES: Record<ChipDenomination, ChipStyle> = {
  100: { body: '#1a1a1a', stripe: '#e07a2f', ink: '#1b1b1b' },
  500: { body: '#6b3d99', stripe: '#141414', ink: '#1b1b1b' },
  1000: { body: '#e0c24a', stripe: '#6b4423', ink: '#1b1b1b' },
};

export function chipTextureKey(denomination: ChipDenomination): string {
  return `chip-${denomination}`;
}

export function ensureChipTextures(scene: Phaser.Scene): void {
  ([100, 500, 1000] as ChipDenomination[]).forEach((denomination) => {
    const key = chipTextureKey(denomination);
    if (scene.textures.exists(key)) {
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    drawChip(canvas, denomination);
    scene.textures.addCanvas(key, canvas);
  });
}

function drawChip(canvas: HTMLCanvasElement, denomination: ChipDenomination): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  const style = CHIP_STYLES[denomination];
  const cx = 128;
  const cy = 128;

  ctx.clearRect(0, 0, 256, 256);

  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + 10, 108, 104, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fill();

  const body = ctx.createRadialGradient(cx - 28, cy - 32, 20, cx, cy, 118);
  body.addColorStop(0, lighten(style.body, 28));
  body.addColorStop(0.55, style.body);
  body.addColorStop(1, darken(style.body, 24));
  ctx.beginPath();
  ctx.arc(cx, cy, 112, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();

  drawEdgeStripes(ctx, cx, cy, style.stripe);
  drawClayTexture(ctx, cx, cy);

  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 70, 0, Math.PI * 2);
  ctx.fillStyle = '#f7f3ea';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.stroke();

  drawCenterMark(ctx, cx, cy, style.stripe);
  drawArcText(ctx, 'HB', cx, cy, 52, -Math.PI * 0.78, -Math.PI * 0.22, style.ink, 16);
  drawArcText(ctx, 'POKER CLUB', cx, cy, 52, Math.PI * 0.18, Math.PI * 0.82, style.ink, 13);

  ctx.fillStyle = style.ink;
  ctx.font = `700 42px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(denomination), cx, cy + 2);
}

function drawEdgeStripes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
): void {
  const stripes = 8;
  for (let i = 0; i < stripes; i += 1) {
    const angle = (Math.PI * 2 * i) / stripes - Math.PI / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    roundRect(ctx, -13, -112, 26, 34, 6);
    ctx.fill();
    ctx.restore();
  }
}

function drawClayTexture(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 110, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 90; i += 1) {
    const x = 20 + ((i * 47) % 216);
    const y = 18 + ((i * 73) % 220);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function drawCenterMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(10, -8, 0, 0);
    ctx.quadraticCurveTo(-10, -8, 0, -18);
    ctx.stroke();
  }
  ctx.restore();
}

function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  start: number,
  end: number,
  color: string,
  size: number,
): void {
  const chars = [...text];
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chars.forEach((char, index) => {
    const t = chars.length === 1 ? 0.5 : index / (chars.length - 1);
    const angle = start + (end - start) * t;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(char, 0, 0);
    ctx.restore();
  });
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

function lighten(hex: string, amount: number): string {
  return shift(hex, amount);
}

function darken(hex: string, amount: number): string {
  return shift(hex, -amount);
}

function shift(hex: string, amount: number): string {
  const value = hex.replace('#', '');
  const num = Number.parseInt(value, 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

export function breakdownAmount(amount: number): ChipDenomination[] {
  const chips: ChipDenomination[] = [];
  let remain = amount;
  ([1000, 500, 100] as ChipDenomination[]).forEach((denomination) => {
    while (remain >= denomination) {
      chips.push(denomination);
      remain -= denomination;
    }
  });
  return chips;
}
