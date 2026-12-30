/** JP 感應器亮燈與外圈光暈。 */
export function drawJpLamp(radius: number, scale = 1): { lamp: HTMLCanvasElement; glow: HTMLCanvasElement } {
  const disc = (r: number, stops: Array<[number, string]>, highlight: boolean): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.ceil(r * 2 * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    const fill = ctx.createRadialGradient(r, r, 0, r, r, r);
    for (const [at, color] of stops) {
      fill.addColorStop(at, color);
    }
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(r, r, r, 0, Math.PI * 2);
    ctx.fill();
    if (highlight) {
      ctx.fillStyle = 'rgba(255, 235, 225, 0.5)';
      ctx.beginPath();
      ctx.ellipse(r * 0.72, r * 0.5, r * 0.3, r * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return canvas;
  };
  return {
    lamp: disc(radius, [[0, '#ffb09a'], [0.28, '#ff5240'], [0.72, '#e31420'], [0.94, '#93060f'], [1, '#5d0208']], true),
    glow: disc(
      radius * 1.45,
      [[0, 'rgba(255,60,50,0.75)'], [0.62, 'rgba(255,50,45,0.5)'], [1, 'rgba(255,40,40,0)']],
      false,
    ),
  };
}
