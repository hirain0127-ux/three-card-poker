import Phaser from 'phaser';
import { CASINO_FONT, FONT_FAMILY } from '../config/game';
import { drawPremiumButton } from './drawButton';

export interface ButtonHandle {
  container: Phaser.GameObjects.Container;
  setLabel(text: string): void;
  setEnabled(enabled: boolean): void;
  setVisible(visible: boolean): void;
  setPosition(x: number, y: number): void;
}

export function ensureButtonTextures(scene: Phaser.Scene): void {
  const sizes: Array<[string, number, number]> = [
    ['btn-hud', 92, 40],
    ['btn-action', 196, 68],
    ['btn-wide', 240, 64],
    ['btn-close', 220, 60],
  ];
  for (const [key, width, height] of sizes) {
    addButtonTexture(scene, `${key}-on`, width, height, true);
    addButtonTexture(scene, `${key}-off`, width, height, false);
  }
}

function addButtonTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  enabled: boolean,
): void {
  if (scene.textures.exists(key)) {
    return;
  }
  scene.textures.addCanvas(key, drawPremiumButton(width, height, enabled));
}

export function addButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  onClick: () => void,
  variant: 'hud' | 'action' | 'wide' | 'close' = 'action',
): ButtonHandle {
  ensureButtonTextures(scene);
  const onKey = `btn-${variant}-on`;
  const offKey = `btn-${variant}-off`;
  const image = scene.add.image(0, 0, onKey).setDisplaySize(width, height);
  const text = scene.add
    .text(0, -2, label, {
      fontFamily: CASINO_FONT,
      fontSize: variant === 'hud' ? '20px' : '28px',
      color: '#f4e4b3',
      align: 'center',
    })
    .setOrigin(0.5);
  const container = scene.add.container(x, y, [image, text]);
  container.setSize(width, height);
  image.setInteractive({ useHandCursor: true });

  let enabled = true;
  image.on('pointerdown', () => {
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
      image.setTexture(next ? onKey : offKey);
      image.setDisplaySize(width, height);
      text.setAlpha(next ? 1 : 0.55);
    },
    setVisible(visible: boolean) {
      container.setVisible(visible);
    },
    setPosition(nx: number, ny: number) {
      container.setPosition(nx, ny);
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
