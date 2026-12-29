/** 人頭牌共用的零件：臉、頭髮、手、飾帶與布料花紋。座標單位同人物框 1020×1632。 */
import { CARD_RED, GOLD, INK, NAVY, PALE_GOLD, PAPER, Pen, type Ctx } from './pen';

export const COURT_WIDTH = 1020;
export const COURT_HEIGHT = 1632;
export const MIDDLE = COURT_HEIGHT / 2;

export const RED = CARD_RED;
export const BLUE = '#26388f';
export const BLACK = '#231f20';
const EYE = '#8f95c4';

export interface Layers {
  base: () => void;
  /** 跨過中線、上下兩份都完整畫的東西。 */
  over?: () => void;
  /** 上下兩半的分界線斜度：左端在中線上方多少（負值為下方）。 */
  skew?: number;
  /** 沿分界線的腰帶，本身對中心點對稱，只畫一次。 */
  belt?: () => void;
}

export type Point = readonly [number, number];
/** 三次貝茲曲線：起點、兩個控制點、終點。 */
export type Cubic = readonly [number, number, number, number, number, number, number, number];
type Motif = (index: number) => void;

function bezier(c: Cubic): string {
  return `M${c[0]} ${c[1]}C${c[2]} ${c[3]} ${c[4]} ${c[5]} ${c[6]} ${c[7]}`;
}

function pointAt(c: Cubic, t: number): { x: number; y: number; degrees: number } {
  const u = 1 - t;
  const mix = (i: 0 | 1) => u ** 3 * c[i]! + 3 * u * u * t * c[i + 2]! + 3 * u * t * t * c[i + 4]! + t ** 3 * c[i + 6]!;
  const slope = (i: 0 | 1) =>
    3 * u * u * (c[i + 2]! - c[i]!) + 6 * u * t * (c[i + 4]! - c[i + 2]!) + 3 * t * t * (c[i + 6]! - c[i + 4]!);
  return { x: mix(0), y: mix(1), degrees: (Math.atan2(slope(1), slope(0)) * 180) / Math.PI };
}

/** 左右翻轉後再畫，原點移到 (x, y)。turn = 1 時不翻。 */
export function facing(ctx: Ctx, x: number, y: number, turn: 1 | -1, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(turn, 1);
  draw();
  ctx.restore();
}

/** 一塊布：填色，花紋裁在裡面，最後描邊。 */
export function panel(pen: Pen, color: string, d: string, pattern?: () => void, width = 6, edge = INK): void {
  pen.fill(color, d);
  if (pattern) {
    pen.ctx.save();
    pen.ctx.clip(new Path2D(d));
    pattern();
    pen.ctx.restore();
  }
  pen.line(edge, width, d);
}

/** 交錯排列的小圖案。 */
export function tile(
  box: readonly [number, number, number, number],
  dx: number,
  dy: number,
  draw: (x: number, y: number, row: number) => void,
): void {
  const [x0, y0, x1, y1] = box;
  let row = 0;
  for (let y = y0; y <= y1; y += dy) {
    for (let x = x0 + (row % 2 ? dx / 2 : 0); x <= x1; x += dx) {
      draw(x, y, row);
    }
    row += 1;
  }
}

/** 有金邊的飾帶，沿曲線等距放小圖案。 */
export function trim(pen: Pen, curve: Cubic, width: number, color: string, count: number, motif?: Motif, edge = GOLD): void {
  const d = bezier(curve);
  pen.ctx.save();
  pen.ctx.lineCap = 'butt';
  pen.line(INK, width + 8, d);
  pen.line(edge, width, d);
  pen.line(INK, width - 14, d);
  pen.line(color, width - 20, d);
  pen.ctx.restore();
  if (!motif) {
    return;
  }
  for (let i = 0; i < count; i += 1) {
    const { x, y, degrees } = pointAt(curve, (i + 0.5) / count);
    pen.at(x, y, degrees, 1, () => motif(i));
  }
}

/** 沿上下分界線的腰帶。 */
export function sash(pen: Pen, skew: number, width: number, color: string, count: number, motif: Motif, edge = GOLD): void {
  const over = 80;
  const slope = (2 * skew) / COURT_WIDTH;
  const y = (x: number) => MIDDLE + (x - COURT_WIDTH / 2) * slope;
  const x1 = COURT_WIDTH + over;
  const third = (x1 + over) / 3;
  trim(
    pen,
    [-over, y(-over), -over + third, y(-over + third), x1 - third, y(x1 - third), x1, y(x1)],
    width, color, count, motif, edge,
  );
}

/** 一綹頭髮：兩條曲線之間填色，再補髮絲。 */
export function lock(pen: Pen, color: string, a: Cubic, b: Cubic, strands: number, width = 5): void {
  pen.shape(color, `${bezier(a)}L${b[6]} ${b[7]}C${b[4]} ${b[5]} ${b[2]} ${b[3]} ${b[0]} ${b[1]}Z`, width + 1);
  for (let i = 1; i <= strands; i += 1) {
    const t = i / (strands + 1);
    pen.line(INK, width, bezier(a.map((v, k) => v + (b[k]! - v) * t) as unknown as Cubic));
  }
}

/** 髮尾的捲。 */
export function curl(pen: Pen, color: string, x: number, y: number, r: number, turn: 1 | -1 = 1): void {
  pen.dot(color, x, y, r, r, INK, 6);
  facing(pen.ctx, x, y, turn, () => {
    const k = r / 40;
    pen.ctx.scale(k, k);
    pen.line(INK, 5 / k, 'M-26 6C-26 -22 14 -30 22 -4C26 18 -8 26 -10 6C-10 -6 4 -8 6 2');
  });
}

/** 握拳的手，直的東西從 (0,0) 穿過；手腕在 turn 的反方向。 */
export function fist(pen: Pen, x: number, y: number, degrees: number, turn: 1 | -1, scale = 1): void {
  pen.at(x, y, degrees, scale, () =>
    facing(pen.ctx, 0, 0, turn, () => {
      pen.shape(PAPER, 'M-20 -56C-60 -60 -92 -44 -132 -34V44C-96 54 -60 62 -20 58Z', 5);
      [-42, -14, 14, 41].forEach((dy, i) =>
        pen.shape(PAPER, `M-30 ${dy - 14}H${16 + (i % 3) * 4}Q${32 + (i % 3) * 4} ${dy - 13} ${32 + (i % 3) * 4} ${dy}Q${32 + (i % 3) * 4} ${dy + 13} ${16 + (i % 3) * 4} ${dy + 14}H-30Q-40 ${dy} -30 ${dy - 14}Z`, 5),
      );
      pen.shape(PAPER, 'M-84 -34C-62 -66 -20 -84 12 -76C28 -70 22 -54 6 -54C-16 -52 -32 -44 -46 -22', 5);
      pen.line(INK, 4, 'M8 -72Q16 -66 10 -58');
    }),
  );
}

/** 張開的手，指尖朝上，手腕在下。 */
export function openHand(pen: Pen, x: number, y: number, degrees: number, turn: 1 | -1, scale = 1): void {
  pen.at(x, y, degrees, scale, () =>
    facing(pen.ctx, 0, 0, turn, () => {
      ([[-44, -58, -10], [-15, -76, -3], [14, -74, 3], [42, -56, 10]] as const).forEach(([fx, fy, tilt]) =>
        pen.at(fx, fy, tilt, 1, () => pen.shape(PAPER, 'M-14 60V-34Q-14 -50 0 -50Q14 -50 14 -34V60', 5)),
      );
      pen.shape(PAPER, 'M54 -4C70 -22 84 -34 96 -32C108 -26 98 -8 84 8C68 34 54 52 42 60', 5);
      pen.fill(PAPER, 'M-56 -14H56C62 24 46 56 34 72V104H-34V72C-50 52 -62 20 -56 -14Z');
      pen.line(INK, 5, 'M-58 -10C-62 20 -50 52 -34 72V104M34 104V72');
      pen.line(INK, 4, 'M-34 22C-10 4 20 6 36 22M-20 48Q4 32 26 44');
    }),
  );
}

/* ---------------------------------------------------------------- 臉 */

export interface FaceStyle {
  brow?: 'soft' | 'heavy';
  mouth?: 'small' | 'bow' | 'stern';
  /** 額頭兩側的輪廓線從哪裡開始；頭髮蓋不到時往下收。 */
  outlineTop?: 'crown' | 'temple';
}

/** 四分之三側臉，朝左；原點在兩眼之間偏下。 */
export function faceThreeQuarter(pen: Pen, { brow = 'soft', mouth = 'small', outlineTop = 'crown' }: FaceStyle = {}): void {
  pen.fill(PAPER, 'M-116 -132C-122 -80 -128 -30 -120 14C-114 66 -92 112 -42 142C-12 160 28 156 62 134C102 104 126 56 130 0V-132Z');
  pen.line(
    INK, 6,
    outlineTop === 'crown'
      ? 'M-116 -132C-122 -80 -128 -30 -120 14C-114 66 -92 112 -42 142C-12 160 28 156 62 134C102 104 126 56 130 0V-132'
      : 'M-123 -30C-123 -14 -122 0 -120 14C-114 66 -92 112 -42 142C-12 160 28 156 62 134C102 104 126 56 130 0V-30',
  );
  if (brow === 'heavy') {
    pen.line(NAVY, 10, 'M-104 -50C-80 -68 -50 -64 -34 -44M14 -48C40 -66 78 -62 106 -46');
  } else {
    pen.fill(NAVY, 'M-108 -46C-86 -70 -52 -72 -32 -48C-54 -60 -82 -60 -108 -46Z');
    pen.fill(NAVY, 'M12 -48C38 -76 80 -74 110 -46C82 -60 44 -62 12 -48Z');
  }
  // 眼睛：上眼皮、眼珠、下眼皮
  pen.fill(NAVY, 'M-108 -12C-88 -36 -52 -34 -34 -10C-52 4 -90 6 -108 -12Z');
  pen.dot(PAPER, -70, -10, 27, 11);
  pen.dot(EYE, -76, -12, 12, 11, NAVY, 4);
  pen.dot(NAVY, -76, -14, 5);
  pen.fill(NAVY, 'M16 -10C38 -36 80 -34 106 -12C84 6 38 6 16 -10Z');
  pen.dot(PAPER, 60, -10, 32, 12);
  pen.dot(EYE, 53, -12, 13, 12, NAVY, 4);
  pen.dot(NAVY, 53, -14, 5.5);
  pen.line(NAVY, 4, 'M-92 10Q-72 18 -54 12M36 14Q60 22 84 12');
  // 鼻子
  pen.line(NAVY, 5.5, 'M-32 -46C-22 -14 -40 22 -44 40C-46 54 -32 60 -22 56');
  pen.line(NAVY, 8, 'M-24 54C-14 48 -4 60 8 54');
  pen.line(NAVY, 5, 'M8 54C22 46 18 32 6 34');
  if (mouth === 'small') {
    pen.fill(NAVY, 'M-46 86Q-10 94 30 84V97Q10 98 -6 100Q-34 102 -46 86Z');
    pen.line(NAVY, 4.5, 'M-26 110Q-6 118 16 109');
  } else if (mouth === 'bow') {
    pen.fill(NAVY, 'M-42 90Q-26 76 -10 84Q6 76 26 89Q12 91 -8 98Q-28 92 -42 90Z');
    pen.line(NAVY, 5, 'M-28 104Q-8 118 14 103');
  } else {
    pen.fill(NAVY, 'M-46 90H30V103H-44Z');
    pen.line(NAVY, 4, 'M-24 111Q-8 117 12 111');
  }
}

/** 細八字鬍，接在四分之三側臉的鼻子下面。 */
export function moustache(pen: Pen, scale = 1): void {
  pen.at(-8, 72, 0, scale, () => {
    pen.line(NAVY, 12, 'M-10 2C-26 -2 -36 12 -54 6M10 2C28 -2 40 12 60 6');
    pen.line(NAVY, 6, 'M-54 6C-76 -2 -76 -24 -56 -24M60 6C86 0 84 -24 62 -24');
  });
}

/** 正側臉，朝左。 */
export function faceProfile(pen: Pen): void {
  const edge = 'M-94 -132L-86 -84L-124 0L-88 26L-92 48L-76 78L-68 120C-30 126 10 108 40 88C82 58 108 26 116 -20';
  pen.fill(PAPER, `${edge}V-132Z`);
  pen.line(INK, 6, edge);
  pen.fill(NAVY, 'M-80 -100C-40 -108 4 -94 28 -62C0 -82 -36 -92 -78 -88Z');
  pen.line(NAVY, 5, 'M-68 -76C-36 -90 2 -80 24 -54');
  pen.fill(NAVY, 'M-74 -76C-60 -60 -62 -48 -70 -36L-38 -28C-14 -42 8 -44 22 -38C0 -62 -36 -76 -74 -76Z');
  pen.dot(PAPER, -26, -49, 17, 11);
  pen.dot(NAVY, -27, -50, 6, 9);
  pen.line(NAVY, 3.5, 'M-46 -30Q-30 -16 -8 -14');
  pen.line(NAVY, 9, 'M-96 4C-80 2 -70 16 -58 12');
  pen.line(NAVY, 5, 'M-60 12C-46 6 -48 -12 -64 -15');
  pen.fill(NAVY, 'M-90 46L-44 54L-38 70L-58 62L-76 66L-80 80Z');
}

/* ---------------------------------------------------------------- 花紋 */

export function leaf(pen: Pen, x: number, y: number, scale: number, degrees: number): void {
  pen.at(x, y, degrees, scale, () =>
    pen.fill(PALE_GOLD, 'M-6 -16C6 -12 14 4 13 18C12 32 -6 34 -11 25C-10 17 2 14 1 4C1 -4 -4 -10 -6 -16Z'),
  );
}

export function ermine(pen: Pen, x: number, y: number, degrees: number, scale: number): void {
  pen.at(x, y, degrees, scale, () =>
    pen.fill(NAVY, 'M0 -34C4 -14 12 6 22 20L9 17L0 32L-9 17L-22 20C-12 6 -4 -14 0 -34Z'),
  );
}

export function trefoil(pen: Pen, x: number, y: number, r: number, degrees: number): void {
  pen.at(x, y, degrees, r / 14, () => {
    pen.dots(GOLD, [[0, -16], [-15, 6], [15, 6]], 13);
    pen.fill(GOLD, 'M-8 -8H8L6 28H-6Z');
  });
}

/** 百合花飾。 */
export function lily(pen: Pen, x: number, y: number, scale: number, degrees = 0, color = GOLD): void {
  pen.at(x, y, degrees, scale, () => {
    pen.fill(color, 'M0 -40C16 -20 16 0 6 14H-6C-16 0 -16 -20 0 -40Z');
    pen.fill(color, 'M-8 14C-12 -10 -34 -18 -38 0C-38 12 -26 14 -24 6C-18 6 -16 14 -12 18ZM8 14C12 -10 34 -18 38 0C38 12 26 14 24 6C18 6 16 14 12 18Z');
    pen.fill(color, 'M-18 18H18V26H-18ZM-7 26H7L0 44Z');
  });
}

export const LOZENGE = 'M0 -15L11 0L0 15L-11 0Z';

export const motifs = {
  pearl: (pen: Pen, r = 9, color = PAPER) => () => pen.dot(color, 0, 0, r),
  ring: (pen: Pen, color = GOLD) => () => pen.dot('', 0, 0, 10, 10, color, 6),
  lozenge: (pen: Pen, color = GOLD) => (i: number) =>
    i % 2 ? pen.dot(color, 0, 0, 6) : pen.at(0, 0, 90, 1, () => pen.fill(color, LOZENGE)),
  wave: (pen: Pen, color = GOLD) => (i: number) => {
    pen.line(color, 7, i % 2 ? 'M-20 0Q0 -22 20 0' : 'M-20 0Q0 22 20 0');
    pen.dot(color, 0, i % 2 ? 7 : -7, 5);
  },
  zigzag: (pen: Pen, color = GOLD) => () => pen.line(color, 7, 'M-16 11L0 -11L16 11'),
  rope: (pen: Pen, color = GOLD) => () => pen.line(color, 9, 'M-10 14C-2 6 2 -6 10 -14'),
};
