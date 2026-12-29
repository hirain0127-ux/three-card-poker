import { INDEX_GLYPHS, indexGlyphShift } from '../src/ui/cardArt/cardLayout';
import type { Rank } from '../src/rules/cards';

export interface Point {
  x: number;
  y: number;
}

/** 沿著路徑取密集的點。只支援角標字用到的 M L H V C Z；其他指令回傳 null。 */
function sample(d: string): Point[] | null {
  const tokens = d.match(/[a-z]|-?(?:\d*\.)?\d+(?:e-?\d+)?/gi) ?? [];
  const points: Point[] = [];
  let at = 0;
  let command = '';
  let pen = { x: 0, y: 0 };
  let start = pen;
  const next = () => Number(tokens[at++]);
  const curve = (a: Point, b: Point, c: Point, e: Point) => {
    for (let i = 0; i <= 200; i += 1) {
      const t = i / 200;
      const s = 1 - t;
      const mix = (k: 'x' | 'y') => s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * e[k];
      points.push({ x: mix('x'), y: mix('y') });
    }
  };
  while (at < tokens.length) {
    if (/[a-z]/i.test(tokens[at]!)) command = tokens[at++]!;
    const from = pen;
    const relative = command === command.toLowerCase();
    const read = (): Point => {
      const x = next();
      const y = next();
      return relative ? { x: from.x + x, y: from.y + y } : { x, y };
    };
    switch (command.toLowerCase()) {
      case 'm':
        pen = start = read();
        command = relative ? 'l' : 'L';
        break;
      case 'l':
        pen = read();
        curve(from, from, pen, pen);
        break;
      case 'h':
        pen = { x: next() + (relative ? from.x : 0), y: from.y };
        curve(from, from, pen, pen);
        break;
      case 'v':
        pen = { x: from.x, y: next() + (relative ? from.y : 0) };
        curve(from, from, pen, pen);
        break;
      case 'c': {
        const b = read();
        const c = read();
        pen = read();
        curve(from, b, c, pen);
        break;
      }
      case 'z':
        pen = start;
        curve(from, from, pen, pen);
        break;
      default:
        return null;
    }
  }
  return points;
}

/** 角標數字實際畫出來的輪廓點，750×1050 牌面座標。筆畫依粗細往兩側展開。 */
export function indexOutline(rank: Rank): Point[] {
  const { fill, strokes = [] } = INDEX_GLYPHS[rank];
  const points = fill ? sample(fill)! : [];
  for (const { d, width } of strokes) {
    const line = sample(d)!;
    line.slice(1).forEach((point, i) => {
      const from = line[i]!;
      const length = Math.hypot(point.x - from.x, point.y - from.y);
      if (length < 1e-9) return;
      const nx = (-(point.y - from.y) / length) * (width / 2);
      const ny = ((point.x - from.x) / length) * (width / 2);
      for (const { x, y } of [from, point]) {
        points.push({ x: x + nx, y: y + ny }, { x: x - nx, y: y - ny });
      }
    });
  }
  const shift = indexGlyphShift(rank);
  return points.map(({ x, y }) => ({ x: x + shift.x, y: y + shift.y }));
}
