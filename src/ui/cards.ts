import Phaser from 'phaser';
import { CASINO_FONT } from '../config/game';
import {
  CARD_BACK_WHITE,
  cardBackPalette,
  cardBackTextureKey,
  type CardBackColor,
} from '../game/cardBack';
import {
  RANKS,
  RANK_LABEL,
  SUITS,
  isRed,
  type Card,
  type Rank,
  type Suit,
} from '../rules/cards';

export const CARD_TEX_WIDTH = 440;
export const CARD_TEX_HEIGHT = 616;
export const CARD_DISPLAY_WIDTH = 92;
export const CARD_DISPLAY_HEIGHT = 128;

export interface Pip {
  x: number;
  y: number;
  invert: boolean;
}

const PIP_LAYOUTS: Record<number, Pip[]> = {
  2: [
    { x: 0.5, y: 0.2, invert: false },
    { x: 0.5, y: 0.8, invert: true },
  ],
  3: [
    { x: 0.5, y: 0.2, invert: false },
    { x: 0.5, y: 0.5, invert: false },
    { x: 0.5, y: 0.8, invert: true },
  ],
  4: [
    { x: 0.3, y: 0.2, invert: false },
    { x: 0.7, y: 0.2, invert: false },
    { x: 0.3, y: 0.8, invert: true },
    { x: 0.7, y: 0.8, invert: true },
  ],
  5: [
    { x: 0.3, y: 0.2, invert: false },
    { x: 0.7, y: 0.2, invert: false },
    { x: 0.5, y: 0.5, invert: false },
    { x: 0.3, y: 0.8, invert: true },
    { x: 0.7, y: 0.8, invert: true },
  ],
  6: [
    { x: 0.3, y: 0.2, invert: false },
    { x: 0.7, y: 0.2, invert: false },
    { x: 0.3, y: 0.5, invert: false },
    { x: 0.7, y: 0.5, invert: false },
    { x: 0.3, y: 0.8, invert: true },
    { x: 0.7, y: 0.8, invert: true },
  ],
  7: [
    { x: 0.3, y: 0.2, invert: false },
    { x: 0.7, y: 0.2, invert: false },
    { x: 0.5, y: 0.35, invert: false },
    { x: 0.3, y: 0.5, invert: false },
    { x: 0.7, y: 0.5, invert: false },
    { x: 0.3, y: 0.8, invert: true },
    { x: 0.7, y: 0.8, invert: true },
  ],
  8: [
    { x: 0.3, y: 0.2, invert: false },
    { x: 0.7, y: 0.2, invert: false },
    { x: 0.5, y: 0.35, invert: false },
    { x: 0.3, y: 0.5, invert: false },
    { x: 0.7, y: 0.5, invert: false },
    { x: 0.5, y: 0.65, invert: true },
    { x: 0.3, y: 0.8, invert: true },
    { x: 0.7, y: 0.8, invert: true },
  ],
  9: [
    { x: 0.3, y: 0.18, invert: false },
    { x: 0.7, y: 0.18, invert: false },
    { x: 0.3, y: 0.38, invert: false },
    { x: 0.7, y: 0.38, invert: false },
    { x: 0.5, y: 0.5, invert: false },
    { x: 0.3, y: 0.62, invert: true },
    { x: 0.7, y: 0.62, invert: true },
    { x: 0.3, y: 0.82, invert: true },
    { x: 0.7, y: 0.82, invert: true },
  ],
  10: [
    { x: 0.3, y: 0.16, invert: false },
    { x: 0.7, y: 0.16, invert: false },
    { x: 0.5, y: 0.28, invert: false },
    { x: 0.3, y: 0.4, invert: false },
    { x: 0.7, y: 0.4, invert: false },
    { x: 0.3, y: 0.6, invert: true },
    { x: 0.7, y: 0.6, invert: true },
    { x: 0.5, y: 0.72, invert: true },
    { x: 0.3, y: 0.84, invert: true },
    { x: 0.7, y: 0.84, invert: true },
  ],
};

export function pipLayout(rank: Rank): Pip[] {
  return PIP_LAYOUTS[rank] ?? [];
}

export function cardTextureKey(card: Card): string {
  return `card-${card.rank}${card.suit}`;
}

export function ensureCardTextures(scene: Phaser.Scene): void {
  (['red', 'blue'] as CardBackColor[]).forEach((color) => {
    const key = cardBackTextureKey(color);
    if (!scene.textures.exists(key)) {
      scene.textures.addCanvas(key, drawCardBack(color));
    }
  });
  if (!scene.textures.exists('card-back')) {
    scene.textures.addCanvas('card-back', drawCardBack('red'));
  }
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      const key = cardTextureKey({ rank, suit });
      if (!scene.textures.exists(key)) {
        scene.textures.addCanvas(key, drawCardFace(rank, suit));
      }
    }
  }
}

export function drawCardFace(rank: Rank, suit: Suit): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_TEX_WIDTH;
  canvas.height = CARD_TEX_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  ctx.clearRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, 18, 12, CARD_TEX_WIDTH - 36, CARD_TEX_HEIGHT - 32, 28);
  ctx.fillStyle = '#fffdf8';
  ctx.fill();
  ctx.restore();

  roundRect(ctx, 18, 12, CARD_TEX_WIDTH - 36, CARD_TEX_HEIGHT - 32, 28);
  ctx.strokeStyle = '#d9d1c4';
  ctx.lineWidth = 3;
  ctx.stroke();

  const color = isRed(suit) ? '#c01818' : '#161616';
  drawIndex(ctx, rank, suit, color, false);
  drawIndex(ctx, rank, suit, color, true);

  if (rank >= 2 && rank <= 10) {
    drawPips(ctx, rank, suit, color);
  } else if (rank === 14) {
    drawAce(ctx, suit, color);
  } else {
    drawCourt(ctx, rank, suit, color);
  }
  return canvas;
}

/** 賭場牌背：白底、曲線菱格、格點白色小方塊。程式繪製，不使用照片。 */
export function drawCardBack(color: CardBackColor = 'red'): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_TEX_WIDTH;
  canvas.height = CARD_TEX_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  const insetX = 8;
  const insetY = 6;
  const width = CARD_TEX_WIDTH - insetX * 2;
  const height = CARD_TEX_HEIGHT - insetY * 2;
  const radius = 28;

  ctx.clearRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, insetX, insetY, width, height, radius);
  ctx.fillStyle = CARD_BACK_WHITE;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, insetX, insetY, width, height, radius);
  ctx.clip();
  ctx.fillStyle = CARD_BACK_WHITE;
  ctx.fillRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  drawCasinoLattice(ctx, insetX, insetY, width, height, color);
  ctx.restore();

  roundRect(ctx, insetX + 1, insetY + 1, width - 2, height - 2, radius - 1);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  return canvas;
}

function drawCasinoLattice(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  height: number,
  color: CardBackColor,
): void {
  const palette = cardBackPalette(color);
  const stepX = 36;
  const stepY = 30;
  ctx.fillStyle = CARD_BACK_WHITE;
  ctx.fillRect(left, top, width, height);

  ctx.strokeStyle = palette.fill;
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let row = -2; row < height / stepY + 3; row += 1) {
    for (let col = -2; col < width / stepX + 3; col += 1) {
      const cx = left + col * stepX + (row % 2 === 0 ? 0 : stepX / 2);
      const cy = top + row * stepY;
      drawWeaveCurves(ctx, cx, cy, stepX, stepY);
    }
  }

  ctx.strokeStyle = palette.weave;
  ctx.lineWidth = 2.2;
  for (let row = -2; row < height / stepY + 3; row += 1) {
    for (let col = -2; col < width / stepX + 3; col += 1) {
      const cx = left + col * stepX + (row % 2 === 0 ? 0 : stepX / 2);
      const cy = top + row * stepY;
      drawWeaveCurves(ctx, cx, cy, stepX, stepY);
    }
  }

  ctx.fillStyle = CARD_BACK_WHITE;
  for (let row = -2; row < height / stepY + 3; row += 1) {
    for (let col = -2; col < width / stepX + 3; col += 1) {
      const cx = left + col * stepX + (row % 2 === 0 ? 0 : stepX / 2);
      const cy = top + row * stepY;
      drawDiamond(ctx, cx, cy, 11.4, 13.6);
    }
  }

  ctx.fillStyle = '#ffffff';
  for (let row = -2; row < height / stepY + 3; row += 1) {
    for (let col = -2; col < width / stepX + 3; col += 1) {
      const cx = left + col * stepX + (row % 2 === 0 ? 0 : stepX / 2);
      const cy = top + row * stepY;
      const size = 6.2;
      ctx.fillRect(cx - size / 2, cy - stepY / 2 - size / 2, size, size);
    }
  }
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.lineTo(cx - halfW, cy);
  ctx.closePath();
  ctx.fill();
}

function drawWeaveCurves(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  stepX: number,
  stepY: number,
): void {
  const hx = stepX / 2;
  const hy = stepY / 2;
  ctx.beginPath();
  ctx.moveTo(cx - hx, cy);
  ctx.bezierCurveTo(cx - hx * 0.45, cy - hy * 0.85, cx + hx * 0.45, cy - hy * 0.85, cx + hx, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - hx, cy);
  ctx.bezierCurveTo(cx - hx * 0.45, cy + hy * 0.85, cx + hx * 0.45, cy + hy * 0.85, cx + hx, cy);
  ctx.stroke();
}

function drawIndex(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  color: string,
  inverted: boolean,
): void {
  ctx.save();
  if (inverted) {
    ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
    ctx.rotate(Math.PI);
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${rank === 10 ? 52 : 60}px ${CASINO_FONT}`;
  ctx.fillText(RANK_LABEL[rank], 62, 62);
  drawSuit(ctx, suit, 62, 118, 34, color, false);
  ctx.restore();
}

function drawPips(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  color: string,
): void {
  const left = 108;
  const top = 78;
  const width = 224;
  const height = 460;
  const size = rank >= 9 ? 46 : 52;
  for (const pip of pipLayout(rank)) {
    drawSuit(ctx, suit, left + pip.x * width, top + pip.y * height, size, color, pip.invert);
  }
}

function drawAce(ctx: CanvasRenderingContext2D, suit: Suit, color: string): void {
  if (suit === 's') {
    drawOrnateAceOfSpades(ctx);
    return;
  }
  drawSuit(ctx, suit, CARD_TEX_WIDTH / 2, CARD_TEX_HEIGHT / 2 + 6, 168, color, false);
}

function drawOrnateAceOfSpades(ctx: CanvasRenderingContext2D): void {
  const cx = CARD_TEX_WIDTH / 2;
  const cy = CARD_TEX_HEIGHT / 2 + 4;
  ctx.save();
  ctx.translate(cx, cy);
  drawSuitPath(ctx, 's', 210);
  ctx.fillStyle = '#141414';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#d4b36a';
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(0, -8, 62, 70, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f7f1de';
  ctx.fill();
  ctx.strokeStyle = '#d4b36a';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#1a120c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 28px ${CASINO_FONT}`;
  ctx.fillText('HB', 0, -18);
  ctx.font = `600 13px ${CASINO_FONT}`;
  ctx.fillText('POKER CLUB', 0, 12);

  ctx.strokeStyle = '#d4b36a';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const angle = (Math.PI * 2 * i) / 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 78, Math.sin(angle) * 86 - 8);
    ctx.lineTo(Math.cos(angle) * 96, Math.sin(angle) * 104 - 8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCourt(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  color: string,
): void {
  const frameX = 108;
  const frameY = 78;
  const frameW = 250;
  const frameH = 460;
  roundRect(ctx, frameX, frameY, frameW, frameH, 10);
  ctx.strokeStyle = '#2a2118';
  ctx.lineWidth = 4;
  ctx.stroke();
  roundRect(ctx, frameX + 8, frameY + 8, frameW - 16, frameH - 16, 8);
  ctx.strokeStyle = '#d4b36a';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawSuit(ctx, suit, 78, 214, 40, color, false);

  ctx.save();
  roundRect(ctx, frameX + 12, frameY + 12, frameW - 24, frameH - 24, 6);
  ctx.clip();
  ctx.fillStyle = '#f4efe4';
  ctx.fillRect(frameX, frameY, frameW, frameH);

  ctx.save();
  ctx.translate(CARD_TEX_WIDTH / 2, CARD_TEX_HEIGHT / 2);
  drawCourtFigure(ctx, rank, false);
  ctx.restore();

  ctx.save();
  ctx.translate(CARD_TEX_WIDTH / 2, CARD_TEX_HEIGHT / 2);
  ctx.rotate(Math.PI);
  drawCourtFigure(ctx, rank, true);
  ctx.restore();

  ctx.strokeStyle = '#c9b48a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(frameX + 16, CARD_TEX_HEIGHT / 2);
  ctx.lineTo(frameX + frameW - 16, CARD_TEX_HEIGHT / 2);
  ctx.stroke();
  ctx.restore();
}

function drawCourtFigure(ctx: CanvasRenderingContext2D, rank: Rank, _mirrored: boolean): void {
  const robe = rank === 11 ? '#b42318' : rank === 12 ? '#1f4f8a' : '#8a1d1d';
  const accent = rank === 11 ? '#d4a017' : rank === 12 ? '#d4b36a' : '#1f4f8a';
  const sleeve = rank === 13 ? '#1a1a1a' : '#d4a017';
  const hair = rank === 12 ? '#c9a227' : '#3a2a1c';

  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.ellipse(0, -128, rank === 12 ? 34 : 30, rank === 12 ? 36 : 28, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f0d2b0';
  ctx.beginPath();
  ctx.ellipse(0, -118, 26, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  if (rank === 11) {
    ctx.fillStyle = '#d4a017';
    ctx.beginPath();
    ctx.moveTo(-28, -136);
    ctx.quadraticCurveTo(0, -178, 28, -136);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b42318';
    ctx.fillRect(-30, -140, 60, 10);
    ctx.fillStyle = '#1f4f8a';
    ctx.beginPath();
    ctx.arc(0, -168, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#d4b36a';
    ctx.beginPath();
    ctx.moveTo(-32, -140);
    ctx.lineTo(-22, -170);
    ctx.lineTo(-8, -148);
    ctx.lineTo(0, -180);
    ctx.lineTo(8, -148);
    ctx.lineTo(22, -170);
    ctx.lineTo(32, -140);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b42318';
    ctx.fillRect(-7, -154, 14, 8);
    ctx.fillStyle = '#1f4f8a';
    ctx.beginPath();
    ctx.arc(-22, -168, 4, 0, Math.PI * 2);
    ctx.arc(22, -168, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(-9, -120, 2.6, 0, Math.PI * 2);
  ctx.arc(9, -120, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -116);
  ctx.lineTo(0, -108);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -104, 6, 0.15, Math.PI - 0.15);
  ctx.stroke();

  if (rank === 13) {
    ctx.fillStyle = '#2a2118';
    ctx.beginPath();
    ctx.moveTo(-18, -108);
    ctx.quadraticCurveTo(0, -86, 18, -108);
    ctx.lineTo(14, -100);
    ctx.quadraticCurveTo(0, -92, -14, -100);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#f4efe4';
  ctx.beginPath();
  ctx.moveTo(-16, -90);
  ctx.lineTo(16, -90);
  ctx.lineTo(10, -78);
  ctx.lineTo(-10, -78);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(-42, -86);
  ctx.lineTo(42, -86);
  ctx.lineTo(54, -10);
  ctx.lineTo(-54, -10);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.fillRect(-9, -86, 18, 76);
  ctx.fillStyle = '#d4a017';
  ctx.fillRect(-42, -86, 84, 8);

  ctx.fillStyle = sleeve;
  ctx.beginPath();
  ctx.ellipse(-50, -50, 15, 26, 0.35, 0, Math.PI * 2);
  ctx.ellipse(50, -50, 15, 26, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f0d2b0';
  ctx.beginPath();
  ctx.arc(-56, -24, 8, 0, Math.PI * 2);
  ctx.arc(56, -24, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(60, -72);
  ctx.lineTo(76, -20);
  ctx.stroke();
  ctx.fillStyle = rank === 12 ? '#b42318' : '#d4b36a';
  ctx.beginPath();
  ctx.arc(60, -76, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawSuit(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  x: number,
  y: number,
  size: number,
  color: string,
  invert: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  if (invert) {
    ctx.rotate(Math.PI);
  }
  ctx.fillStyle = color;
  drawSuitPath(ctx, suit, size);
  ctx.fill();
  ctx.restore();
}

function drawSuitPath(ctx: CanvasRenderingContext2D, suit: Suit, size: number): void {
  const s = size / 100;
  ctx.beginPath();
  if (suit === 'h') {
    ctx.moveTo(0, 38 * s);
    ctx.bezierCurveTo(-52 * s, 4 * s, -46 * s, -42 * s, 0, -18 * s);
    ctx.bezierCurveTo(46 * s, -42 * s, 52 * s, 4 * s, 0, 38 * s);
  } else if (suit === 'd') {
    ctx.moveTo(0, -48 * s);
    ctx.lineTo(34 * s, 0);
    ctx.lineTo(0, 48 * s);
    ctx.lineTo(-34 * s, 0);
    ctx.closePath();
  } else if (suit === 's') {
    ctx.moveTo(0, -46 * s);
    ctx.bezierCurveTo(50 * s, -8 * s, 48 * s, 28 * s, 0, 18 * s);
    ctx.bezierCurveTo(-48 * s, 28 * s, -50 * s, -8 * s, 0, -46 * s);
    ctx.moveTo(-10 * s, 16 * s);
    ctx.lineTo(10 * s, 16 * s);
    ctx.lineTo(16 * s, 46 * s);
    ctx.lineTo(-16 * s, 46 * s);
    ctx.closePath();
  } else {
    ctx.arc(0, -22 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(-20 * s, 8 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(20 * s, 8 * s, 18 * s, 0, Math.PI * 2);
    ctx.moveTo(-8 * s, 16 * s);
    ctx.lineTo(8 * s, 16 * s);
    ctx.lineTo(14 * s, 46 * s);
    ctx.lineTo(-14 * s, 46 * s);
    ctx.closePath();
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}
