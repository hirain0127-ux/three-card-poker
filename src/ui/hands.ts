function skin(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): CanvasGradient {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  gradient.addColorStop(0, '#f4d2b6');
  gradient.addColorStop(0.45, '#e0ae8a');
  gradient.addColorStop(1, '#c17f60');
  return gradient;
}

function crease(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  ctx.strokeStyle = 'rgba(122, 70, 50, 0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + 4, x2, y2);
  ctx.stroke();
}

/** 左手：從左下方託住牌，手指在牌後方。 */
export function drawLeftHandBack(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 460;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  ctx.fillStyle = skin(ctx, 20, 80, 340, 440);
  ctx.beginPath();
  ctx.moveTo(78, 168);
  ctx.bezierCurveTo(62, 120, 78, 78, 104, 72);
  ctx.bezierCurveTo(124, 68, 132, 96, 128, 128);
  ctx.bezierCurveTo(138, 78, 158, 52, 180, 58);
  ctx.bezierCurveTo(200, 64, 198, 104, 190, 136);
  ctx.bezierCurveTo(206, 86, 228, 70, 246, 82);
  ctx.bezierCurveTo(264, 94, 254, 136, 242, 164);
  ctx.bezierCurveTo(262, 128, 286, 124, 298, 146);
  ctx.bezierCurveTo(310, 168, 292, 206, 274, 228);
  ctx.bezierCurveTo(318, 250, 338, 318, 300, 372);
  ctx.bezierCurveTo(258, 430, 150, 444, 86, 392);
  ctx.bezierCurveTo(28, 346, 24, 250, 52, 206);
  ctx.bezierCurveTo(64, 186, 70, 180, 78, 168);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(120, 68, 48, 0.16)';
  ctx.beginPath();
  ctx.ellipse(176, 300, 78, 42, -0.25, 0, Math.PI * 2);
  ctx.fill();
  crease(ctx, 108, 150, 124, 168);
  crease(ctx, 168, 142, 186, 160);
  crease(ctx, 224, 156, 240, 174);
  crease(ctx, 268, 188, 280, 206);
  crease(ctx, 96, 268, 168, 292);
  crease(ctx, 150, 318, 230, 330);

  ctx.fillStyle = '#f6e2d4';
  [[104, 86, -0.3], [180, 72, -0.08], [244, 96, 0.16], [292, 156, 0.4]].forEach(([x, y, rot]) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  return canvas;
}

/** 左大拇指：橫壓在牌面中段偏左。 */
export function drawLeftThumb(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 250;
  canvas.height = 120;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  ctx.fillStyle = skin(ctx, 6, 14, 240, 108);
  ctx.beginPath();
  ctx.moveTo(12, 66);
  ctx.bezierCurveTo(18, 30, 58, 20, 112, 26);
  ctx.bezierCurveTo(158, 30, 198, 28, 222, 48);
  ctx.bezierCurveTo(238, 62, 228, 86, 200, 94);
  ctx.bezierCurveTo(150, 108, 78, 104, 28, 88);
  ctx.quadraticCurveTo(6, 78, 12, 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 68, 48, 0.18)';
  ctx.beginPath();
  ctx.ellipse(120, 78, 52, 12, 0.02, 0, Math.PI * 2);
  ctx.fill();
  crease(ctx, 150, 48, 186, 54);
  ctx.fillStyle = '#f7e6da';
  ctx.beginPath();
  ctx.ellipse(214, 56, 12, 16, 1.2, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

/** 右手手指：在牌背右側。 */
export function drawRightHandBack(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 250;
  canvas.height = 380;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  ctx.fillStyle = skin(ctx, 16, 40, 230, 360);
  ctx.beginPath();
  ctx.moveTo(70, 150);
  ctx.bezierCurveTo(58, 96, 72, 52, 96, 46);
  ctx.bezierCurveTo(116, 42, 122, 74, 118, 108);
  ctx.bezierCurveTo(128, 58, 150, 36, 170, 46);
  ctx.bezierCurveTo(188, 56, 184, 96, 176, 126);
  ctx.bezierCurveTo(190, 78, 214, 70, 226, 92);
  ctx.bezierCurveTo(238, 114, 222, 150, 206, 172);
  ctx.bezierCurveTo(236, 210, 232, 286, 186, 330);
  ctx.bezierCurveTo(140, 372, 62, 350, 40, 292);
  ctx.bezierCurveTo(22, 244, 40, 188, 70, 150);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 68, 48, 0.16)';
  ctx.beginPath();
  ctx.ellipse(140, 250, 52, 34, 0.2, 0, Math.PI * 2);
  ctx.fill();
  crease(ctx, 96, 118, 112, 136);
  crease(ctx, 154, 112, 170, 130);
  crease(ctx, 200, 140, 214, 158);
  crease(ctx, 78, 230, 140, 252);
  ctx.fillStyle = '#f6e2d4';
  [[96, 58, -0.2], [168, 58, 0.05], [220, 104, 0.35]].forEach(([x, y, rot]) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  return canvas;
}

/** 右大拇指：壓在牌的右邊緣，跟著被推開的牌移動。 */
export function drawRightThumb(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 130;
  canvas.height = 210;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  ctx.fillStyle = skin(ctx, 10, 6, 120, 200);
  ctx.beginPath();
  ctx.moveTo(40, 198);
  ctx.bezierCurveTo(18, 160, 16, 104, 34, 58);
  ctx.bezierCurveTo(46, 22, 90, 18, 100, 52);
  ctx.bezierCurveTo(114, 98, 108, 156, 84, 198);
  ctx.quadraticCurveTo(62, 210, 40, 198);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 68, 48, 0.18)';
  ctx.beginPath();
  ctx.ellipse(68, 108, 16, 8, 0.12, 0, Math.PI * 2);
  ctx.fill();
  crease(ctx, 48, 86, 86, 92);
  ctx.fillStyle = '#f7e6da';
  ctx.beginPath();
  ctx.ellipse(68, 38, 12, 16, 0.08, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}
