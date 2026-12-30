import Phaser from 'phaser';
import { GAME_FPS, GAME_HEIGHT, GAME_WIDTH } from './config/game';
import { GameScene } from './scenes/GameScene';
import { RulesScene } from './scenes/RulesScene';
import { RENDER_SCALE, followOrientation, installSharpText } from './ui/hiDpi';
import { loadDeckFaces } from './ui/cards';
import './style.css';

const seedParam = new URLSearchParams(window.location.search).get('seed');
const seed = seedParam !== null && seedParam !== '' ? Number(seedParam) : undefined;

async function boot(): Promise<void> {
  const status = document.getElementById('loading');
  try {
    const face = new FontFace('Rye', 'url(fonts/Rye-Regular.ttf)');
    await face.load();
    document.fonts.add(face);
  } catch {
    // 字型載入失敗時改用後備襯線字。
  }

  try {
    await loadDeckFaces();
  } catch (error) {
    console.error(error);
    if (status) {
      status.textContent = '牌面載入失敗，請檢查網路後重新整理。';
    }
    return;
  }
  status?.remove();

  installSharpText();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#071910',
    fps: GAME_FPS,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: GAME_WIDTH * RENDER_SCALE,
      height: GAME_HEIGHT * RENDER_SCALE,
    },
    scene: [GameScene, RulesScene],
  });

  followOrientation(game);
  document.addEventListener('contextmenu', (event) => event.preventDefault());
  game.scene.start('game', { seed: Number.isFinite(seed) ? seed : undefined });
  window.__TCP_GAME__ = game;
}

declare global {
  interface Window {
    __TCP_GAME__?: Phaser.Game;
  }
}

void boot();

