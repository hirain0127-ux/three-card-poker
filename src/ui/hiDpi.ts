import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, canvasHeightFor } from '../config/game';

/**
 * 場景座標固定用 720×1280，實際畫布依手機像素密度放大，
 * 否則高解析手機上牌面與文字都會被瀏覽器拉大而變糊。
 */
export const RENDER_SCALE = pickRenderScale();

function pickRenderScale(): number {
  if (typeof window === 'undefined') {
    return 1;
  }
  const fit = Math.min(window.innerWidth / GAME_WIDTH, window.innerHeight / GAME_HEIGHT);
  const wanted = Math.ceil(fit * (window.devicePixelRatio || 1) * 2) / 2;
  // Capped at 1.5 inside the club (2026-12-31 settlement crashes on
  // both tables, even with no hands): at 2 the canvas, felt and
  // large reveal cards peaked together and the phone killed the
  // page before settlement. 1.5 still renders ~1080px wide.
  return Math.min(1.5, Math.max(1, wanted));
}

export function fitCamera(scene: Phaser.Scene): void {
  const center = () => scene.cameras.main.setZoom(RENDER_SCALE).centerOn(GAME_WIDTH / 2, GAME_HEIGHT / 2);
  center();
  scene.scale.on('resize', center);
  scene.events.once('shutdown', () => scene.scale.off('resize', center));
}

/** 手機轉向時調整畫布高度，牌桌維持在正中間。 */
export function followOrientation(game: Phaser.Game): () => void {
  const onResize = () => {
    const height = canvasHeightFor(window.innerWidth, window.innerHeight, GAME_HEIGHT) * RENDER_SCALE;
    if (game.scale.gameSize.height !== height) {
      // 先讀轉向後的容器大小，縮放比例才會對
      game.scale.getParentBounds();
      game.scale.setGameSize(GAME_WIDTH * RENDER_SCALE, height);
    }
  };
  window.addEventListener('resize', onResize);
  return () => window.removeEventListener('resize', onResize);
}

/** 讓所有文字用跟畫布一樣的解析度產生。 */
let sharpTextInstalled = false;

export function installSharpText(): void {
  if (sharpTextInstalled) {
    return;
  }
  sharpTextInstalled = true;
  const factory = Phaser.GameObjects.GameObjectFactory.prototype;
  const original = factory.text;
  factory.text = function sharpText(x, y, text, style) {
    return original.call(this, x, y, text, { resolution: RENDER_SCALE, ...style });
  };
}
