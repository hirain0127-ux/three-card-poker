/** 牌面向量繪圖工具：用 SVG 路徑字串畫，任何解析度都清楚。 */
import type { Suit } from '../../rules/cards';

export const PAPER = '#fdfcf8';
export const INK = '#1b1a2e';
export const NAVY = '#232a7c';
export const CARD_RED = '#d3222f';
export const CARD_BLACK = '#1c1a1b';
export const GOLD = '#e3a81f';

export type Ctx = CanvasRenderingContext2D;

const cache = new Map<string, Path2D>();

export function pathOf(d: string): Path2D {
  let path = cache.get(d);
  if (!path) {
    path = new Path2D(d);
    cache.set(d, path);
  }
  return path;
}

/** 一枝筆：fill 填色、line 描線、shape 填色加外框。 */
export class Pen {
  constructor(readonly ctx: Ctx) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
  }

  fill(color: string, d: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fill(pathOf(d));
  }

  line(color: string, width: number, d: string): void {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.stroke(pathOf(d));
  }

  shape(color: string, d: string, width = 5, edge = INK): void {
    this.fill(color, d);
    this.line(edge, width, d);
  }

  /** 有描邊的粗線，例如金色飾帶。 */
  ribbon(color: string, width: number, d: string, edge = INK, edgeWidth = 4): void {
    this.line(edge, width + edgeWidth * 2, d);
    this.line(color, width, d);
  }

  dot(color: string, x: number, y: number, rx: number, ry = rx, edge = '', width = 4): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (color) {
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  dots(color: string, points: ReadonlyArray<readonly [number, number]>, r: number, edge = '', width = 4): void {
    points.forEach(([x, y]) => this.dot(color, x, y, r, r, edge, width));
  }

  at(x: number, y: number, degrees: number, scale: number, draw: () => void): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((degrees * Math.PI) / 180);
    ctx.scale(scale, scale);
    draw();
    ctx.restore();
  }
}

interface SuitShape {
  d: string;
  cx: number;
  cy: number;
  height: number;
  /** 寬／高。 */
  ratio: number;
}

/** 花色輪廓依實拍牌的比例描繪。 */
export const SUIT_SHAPES: Record<Suit, SuitShape> = {
  h: {
    d: 'M165 368C150 332 97 266 64 217C42 182 36 158 37 131C40 85 70 54 102 54C136 54 159 80 164.500 116C170 80 194 54 227 54C265 54 293 88 294 133C294 163 285 187 268 213C234 264 184 328 165 368Z',
    cx: 165.5,
    cy: 211,
    height: 314,
    ratio: 0.82,
  },
  d: {
    d: 'M147 0C188 62 238 130 294 195C238 260 188 328 147 390C106 328 56 260 0 195C56 130 106 62 147 0Z',
    cx: 147,
    cy: 195,
    height: 390,
    ratio: 0.754,
  },
  s: {
    d: 'M170 57C150 96 101 150 72 195C51 225 43 250 43 276C43 314 69 341 101 341C134 341 152 313 156 277L163 277C163 322 153 356 135 385L206 385C188 356 178 322 178 277L185 277C189 313 207 341 239 341C271 341 297 314 297 276C297 250 289 225 268 195C239 150 190 96 170 57Z',
    cx: 170,
    cy: 221,
    height: 328,
    ratio: 0.774,
  },
  c: {
    d: 'M193 35A71 71 0 0 1 243 156L236 166A70 70 0 1 1 212 242L206 242C207 287 216 320 231 345L155 345C170 320 179 287 180 242L174 242A70 70 0 1 1 150 166L143 156A71 71 0 0 1 193 35Z',
    cx: 193,
    cy: 190,
    height: 310,
    ratio: 1,
  },
};

/** 以高度為準畫一個花色，(x, y) 為中心。 */
export function drawSuit(
  ctx: Ctx,
  suit: Suit,
  x: number,
  y: number,
  height: number,
  color: string,
  degrees = 0,
): void {
  const shape = SUIT_SHAPES[suit];
  const scale = height / shape.height;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((degrees * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.translate(-shape.cx, -shape.cy);
  ctx.fillStyle = color;
  ctx.fill(pathOf(shape.d));
  ctx.restore();
}

/** 把花色剛好放進指定的寬高，(x, y) 為中心；down 時倒過來。 */
export function drawSuitSized(
  ctx: Ctx,
  suit: Suit,
  x: number,
  y: number,
  size: { width: number; height: number },
  color: string,
  down = false,
): void {
  const shape = SUIT_SHAPES[suit];
  ctx.save();
  ctx.translate(x, y);
  if (down) {
    ctx.rotate(Math.PI);
  }
  ctx.scale(size.width / (shape.height * shape.ratio), size.height / shape.height);
  ctx.translate(-shape.cx, -shape.cy);
  ctx.fillStyle = color;
  ctx.fill(pathOf(shape.d));
  ctx.restore();
}
