import Phaser from 'phaser';
import { CASINO_FONT } from '../config/game';

/** 絲印在絨布上的小字：金色、半透明，可稍微斜放。 */
export function addFeltPrint(
  scene: Phaser.Scene,
  x: number,
  y: number,
  lines: readonly string[],
  angle = -8,
  align: 'left' | 'right' | 'center' = 'left',
): Phaser.GameObjects.Text {
  const originX = align === 'right' ? 1 : align === 'center' ? 0.5 : 0;
  return scene.add
    .text(x, y, lines.join('\n'), {
      fontFamily: CASINO_FONT,
      fontSize: '9px',
      color: '#f7f4ee',
      align,
      lineSpacing: 1,
    })
    .setOrigin(originX, 0.5)
    .setAlpha(0.34)
    .setAngle(angle);
}

/** 沿弧線排列的桌布字。 */
export function addArcPrint(
  scene: Phaser.Scene,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
): Phaser.GameObjects.Container {
  const container = scene.add.container(0, 0);
  const chars = [...text];
  const span = endDeg - startDeg;
  chars.forEach((char, index) => {
    const t = chars.length === 1 ? 0.5 : index / (chars.length - 1);
    const deg = startDeg + span * t;
    const rad = Phaser.Math.DegToRad(deg);
    const label = scene.add
      .text(cx + Math.cos(rad) * radius, cy + Math.sin(rad) * radius, char, {
        fontFamily: CASINO_FONT,
        fontSize: '16px',
        color: '#f7f4ee',
      })
      .setOrigin(0.5)
      .setAlpha(0.82)
      .setAngle(deg + 90);
    container.add(label);
  });
  return container;
}
