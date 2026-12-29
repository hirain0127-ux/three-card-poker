import Phaser from 'phaser';
import { CASINO_FONT, FONT_FAMILY } from '../config/game';

export interface ButtonHandle {
  container: Phaser.GameObjects.Container;
  setLabel(text: string): void;
  setEnabled(enabled: boolean): void;
  setVisible(visible: boolean): void;
}

export function addButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  fill: number,
  onClick: () => void,
): ButtonHandle {
  const shadow = scene.add.rectangle(3, 5, width, height, 0x000000, 0.35);
  const bg = scene.add.rectangle(0, 0, width, height, fill, 1).setStrokeStyle(3, 0xd4b36a);
  const highlight = scene.add.rectangle(0, -height * 0.22, width - 10, height * 0.28, 0xffffff, 0.08);
  const text = scene.add
    .text(0, 0, label, {
      fontFamily: CASINO_FONT,
      fontSize: '26px',
      color: '#f6e7c1',
      align: 'center',
    })
    .setOrigin(0.5);
  const container = scene.add.container(x, y, [shadow, bg, highlight, text]);
  container.setSize(width, height);
  bg.setInteractive({ useHandCursor: true });

  let enabled = true;
  bg.on('pointerdown', () => {
    if (!enabled) {
      return;
    }
    scene.tweens.add({
      targets: container,
      scaleX: 0.97,
      scaleY: 0.97,
      duration: 80,
      yoyo: true,
    });
    onClick();
  });

  return {
    container,
    setLabel(next: string) {
      text.setText(next);
    },
    setEnabled(next: boolean) {
      enabled = next;
      bg.setFillStyle(next ? fill : 0x3a3a3a, 1);
      text.setAlpha(next ? 1 : 0.55);
    },
    setVisible(visible: boolean) {
      container.setVisible(visible);
    },
  };
}

export function addLabel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size = 26,
  color = '#f7f1de',
  originX = 0.5,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, {
      fontFamily: FONT_FAMILY,
      fontSize: `${size}px`,
      color,
      align: 'center',
      wordWrap: { width: 680 },
    })
    .setOrigin(originX, 0.5);
}

export function addCasinoLabel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size = 20,
  color = '#e6d3a3',
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, {
      fontFamily: CASINO_FONT,
      fontSize: `${size}px`,
      color,
      align: 'center',
    })
    .setOrigin(0.5);
}
