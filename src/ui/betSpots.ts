import Phaser from 'phaser';
import { FONT_FAMILY } from '../config/game';
import { LAYOUT } from './tableLayout';

export const DIAMOND_HALF = LAYOUT.diamondHalf;

export const PAIR_SPOT = { ...LAYOUT.pair, radius: LAYOUT.radius };
export const SIX_CARD_SPOT = { ...LAYOUT.sixCard, radius: LAYOUT.radius };

/** Ante 完整菱形。下角會壓到 Play 方框上緣。 */
export const ANTE_SPOT = { x: 360, y: LAYOUT.anteY, halfW: DIAMOND_HALF, halfH: DIAMOND_HALF };

/** Play：大方框內再套完整菱形。 */
export const PLAY_SPOT = { x: 360, ...LAYOUT.play, halfW: DIAMOND_HALF, halfH: DIAMOND_HALF };

export function diamondInscribedDiameter(halfW: number, halfH: number): number {
  return (2 * halfW * halfH) / Math.hypot(halfW, halfH);
}

export function antePlayOverlap(): number {
  const anteBottom = ANTE_SPOT.y + ANTE_SPOT.halfH;
  const playTop = PLAY_SPOT.y - PLAY_SPOT.box / 2;
  return anteBottom - playTop;
}

export function playDiamondFitsBox(): boolean {
  return PLAY_SPOT.halfW * 2 < PLAY_SPOT.box && PLAY_SPOT.halfH * 2 < PLAY_SPOT.box;
}

export function drawCircleBetSpot(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
  title: string,
  onClick: () => void,
): void {
  const spot = scene.add.circle(x, y, radius, 0x120c0c, 0.92).setStrokeStyle(3, 0xf0d060, 1);
  spot.setInteractive({ useHandCursor: true });
  spot.on('pointerdown', onClick);
  scene.add
    .text(x, y, title === '6 Card Bonus' ? '6 Card\nBonus' : title, {
      fontFamily: FONT_FAMILY,
      fontSize: '18px',
      color: '#f7f4ee',
      align: 'center',
    })
    .setOrigin(0.5);
}

export function drawAnteSpot(scene: Phaser.Scene, onClick: () => void): void {
  const { x, y, halfW, halfH } = ANTE_SPOT;
  strokeDiamond(scene, x, y, halfW, halfH);
  addSpotHit(scene, x, y, halfW * 2, halfH * 2, onClick);
  scene.add
    .text(x, y, 'Ante', {
      fontFamily: FONT_FAMILY,
      fontSize: '25px',
      color: '#f0d060',
    })
    .setOrigin(0.5);
}

export function drawPlaySpot(scene: Phaser.Scene, onClick: () => void): void {
  const { x, y, box, halfW, halfH } = PLAY_SPOT;
  const frame = scene.add.rectangle(x, y, box, box).setStrokeStyle(3, 0xf7f4ee, 1).setFillStyle(0x4a1d24, 0);
  frame.setInteractive({ useHandCursor: true });
  frame.on('pointerdown', onClick);
  strokeDiamond(scene, x, y, halfW, halfH);
  scene.add
    .text(x, y, 'Play', {
      fontFamily: FONT_FAMILY,
      fontSize: '25px',
      color: '#f0d060',
    })
    .setOrigin(0.5);
}

function strokeDiamond(
  scene: Phaser.Scene,
  x: number,
  y: number,
  halfW: number,
  halfH: number,
): void {
  const graphics = scene.add.graphics();
  graphics.lineStyle(3, 0xf7f4ee, 1);
  graphics.beginPath();
  graphics.moveTo(x, y - halfH);
  graphics.lineTo(x + halfW, y);
  graphics.lineTo(x, y + halfH);
  graphics.lineTo(x - halfW, y);
  graphics.closePath();
  graphics.strokePath();
}

function addSpotHit(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  onClick: () => void,
): void {
  const hit = scene.add.zone(x, y, width, height).setInteractive({ useHandCursor: true });
  hit.on('pointerdown', onClick);
}
