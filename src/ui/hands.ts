export function drawLeftSqueezeHand(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 340;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  ctx.fillStyle = '#e2b089';
  ctx.beginPath();
  ctx.ellipse(118, 210, 92, 108, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d39a74';
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.ellipse(48 + i * 28, 292, 16, 34, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#e8bc96';
  ctx.beginPath();
  ctx.ellipse(196, 118, 28, 78, 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c7a4';
  ctx.beginPath();
  ctx.ellipse(228, 78, 16, 22, 0.7, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

export function drawRightSqueezeHand(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 220;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  ctx.fillStyle = '#e2b089';
  ctx.beginPath();
  ctx.ellipse(128, 128, 70, 86, 0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d39a74';
  ctx.beginPath();
  ctx.ellipse(78, 58, 18, 42, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(112, 42, 16, 40, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8bc96';
  ctx.beginPath();
  ctx.ellipse(70, 96, 22, 34, -0.9, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}
