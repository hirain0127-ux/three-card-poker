import Phaser from 'phaser';
import { CASINO_FONT, FONT_FAMILY } from '../config/game';
import { drawPremiumButton } from './drawButton';
import { SHARED_FOOTER } from './sharedLayout';

/** 下方按鈕與結算面板的字型，兩個遊戲相同。 */
export const SERIF_FONT = 'Georgia, "Times New Roman", serif';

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
    ['btn-action', SHARED_FOOTER.buttons.w, SHARED_FOOTER.buttons.h],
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
  /** 手指在這個時間按下算不算。 */
  accepts: (pressedAt: number) => boolean = () => true,
): ButtonHandle {
  ensureButtonTextures(scene);
  const onKey = `btn-${variant}-on`;
  const offKey = `btn-${variant}-off`;
  const image = scene.add.image(0, 0, onKey).setDisplaySize(width, height);
  const text = scene.add
    .text(0, variant === 'action' ? -3 : -2, label, {
      fontFamily: variant === 'action' ? SERIF_FONT : CASINO_FONT,
      fontSize: `${{ hud: 20, action: SHARED_FOOTER.buttons.fontSize, wide: 28, close: 28 }[variant]}px`,
      color: '#f4e4b3',
      align: 'center',
    })
    .setOrigin(0.5);
  const container = scene.add.container(x, y, [image, text]);
  container.setSize(width, height);
  image.setInteractive({ useHandCursor: true });

  let enabled = true;
  image.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
    if (!enabled || !accepts(pointer.downTime)) {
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
