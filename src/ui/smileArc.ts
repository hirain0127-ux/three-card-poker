export interface SmileArcGlyph {
  char: string;
  x: number;
  y: number;
  angle: number;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * 向下彎的微笑弧：字從左到右、字頂朝上。
 * endY 是左右兩端的高度，width 是弧的水平寬度。
 */
export function layoutSmileArc(
  text: string,
  cx: number,
  endY: number,
  width: number,
  halfSpanDeg = 32,
): SmileArcGlyph[] {
  const chars = [...text];
  const halfSpan = degToRad(halfSpanDeg);
  const radius = width / 2 / Math.sin(halfSpan);
  const circleY = endY - radius * Math.sin(degToRad(90 + halfSpanDeg));
  return chars.map((char, index) => {
    const t = chars.length === 1 ? 0.5 : index / (chars.length - 1);
    const deg = 90 + halfSpanDeg - t * halfSpanDeg * 2;
    const rad = degToRad(deg);
    return {
      char,
      x: cx + Math.cos(rad) * radius,
      y: circleY + Math.sin(rad) * radius,
      angle: deg - 90,
    };
  });
}
