function skinGradient(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): CanvasGradient {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  gradient.addColorStop(0, '#f0c7a6');
  gradient.addColorStop(0.45, '#e0ad88');
  gradient.addColorStop(1, '#c88968');
  return gradient;
}

function nail(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#f6ddd0';
  ctx.beginPath();
  ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 96, 78, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/** 左手：從左下方託住牌，手指在牌後方。 */
export function drawLeftHandBack(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  ctx.fillStyle = skinGradient(ctx, 40, 80, 280, 400);
  ctx.beginPath();
  ctx.ellipse(150, 280, 118, 128, -0.35, 0, Math.PI * 2);
  ctx.fill();

  const fingers = [
    { x: 78, y: 168, rx: 28, ry: 78, rot: -0.55 },
    { x: 128, y: 132, rx: 26, ry: 86, rot: -0.28 },
    { x: 178, y: 128, rx: 25, ry: 84, rot: -0.08 },
    { x: 224, y: 150, rx: 23, ry: 74, rot: 0.16 },
  ];
  fingers.forEach((finger) => {
    ctx.save();
    ctx.translate(finger.x, finger.y);
    ctx.rotate(finger.rot);
    ctx.fillStyle = skinGradient(ctx, -finger.rx, -finger.ry, finger.rx, finger.ry);
    ctx.beginPath();
    ctx.ellipse(0, 0, finger.rx, finger.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    nail(ctx, finger.x + Math.sin(finger.rot) * 8, finger.y - finger.ry + 16, 12, 16, finger.rot);
  });

  ctx.strokeStyle = 'rgba(140, 84, 60, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 250);
  ctx.quadraticCurveTo(150, 286, 214, 248);
  ctx.stroke();
  return canvas;
}

/** 左大拇指：橫壓在牌面中段偏左。 */
export function drawLeftThumb(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 110;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  ctx.fillStyle = skinGradient(ctx, 8, 18, 230, 92);
  ctx.beginPath();
  ctx.moveTo(8, 58);
  ctx.bezierCurveTo(18, 22, 70, 16, 120, 22);
  ctx.bezierCurveTo(176, 28, 214, 34, 228, 56);
  ctx.bezierCurveTo(214, 82, 168, 92, 112, 90);
  ctx.bezierCurveTo(58, 88, 16, 84, 8, 58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#efc2a0';
  ctx.beginPath();
  ctx.ellipse(198, 56, 30, 26, 0.05, 0, Math.PI * 2);
  ctx.fill();
  nail(ctx, 214, 54, 12, 16, 1.15);
  ctx.strokeStyle = 'rgba(140, 84, 60, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(70, 40);
  ctx.quadraticCurveTo(120, 34, 168, 42);
  ctx.stroke();
  return canvas;
}

/** 右手手指：在牌背右側。 */
export function drawRightHandBack(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 220;
  canvas.height = 340;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  ctx.fillStyle = skinGradient(ctx, 20, 40, 200, 320);
  ctx.beginPath();
  ctx.ellipse(128, 210, 78, 110, 0.25, 0, Math.PI * 2);
  ctx.fill();

  const fingers = [
    { x: 78, y: 78, rx: 22, ry: 70, rot: -0.35 },
    { x: 118, y: 58, rx: 22, ry: 76, rot: -0.08 },
    { x: 156, y: 72, rx: 20, ry: 70, rot: 0.18 },
    { x: 186, y: 108, rx: 18, ry: 58, rot: 0.4 },
  ];
  fingers.forEach((finger) => {
    ctx.save();
    ctx.translate(finger.x, finger.y);
    ctx.rotate(finger.rot);
    ctx.fillStyle = skinGradient(ctx, -finger.rx, -finger.ry, finger.rx, finger.ry);
    ctx.beginPath();
    ctx.ellipse(0, 0, finger.rx, finger.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    nail(ctx, finger.x, finger.y - finger.ry + 14, 11, 15, finger.rot);
  });
  return canvas;
}

/** 右大拇指：壓在牌的右邊緣，跟著被推開的牌移動。 */
export function drawRightThumb(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 120;
  canvas.height = 190;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  ctx.fillStyle = skinGradient(ctx, 16, 8, 104, 180);
  ctx.beginPath();
  ctx.moveTo(38, 176);
  ctx.bezierCurveTo(18, 140, 22, 78, 40, 42);
  ctx.bezierCurveTo(52, 16, 86, 18, 92, 48);
  ctx.bezierCurveTo(100, 92, 96, 146, 78, 176);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#efc2a0';
  ctx.beginPath();
  ctx.ellipse(66, 48, 24, 30, 0.12, 0, Math.PI * 2);
  ctx.fill();
  nail(ctx, 68, 30, 12, 16, 0.12);
  ctx.strokeStyle = 'rgba(140, 84, 60, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 78);
  ctx.quadraticCurveTo(58, 92, 78, 80);
  ctx.stroke();
  return canvas;
}
