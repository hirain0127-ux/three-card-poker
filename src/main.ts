import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config/game';
import { GameScene } from './scenes/GameScene';
import { RulesScene } from './scenes/RulesScene';
import './style.css';

const seedParam = new URLSearchParams(window.location.search).get('seed');
const seed = seedParam !== null && seedParam !== '' ? Number(seedParam) : undefined;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#071910',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
  },
  scene: [GameScene, RulesScene],
});

game.scene.start('game', { seed: Number.isFinite(seed) ? seed : undefined });

declare global {
  interface Window {
    __TCP_GAME__?: Phaser.Game;
  }
}

window.__TCP_GAME__ = game;

