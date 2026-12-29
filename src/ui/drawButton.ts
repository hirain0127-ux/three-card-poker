export function drawPremiumButton(width: number, height: number, enabled = true): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  const radius = Math.min(14, Math.floor(height / 3));

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  roundRect(ctx, 4, 3, width - 8, height - 10, radius);
  ctx.fillStyle = enabled ? '#2a1b10' : '#2a2a2a';
  ctx.fill();
  ctx.restore();

  const fill = ctx.createLinearGradient(0, 0, 0, height);
  if (enabled) {
    fill.addColorStop(0, '#4a3420');
    fill.addColorStop(0.48, '#2c1c10');
    fill.addColorStop(1, '#1a100a');
  } else {
    fill.addColorStop(0, '#4a4a4a');
    fill.addColorStop(1, '#2b2b2b');
  }
  roundRect(ctx, 4, 3, width - 8, height - 10, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = enabled ? '#d4b15a' : '#777777';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(16, 10);
  ctx.lineTo(width - 16, 10);
  ctx.strokeStyle = enabled ? 'rgba(255, 230, 170, 0.38)' : 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(18, height - 14);
  ctx.lineTo(width - 18, height - 14);
  ctx.strokeStyle = enabled ? 'rgba(0, 0, 0, 0.28)' : 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  return canvas;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
