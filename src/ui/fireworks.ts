import Phaser from 'phaser';
import { GAME_WIDTH } from '../config/game';
import { SHARED_FIREWORKS } from './sharedLayout';

const SPARK = 'firework-spark';

/** 使用者在系統設定裡要求減少動態效果。 */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/** 中 JP 的小煙火。建立的時機決定圖層：要在桌布之後、牌與籌碼之前。 */
export class Fireworks {
  private readonly layer: Phaser.GameObjects.Container;
  private sparks?: Phaser.GameObjects.Particles.ParticleEmitter;
  private timers: Phaser.Time.TimerEvent[] = [];
  private onDone?: () => void;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stageHeight: number,
  ) {
    this.layer = scene.add.container(0, 0);
  }

  /** 從 at 開始放，放完時呼叫 onDone 一次；stop 則不會呼叫。 */
  play(at: { x: number; y: number }, onDone: () => void): void {
    this.stop();
    this.onDone = onDone;
    const { ms, perBurst, bursts, colors, spark } = SHARED_FIREWORKS;
    this.ensureTexture();
    const sparks = this.scene.add.particles(0, 0, SPARK, {
      emitting: false,
      lifespan: spark.lifeMs,
      speed: { min: spark.speedMin, max: spark.speedMax },
      gravityY: spark.gravity,
      scale: { start: 1, end: spark.endScale },
      alpha: { start: spark.alpha, end: 0 },
      tint: [...colors],
      maxAliveParticles: perBurst * (bursts.length + 1),
    });
    this.sparks = sparks;
    this.layer.add(sparks);
    sparks.explode(perBurst, at.x, at.y);
    this.timers = [
      ...bursts.map(({ at: delay, x, y }) =>
        this.scene.time.delayedCall(delay, () => sparks.explode(perBurst, x * GAME_WIDTH, y * this.stageHeight)),
      ),
      this.scene.time.delayedCall(ms, () => this.finish()),
    ];
  }

  /** 立刻停掉並清乾淨，不接後面的動作。 */
  stop(): void {
    this.timers.forEach((timer) => timer.remove());
    this.timers = [];
    this.sparks?.destroy();
    this.sparks = undefined;
    this.onDone = undefined;
  }

  private finish(): void {
    const { onDone } = this;
    this.stop();
    onDone?.();
  }

  private ensureTexture(): void {
    if (this.scene.textures.exists(SPARK)) {
      return;
    }
    const { size } = SHARED_FIREWORKS.spark;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    glow.addColorStop(0, 'rgba(255,255,255,1)');
    glow.addColorStop(0.45, 'rgba(255,255,255,0.9)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
    this.scene.textures.addCanvas(SPARK, canvas);
  }
}
