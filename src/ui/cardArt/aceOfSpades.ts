/** 黑桃 A：華麗大黑桃、花葉環與緞帶。只放自家「HB POKER CLUB」，沒有其他商標。座標為牌寬 750。 */
import { CARD_BLACK, PAPER, Pen, SUIT_SHAPES, drawSuit, pathOf, type Ctx } from './pen';

const CX = 372;

export function drawAceOfSpades(ctx: Ctx): void {
  const pen = new Pen(ctx);
  [1, -1].forEach((side) => {
    ctx.save();
    ctx.translate(CX, 0);
    ctx.scale(side, 1);
    wreath(pen);
    ctx.restore();
  });
  bigSpade(ctx);
  emblem(ctx);
  ribbon(pen);
  arcText(ctx, 'HB POKER CLUB', 40);
  ctx.fillStyle = CARD_BLACK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 96px Rye, Georgia, serif';
  ctx.fillText('HB', CX, 138);
}

/** 大黑桃：黑心、白圈、外黑框，外圈連梗部一起包住。 */
function bigSpade(ctx: Ctx): void {
  const shape = SUIT_SHAPES.s;
  const path = pathOf(shape.d);
  ctx.save();
  ctx.translate(CX, 446);
  ctx.scale(1.2, 1.17);
  ctx.translate(-shape.cx, -shape.cy);
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 6;
  ctx.strokeStyle = CARD_BLACK;
  ctx.lineWidth = 48;
  ctx.stroke(path);
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 36;
  ctx.stroke(path);
  ctx.fillStyle = CARD_BLACK;
  ctx.fill(path);
  ctx.restore();
}

/** 大黑桃裡的籌碼圖案。 */
function emblem(ctx: Ctx): void {
  const y = 458;
  ctx.save();
  ctx.translate(CX, y);
  for (let i = 0; i < 28; i += 1) {
    ctx.save();
    ctx.rotate((i / 28) * Math.PI * 2);
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.ellipse(0, -(98 + (i % 2) * 9), 2.6, 6.5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.arc(0, 0, 80, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CARD_BLACK;
  for (let i = 0; i < 8; i += 1) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2);
    ctx.fillRect(-11, -80, 22, 19);
    ctx.restore();
  }
  ctx.strokeStyle = CARD_BLACK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 57, 0, Math.PI * 2);
  ctx.stroke();
  const suits = ['s', 'h', 'c', 'd'] as const;
  suits.forEach((suit, i) => {
    const angle = (i / 4) * Math.PI * 2 - Math.PI / 2;
    drawSuit(ctx, suit, Math.cos(angle) * 31, Math.sin(angle) * 31, 32, CARD_BLACK);
  });
  ctx.restore();
}

function wreath(pen: Pen): void {
  const leaves: ReadonlyArray<readonly [number, number, number, number]> = [
    [52, 268, 22, 1.25], [96, 262, 52, 1.35], [140, 318, 84, 1.2], [150, 300, 40, 1.2], [176, 372, 62, 1.3],
    [186, 420, 98, 1.3], [208, 452, 66, 1.3], [226, 520, 100, 1.3], [232, 498, 62, 1.25], [232, 590, 118, 1.35],
    [244, 560, 84, 1.25], [232, 650, 140, 1.3], [206, 700, 152, 1.25], [150, 726, 166, 1.2], [92, 744, 186, 1.05],
  ];
  leaves.forEach(([x, y, degrees, scale]) =>
    pen.at(x, y, degrees, scale, () => {
      pen.shape(PAPER, 'M0 10C-14 2 -20 -6 -17 -14L-24 -18C-16 -24 -15 -30 -15 -36L-20 -42C-10 -46 -4 -56 0 -70C4 -56 10 -46 20 -42L15 -36C15 -30 16 -24 24 -18L17 -14C20 -6 14 2 0 10Z', 3.8, CARD_BLACK);
      pen.line(CARD_BLACK, 2.8, 'M0 8V-56M0 -6L-11 -15M0 -6L11 -15M0 -22L-10 -31M0 -22L10 -31M0 -38L-7 -45M0 -38L7 -45');
    }),
  );
  const flowers: ReadonlyArray<readonly [number, number, number]> = [
    [92, 300, 1.2], [150, 366, 0.95], [184, 440, 1.2], [214, 536, 1.35], [122, 262, 0.72],
  ];
  flowers.forEach(([x, y, scale], index) => pen.at(x, y, index * 23, scale, () => flower(pen)));
}

function flower(pen: Pen): void {
  for (let i = 0; i < 5; i += 1) {
    pen.at(0, 0, i * 72, 1, () => {
      pen.shape(PAPER, 'M0 -4C-20 -14 -22 -36 -8 -40C-4 -42 -2 -38 0 -36C2 -38 4 -42 8 -40C22 -36 20 -14 0 -4Z', 4, CARD_BLACK);
      pen.line(CARD_BLACK, 2.8, 'M0 -10V-27M-5 -12L-9 -25M5 -12L9 -25');
    });
  }
  pen.dot(CARD_BLACK, 0, 0, 9);
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    pen.dot(PAPER, Math.cos(angle) * 5, Math.sin(angle) * 5, 1.5);
  }
}

function ribbon(pen: Pen): void {
  const { ctx } = pen;
  // 緞帶往後折的兩端
  [1, -1].forEach((side) => {
    ctx.save();
    ctx.translate(CX, 0);
    ctx.scale(side, 1);
    pen.shape(PAPER, 'M150 712L92 648L176 616L214 640Z', 4, CARD_BLACK);
    ['M112 650L164 700', 'M126 644L176 690', 'M140 638L186 680', 'M154 632L196 670', 'M168 626L204 660'].forEach((d) =>
      pen.line(CARD_BLACK, 3, d),
    );
    ctx.restore();
  });
  const band = pathOf('M108 616Q168 764 372 766Q576 764 636 616L652 584L610 590Q556 712 372 712Q188 712 134 590L92 584Z');
  ctx.fillStyle = CARD_BLACK;
  ctx.fill(band);
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 5;
  ctx.stroke(band);
  ctx.strokeStyle = CARD_BLACK;
  ctx.lineWidth = 2.5;
  ctx.stroke(band);
}

/** 沿緞帶中線排字。 */
function arcText(ctx: Ctx, text: string, size: number): void {
  const half: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= 60; i += 1) {
    const t = i / 60;
    const u = 1 - t;
    half.push({
      x: u * u * 121 + 2 * u * t * 178 + t * t * CX,
      y: u * u * 603 + 2 * u * t * 738 + t * t * 739,
    });
  }
  const points = [...half, ...half.slice(0, -1).reverse().map(({ x, y }) => ({ x: CX * 2 - x, y }))];
  const lengths = [0];
  for (let i = 1; i < points.length; i += 1) {
    lengths.push(lengths[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y));
  }
  const total = lengths[lengths.length - 1]!;

  ctx.save();
  ctx.font = `700 ${size}px "Liberation Sans", Arial, sans-serif`;
  ctx.fillStyle = PAPER;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [...text].forEach((char, index) => {
    const target = total * (0.09 + (0.82 * index) / (text.length - 1));
    const i = Math.max(1, lengths.findIndex((length) => length >= target));
    const from = points[i - 1]!;
    const to = points[i]!;
    ctx.save();
    ctx.translate(to.x, to.y);
    ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x));
    ctx.fillText(char, 0, 1);
    ctx.restore();
  });
  ctx.restore();
}
