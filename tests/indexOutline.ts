import { INDEX_SCALE, INDEX_TOP, INDEX_X, cardFaceFile } from '../src/ui/cardArt/cardFaces';
import type { Card } from '../src/rules/cards';

const sources = import.meta.glob<string>('../public/cards/*.svg', { query: '?raw', import: 'default', eager: true });

export interface Point {
  x: number;
  y: number;
}
type Matrix = [number, number, number, number, number, number];

const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

function transformOf(tag: string): Matrix {
  const [, kind, body] = tag.match(/\stransform="(\w+)\(([^)]*)\)"/) ?? [];
  const n = (body ?? '').split(/[\s,]+/).map(Number);
  if (!kind) return [1, 0, 0, 1, 0, 0];
  if (kind === 'translate') return [1, 0, 0, 1, n[0]!, n[1] ?? 0];
  if (kind === 'scale') return [n[0]!, 0, 0, n[1] ?? n[0]!, 0, 0];
  if (kind === 'matrix') return n as Matrix;
  throw new Error(`unsupported transform ${kind}`);
}

/** 沿著路徑取密集的點。只支援這副牌用到的 M L H V C Z；其他指令回傳 null。 */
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

/** 從實際出貨的 SVG 取出左上角標的輪廓，換算成 750×1050 牌面座標。 */
export function indexOutline(card: Card): { number: Point[]; suit: Point[] } {
  const source = sources[`../public/cards/${cardFaceFile(card)}`]!;
  const stack: Matrix[] = [[1, 0, 0, 1, 0, 0]];
  const number: Point[] = [];
  const suit: Point[] = [];
  for (const [tag] of source.matchAll(/<g\b[^>]*>|<\/g>|<path\b[^>]*>/g)) {
    if (tag === '</g>') {
      stack.pop();
      continue;
    }
    const matrix = multiply(stack[stack.length - 1]!, transformOf(tag));
    if (tag.startsWith('<g')) {
      if (!tag.endsWith('/>')) stack.push(matrix);
      continue;
    }
    const points = sample(tag.match(/\sd="([^"]*)"/)?.[1] ?? '')?.map(({ x, y }) => ({
      x: matrix[0] * x + matrix[2] * y + matrix[4],
      y: matrix[1] * x + matrix[3] * y + matrix[5],
    }));
    if (!points?.length || !points.every(({ x, y }) => x > 5 && x < 50 && y > 25 && y < 140)) {
      continue;
    }
    const target = Math.min(...points.map(({ y }) => y)) < 85 ? number : suit;
    target.push(...points.map(({ x, y }) => ({ x: INDEX_X + (x - 30) * INDEX_SCALE, y: INDEX_TOP + (y - 30) * INDEX_SCALE })));
  }
  return { number, suit };
}
