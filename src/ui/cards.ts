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
    { x: 0.32, y: 0.2, invert: false },
    { x: 0.68, y: 0.2, invert: false },
    { x: 0.5, y: 0.34, invert: false },
    { x: 0.32, y: 0.48, invert: false },
    { x: 0.68, y: 0.48, invert: false },
    { x: 0.32, y: 0.78, invert: true },
    { x: 0.68, y: 0.78, invert: true },
  ],
  8: [
    { x: 0.32, y: 0.2, invert: false },
    { x: 0.68, y: 0.2, invert: false },
    { x: 0.5, y: 0.34, invert: false },
    { x: 0.32, y: 0.5, invert: false },
    { x: 0.68, y: 0.5, invert: false },
    { x: 0.5, y: 0.66, invert: true },
    { x: 0.32, y: 0.8, invert: true },
    { x: 0.68, y: 0.8, invert: true },
  ],
  9: [
    { x: 0.32, y: 0.2, invert: false },
    { x: 0.68, y: 0.2, invert: false },
    { x: 0.32, y: 0.38, invert: false },
    { x: 0.68, y: 0.38, invert: false },
    { x: 0.5, y: 0.5, invert: false },
    { x: 0.32, y: 0.62, invert: true },
    { x: 0.68, y: 0.62, invert: true },
    { x: 0.32, y: 0.8, invert: true },
    { x: 0.68, y: 0.8, invert: true },
  ],
  10: [
    { x: 0.32, y: 0.18, invert: false },
    { x: 0.68, y: 0.18, invert: false },
    { x: 0.5, y: 0.3, invert: false },
    { x: 0.32, y: 0.4, invert: false },
    { x: 0.68, y: 0.4, invert: false },
    { x: 0.32, y: 0.6, invert: true },
    { x: 0.68, y: 0.6, invert: true },
    { x: 0.5, y: 0.7, invert: true },
    { x: 0.32, y: 0.82, invert: true },
    { x: 0.68, y: 0.82, invert: true },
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
  const size = rank >= 9 ? 92 : rank >= 6 ? 100 : 112;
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
  const coat = rank === 11 ? CARD_RED : rank === 12 ? '#1c4f9c' : CARD_RED;
  const panel = rank === 12 ? '#f0d36a' : '#1c4f9c';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2;

  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-58, -92);
  ctx.lineTo(50, -96);
  ctx.lineTo(68, -8);
  ctx.lineTo(-70, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = rank === 12 ? '#f0d36a' : '#1c4f9c';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-48 + i * 8, -78);
    ctx.lineTo(-28 + i * 10, -12);
    ctx.stroke();
  }
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2;

  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(-16, -92);
  ctx.lineTo(14, -94);
  ctx.lineTo(18, -8);
  ctx.lineTo(-20, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f0d36a';
  ctx.fillRect(-58, -92, 118, 12);
  ctx.strokeRect(-58, -92, 118, 12);
  ctx.fillStyle = '#1a1a1a';
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(-46 + i * 22, -78, 8, 8);
  }

  ctx.fillStyle = '#f4d7b8';
  ctx.beginPath();
  ctx.moveTo(-18, -152);
  ctx.quadraticCurveTo(-24, -128, -16, -108);
  ctx.lineTo(4, -98);
  ctx.lineTo(20, -108);
  ctx.quadraticCurveTo(28, -128, 18, -152);
  ctx.quadraticCurveTo(2, -166, -18, -152);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = rank === 12 ? '#e0b423' : '#3a2a1c';
  ctx.beginPath();
  ctx.moveTo(-26, -148);
  ctx.quadraticCurveTo(-8, -176, 24, -156);
  ctx.quadraticCurveTo(10, -150, -4, -146);
  ctx.quadraticCurveTo(-16, -142, -26, -148);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fffefb';
  ctx.beginPath();
  ctx.ellipse(-4, -134, 5, 3.2, 0, 0, Math.PI * 2);
  ctx.ellipse(12, -134, 5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(-3, -134, 1.6, 0, Math.PI * 2);
  ctx.arc(13, -134, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, -140);
  ctx.lineTo(0, -141);
  ctx.moveTo(7, -141);
  ctx.lineTo(18, -140);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(5, -130);
  ctx.lineTo(7, -120);
  ctx.lineTo(1, -118);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2, -112);
  ctx.quadraticCurveTo(7, -108, 15, -112);
  ctx.stroke();

  if (rank === 13) {
    ctx.fillStyle = '#2a2118';
    ctx.beginPath();
    ctx.moveTo(-16, -118);
    ctx.quadraticCurveTo(4, -96, 22, -116);
    ctx.lineTo(16, -108);
    ctx.quadraticCurveTo(4, -100, -12, -110);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#fffefb';
  ctx.beginPath();
  ctx.moveTo(-20, -100);
  ctx.lineTo(22, -102);
  ctx.lineTo(16, -88);
  ctx.lineTo(-14, -86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (rank === 11) {
    ctx.fillStyle = '#1c4f9c';
    ctx.beginPath();
    ctx.moveTo(-34, -158);
    ctx.lineTo(8, -176);
    ctx.lineTo(30, -150);
    ctx.lineTo(-28, -146);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = CARD_RED;
    ctx.fillRect(-30, -156, 56, 8);
  } else {
    ctx.fillStyle = '#e0b423';
    ctx.beginPath();
    ctx.moveTo(-30, -158);
    ctx.lineTo(-18, -196);
    ctx.lineTo(-4, -168);
    ctx.lineTo(8, -204);
    ctx.lineTo(18, -168);
    ctx.lineTo(32, -192);
    ctx.lineTo(28, -156);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = CARD_RED;
    ctx.fillRect(-6, -176, 12, 8);
    ctx.fillStyle = '#1c4f9c';
    ctx.beginPath();
    ctx.arc(-18, -194, 4, 0, Math.PI * 2);
    ctx.arc(8, -202, 4, 0, Math.PI * 2);
    ctx.arc(30, -190, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#f0d36a';
  ctx.beginPath();
  ctx.ellipse(-62, -58, 14, 28, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(58, -62, 14, 28, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f4d7b8';
  ctx.beginPath();
  ctx.ellipse(-70, -30, 9, 8, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(66, -32, 9, 8, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (rank === 12) {
    ctx.strokeStyle = '#2f7a3a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(66, -32);
    ctx.quadraticCurveTo(84, -78, 74, -118);
    ctx.stroke();
    ctx.fillStyle = CARD_RED;
    ctx.beginPath();
    ctx.arc(74, -126, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#e0b423';
    ctx.beginPath();
    ctx.arc(74, -126, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (rank === 13) {
    ctx.strokeStyle = '#c5ccd4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(78, -168);
    ctx.lineTo(84, -10);
    ctx.stroke();
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#e0b423';
    ctx.fillRect(68, -42, 28, 8);
    ctx.strokeRect(68, -42, 28, 8);
  } else {
    ctx.strokeStyle = '#6b4a28';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(74, -188);
    ctx.lineTo(80, -10);
    ctx.stroke();
    ctx.fillStyle = '#d5dbe2';
    ctx.beginPath();
    ctx.moveTo(74, -188);
    ctx.lineTo(90, -164);
    ctx.lineTo(66, -158);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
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
    ctx.arc(0, -22 * s, 20 * s, 0, Math.PI * 2);
    ctx.moveTo(-2 * s, 2 * s);
    ctx.arc(-22 * s, 2 * s, 20 * s, 0, Math.PI * 2);
    ctx.moveTo(42 * s, 2 * s);
    ctx.arc(22 * s, 2 * s, 20 * s, 0, Math.PI * 2);
    ctx.moveTo(-8 * s, 16 * s);
    ctx.lineTo(8 * s, 16 * s);
    ctx.lineTo(18 * s, 50 * s);
    ctx.lineTo(-18 * s, 50 * s);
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
