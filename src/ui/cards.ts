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

/** 標準撲克牌 63×88mm，寬:高 = 2.5:3.5。 */
export const CARD_ASPECT = 2.5 / 3.5;
export const CARD_TEX_WIDTH = 500;
export const CARD_TEX_HEIGHT = 700;
export const CARD_DISPLAY_HEIGHT = 126;
export const CARD_DISPLAY_WIDTH = CARD_DISPLAY_HEIGHT * CARD_ASPECT;

/** 牌面紅色，取自實拍牌的紅心與方塊。 */
export const CARD_RED = '#d0122d';
export const CARD_BLACK = '#141414';

/** 角標佔牌面的範圍。 */
export const INDEX_CORNER = {
  width: 0.2,
  height: 0.23,
};

export interface Pip {
  x: number;
  y: number;
  invert: boolean;
}

const PIP_LAYOUTS: Record<number, Pip[]> = {
  2: [
    { x: 0.5, y: 0.24, invert: false },
    { x: 0.5, y: 0.76, invert: true },
  ],
  3: [
    { x: 0.5, y: 0.24, invert: false },
    { x: 0.5, y: 0.5, invert: false },
    { x: 0.5, y: 0.76, invert: true },
  ],
  4: [
    { x: 0.33, y: 0.24, invert: false },
    { x: 0.67, y: 0.24, invert: false },
    { x: 0.33, y: 0.76, invert: true },
    { x: 0.67, y: 0.76, invert: true },
  ],
  5: [
    { x: 0.33, y: 0.24, invert: false },
    { x: 0.67, y: 0.24, invert: false },
    { x: 0.5, y: 0.5, invert: false },
    { x: 0.33, y: 0.76, invert: true },
    { x: 0.67, y: 0.76, invert: true },
  ],
  6: [
    { x: 0.33, y: 0.24, invert: false },
    { x: 0.67, y: 0.24, invert: false },
    { x: 0.33, y: 0.5, invert: false },
    { x: 0.67, y: 0.5, invert: false },
    { x: 0.33, y: 0.76, invert: true },
    { x: 0.67, y: 0.76, invert: true },
  ],
  7: [
    { x: 0.33, y: 0.22, invert: false },
    { x: 0.67, y: 0.22, invert: false },
    { x: 0.5, y: 0.36, invert: false },
    { x: 0.33, y: 0.5, invert: false },
    { x: 0.67, y: 0.5, invert: false },
    { x: 0.33, y: 0.78, invert: true },
    { x: 0.67, y: 0.78, invert: true },
  ],
  8: [
    { x: 0.33, y: 0.22, invert: false },
    { x: 0.67, y: 0.22, invert: false },
    { x: 0.5, y: 0.36, invert: false },
    { x: 0.33, y: 0.5, invert: false },
    { x: 0.67, y: 0.5, invert: false },
    { x: 0.5, y: 0.64, invert: true },
    { x: 0.33, y: 0.78, invert: true },
    { x: 0.67, y: 0.78, invert: true },
  ],
  9: [
    { x: 0.33, y: 0.2, invert: false },
    { x: 0.67, y: 0.2, invert: false },
    { x: 0.33, y: 0.4, invert: false },
    { x: 0.67, y: 0.4, invert: false },
    { x: 0.5, y: 0.5, invert: false },
    { x: 0.33, y: 0.6, invert: true },
    { x: 0.67, y: 0.6, invert: true },
    { x: 0.33, y: 0.8, invert: true },
    { x: 0.67, y: 0.8, invert: true },
  ],
  10: [
    { x: 0.34, y: 0.22, invert: false },
    { x: 0.66, y: 0.22, invert: false },
    { x: 0.5, y: 0.32, invert: false },
    { x: 0.34, y: 0.42, invert: false },
    { x: 0.66, y: 0.42, invert: false },
    { x: 0.34, y: 0.58, invert: true },
    { x: 0.66, y: 0.58, invert: true },
    { x: 0.5, y: 0.68, invert: true },
    { x: 0.34, y: 0.78, invert: true },
    { x: 0.66, y: 0.78, invert: true },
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
  roundRect(ctx, 2, 2, CARD_TEX_WIDTH - 4, CARD_TEX_HEIGHT - 4, 28);
  ctx.fillStyle = '#fffefb';
  ctx.fill();
  ctx.strokeStyle = '#d5d0c8';
  ctx.lineWidth = 3;
  ctx.stroke();

  const color = isRed(suit) ? CARD_RED : CARD_BLACK;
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

  const insetX = 2;
  const insetY = 2;
  const width = CARD_TEX_WIDTH - insetX * 2;
  const height = CARD_TEX_HEIGHT - insetY * 2;
  const radius = 28;

  ctx.clearRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  roundRect(ctx, insetX, insetY, width, height, radius);
  ctx.fillStyle = CARD_BACK_WHITE;
  ctx.fill();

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
  const ten = rank === 10;
  ctx.font = `700 ${ten ? 62 : 78}px "Noto Serif", ${CASINO_FONT}`;
  ctx.fillText(RANK_LABEL[rank], ten ? 54 : 50, 58);
  drawSuit(ctx, suit, ten ? 54 : 50, 122, ten ? 34 : 40, color, false);
  ctx.restore();
}

function drawPips(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  color: string,
): void {
  const size = rank >= 9 ? 70 : rank >= 6 ? 76 : 84;
  for (const pip of pipLayout(rank)) {
    drawSuit(ctx, suit, pip.x * CARD_TEX_WIDTH, pip.y * CARD_TEX_HEIGHT, size, color, pip.invert);
  }
}

function drawAce(ctx: CanvasRenderingContext2D, suit: Suit, color: string): void {
  if (suit === 's') {
    drawOrnateAceOfSpades(ctx);
    return;
  }
  drawSuit(ctx, suit, CARD_TEX_WIDTH / 2, CARD_TEX_HEIGHT / 2 + 8, 210, color, false);
}

function drawOrnateAceOfSpades(ctx: CanvasRenderingContext2D): void {
  const cx = CARD_TEX_WIDTH / 2;
  const cy = CARD_TEX_HEIGHT / 2 - 6;
  ctx.save();
  ctx.translate(cx, cy);
  drawSuitPath(ctx, 's', 268);
  ctx.fillStyle = CARD_BLACK;
  ctx.fill();

  ctx.save();
  drawSuitPath(ctx, 's', 268);
  ctx.clip();
  ctx.strokeStyle = '#f3efe6';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i += 1) {
    const y = -86 + i * 14;
    ctx.beginPath();
    ctx.moveTo(-52, y);
    ctx.bezierCurveTo(-20, y - 12, 20, y + 12, 52, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -70);
  ctx.bezierCurveTo(22, -36, 22, 4, 0, 28);
  ctx.bezierCurveTo(-22, 4, -22, -36, 0, -70);
  ctx.strokeStyle = '#f3efe6';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -18, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#f3efe6';
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = CARD_BLACK;
  ctx.lineWidth = 4;
  drawSuitPath(ctx, 's', 268);
  ctx.stroke();

  ctx.fillStyle = CARD_BLACK;
  ctx.beginPath();
  ctx.moveTo(-16, 78);
  ctx.quadraticCurveTo(0, 62, 16, 78);
  ctx.lineTo(28, 128);
  ctx.lineTo(-28, 128);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCourt(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  color: string,
): void {
  const frameX = 92;
  const frameY = 78;
  const frameW = 316;
  const frameH = 544;
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 3;
  ctx.strokeRect(frameX, frameY, frameW, frameH);

  drawSuit(ctx, suit, 58, 248, 36, color, false);
  drawSuit(ctx, suit, CARD_TEX_WIDTH - 58, CARD_TEX_HEIGHT - 248, 36, color, true);

  ctx.save();
  ctx.beginPath();
  ctx.rect(frameX + 3, frameY + 3, frameW - 6, frameH - 6);
  ctx.clip();
  ctx.fillStyle = '#fffefb';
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

  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(frameX + 8, CARD_TEX_HEIGHT / 2);
  ctx.lineTo(frameX + frameW - 8, CARD_TEX_HEIGHT / 2);
  ctx.stroke();
  ctx.restore();
}

function drawCourtFigure(ctx: CanvasRenderingContext2D, rank: Rank, _mirrored: boolean): void {
  const robe = rank === 11 ? CARD_RED : rank === 12 ? '#1d4f9a' : '#b42318';
  const accent = rank === 11 ? '#e0b423' : rank === 12 ? '#e0b423' : '#1d4f9a';
  const sleeve = rank === 12 ? '#f0d36a' : '#f2c14a';
  const hair = rank === 12 ? '#d4a017' : '#2c2118';

  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.ellipse(0, -148, rank === 12 ? 38 : 34, rank === 12 ? 40 : 32, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f3d2b0';
  ctx.beginPath();
  ctx.ellipse(rank === 11 ? 4 : 0, -136, 28, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rank === 12 ? '#c45c6a' : '#d9897a';
  ctx.beginPath();
  ctx.ellipse(-10, -128, 5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(14, -128, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  if (rank === 11) {
    ctx.fillStyle = '#e0b423';
    ctx.beginPath();
    ctx.moveTo(-30, -154);
    ctx.quadraticCurveTo(2, -198, 34, -154);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = CARD_RED;
    ctx.fillRect(-32, -158, 66, 12);
    ctx.fillStyle = '#1d4f9a';
    ctx.beginPath();
    ctx.arc(2, -188, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#e0b423';
    ctx.beginPath();
    ctx.moveTo(-36, -158);
    ctx.lineTo(-24, -196);
    ctx.lineTo(-8, -168);
    ctx.lineTo(0, -206);
    ctx.lineTo(8, -168);
    ctx.lineTo(24, -196);
    ctx.lineTo(36, -158);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = CARD_RED;
    ctx.fillRect(-8, -176, 16, 10);
    ctx.fillStyle = '#1d4f9a';
    ctx.beginPath();
    ctx.arc(-24, -194, 5, 0, Math.PI * 2);
    ctx.arc(24, -194, 5, 0, Math.PI * 2);
    ctx.arc(0, -206, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(-8, -138, 2.8, 0, Math.PI * 2);
  ctx.arc(10, -138, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(2, -134);
  ctx.lineTo(2, -124);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(2, -120, 7, 0.15, Math.PI - 0.15);
  ctx.stroke();

  if (rank === 13) {
    ctx.fillStyle = '#2a2118';
    ctx.beginPath();
    ctx.moveTo(-20, -124);
    ctx.quadraticCurveTo(0, -98, 20, -124);
    ctx.lineTo(16, -114);
    ctx.quadraticCurveTo(0, -104, -16, -114);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#fffefb';
  ctx.beginPath();
  ctx.moveTo(-18, -104);
  ctx.lineTo(18, -104);
  ctx.lineTo(12, -90);
  ctx.lineTo(-12, -90);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(-48, -98);
  ctx.lineTo(48, -98);
  ctx.lineTo(62, -8);
  ctx.lineTo(-62, -8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.fillRect(-10, -98, 20, 90);
  ctx.fillStyle = '#e0b423';
  ctx.fillRect(-48, -98, 96, 10);
  ctx.fillStyle = '#1d4f9a';
  ctx.fillRect(-48, -78, 96, 8);

  ctx.fillStyle = sleeve;
  ctx.beginPath();
  ctx.ellipse(-58, -58, 16, 30, 0.4, 0, Math.PI * 2);
  ctx.ellipse(58, -58, 16, 30, -0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f3d2b0';
  ctx.beginPath();
  ctx.arc(-64, -28, 9, 0, Math.PI * 2);
  ctx.arc(64, -28, 9, 0, Math.PI * 2);
  ctx.fill();

  if (rank === 12) {
    ctx.strokeStyle = '#2f7a3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(64, -28);
    ctx.quadraticCurveTo(78, -70, 70, -108);
    ctx.stroke();
    ctx.fillStyle = CARD_RED;
    ctx.beginPath();
    ctx.arc(70, -114, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0b423';
    ctx.beginPath();
    ctx.arc(70, -114, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (rank === 13) {
    ctx.strokeStyle = '#d9dde3';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(70, -150);
    ctx.lineTo(78, -8);
    ctx.stroke();
    ctx.fillStyle = '#e0b423';
    ctx.fillRect(62, -36, 24, 8);
  } else {
    ctx.strokeStyle = '#6b4a28';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(72, -168);
    ctx.lineTo(78, -8);
    ctx.stroke();
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath();
    ctx.moveTo(72, -168);
    ctx.lineTo(86, -148);
    ctx.lineTo(64, -142);
    ctx.closePath();
    ctx.fill();
  }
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
    ctx.moveTo(0, 42 * s);
    ctx.bezierCurveTo(-58 * s, 2 * s, -50 * s, -46 * s, 0, -16 * s);
    ctx.bezierCurveTo(50 * s, -46 * s, 58 * s, 2 * s, 0, 42 * s);
  } else if (suit === 'd') {
    ctx.moveTo(0, -52 * s);
    ctx.lineTo(32 * s, 0);
    ctx.lineTo(0, 52 * s);
    ctx.lineTo(-32 * s, 0);
    ctx.closePath();
  } else if (suit === 's') {
    ctx.moveTo(0, -50 * s);
    ctx.bezierCurveTo(54 * s, -10 * s, 50 * s, 30 * s, 0, 16 * s);
    ctx.bezierCurveTo(-50 * s, 30 * s, -54 * s, -10 * s, 0, -50 * s);
    ctx.moveTo(-11 * s, 14 * s);
    ctx.lineTo(11 * s, 14 * s);
    ctx.lineTo(18 * s, 50 * s);
    ctx.quadraticCurveTo(0, 42 * s, -18 * s, 50 * s);
    ctx.closePath();
  } else {
    ctx.moveTo(0, -8 * s);
    ctx.arc(0, -24 * s, 17 * s, 0.15, Math.PI - 0.15);
    ctx.arc(-22 * s, 6 * s, 17 * s, Math.PI * 0.85, Math.PI * 2.05);
    ctx.arc(22 * s, 6 * s, 17 * s, Math.PI * 0.95, Math.PI * 0.15);
    ctx.closePath();
    ctx.moveTo(-9 * s, 14 * s);
    ctx.lineTo(9 * s, 14 * s);
    ctx.lineTo(16 * s, 50 * s);
    ctx.quadraticCurveTo(0, 42 * s, -16 * s, 50 * s);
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
