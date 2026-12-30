import type Phaser from 'phaser';
import { SHARED_JP_CELEBRATION } from './sharedLayout';

const FONT = 'Georgia, "Times New Roman", serif';
/** 貼圖用兩倍解析度畫，高解析度螢幕上邊緣才不會糊。 */
const RES = 2;

interface CelebrationOptions {
  stage: { w: number; h: number };
  /** 中文牌型。 */
  hand: string;
  amount: number;
  /** 不放煙火、光芒與彩帶，面板直接擺好。 */
  calm: boolean;
  /** 按了「確認」、面板全部銷毀之後呼叫。 */
  onConfirm?: () => void;
}

/** 使用者的系統設定了減少動態效果。 */
export const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

/** 畫一次就留著重複用的貼圖，回傳它的名字。 */
function texture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): string {
  if (!scene.textures.exists(key)) {
    const canvas = scene.textures.createCanvas(key, w, h)!;
    draw(canvas.context);
    canvas.refresh();
  }
  return key;
}

function verticalFill(ctx: CanvasRenderingContext2D, from: number, to: number, top: string, bottom: string): CanvasGradient {
  const fill = ctx.createLinearGradient(0, from, 0, to);
  fill.addColorStop(0, top);
  fill.addColorStop(1, bottom);
  return fill;
}

function panelTexture(scene: Phaser.Scene): string {
  const { w, h, radius, top, bottom, border, borderW, inner, innerGap, glow } = SHARED_JP_CELEBRATION.panel;
  return texture(scene, 'jp-win-panel', (w + glow * 2) * RES, (h + glow * 2) * RES, (ctx) => {
    ctx.scale(RES, RES);
    ctx.translate(glow, glow);
    const box = (inset: number): void => {
      ctx.beginPath();
      ctx.roundRect(inset, inset, w - inset * 2, h - inset * 2, radius - inset);
    };
    ctx.shadowColor = border;
    ctx.shadowBlur = glow * RES * 0.8;
    ctx.fillStyle = verticalFill(ctx, 0, h, top, bottom);
    box(0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = border;
    ctx.lineWidth = borderW;
    box(borderW / 2);
    ctx.stroke();
    ctx.strokeStyle = inner;
    ctx.lineWidth = 2;
    box(borderW + innerGap);
    ctx.stroke();
  });
}

function buttonTexture(scene: Phaser.Scene): string {
  const { w, h, radius, top, bottom, border, borderW } = SHARED_JP_CELEBRATION.button;
  return texture(scene, 'jp-win-button', w * RES, h * RES, (ctx) => {
    ctx.scale(RES, RES);
    ctx.fillStyle = verticalFill(ctx, 0, h, top, bottom);
    ctx.strokeStyle = border;
    ctx.lineWidth = borderW;
    ctx.beginPath();
    ctx.roundRect(borderW / 2, borderW / 2, w - borderW, h - borderW, radius - borderW / 2);
    ctx.fill();
    ctx.stroke();
  });
}

/** 由中心往外散開、越遠越淡的光芒。 */
function raysTexture(scene: Phaser.Scene): string {
  const { radius, count, color, alpha } = SHARED_JP_CELEBRATION.rays;
  return texture(scene, 'jp-win-rays', radius * 2, radius * 2, (ctx) => {
    const fill = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
    fill.addColorStop(0, `rgba(${color},${alpha})`);
    fill.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = fill;
    const step = (Math.PI * 2) / count;
    for (let i = 0; i < count; i += 1) {
      ctx.beginPath();
      ctx.moveTo(radius, radius);
      ctx.arc(radius, radius, radius, i * step, (i + 0.5) * step);
      ctx.fill();
    }
  });
}

function sparkTexture(scene: Phaser.Scene): string {
  const { size } = SHARED_JP_CELEBRATION.fireworks.spark;
  return texture(scene, 'jp-win-spark', size, size, (ctx) => {
    const half = size / 2;
    const glow = ctx.createRadialGradient(half, half, 0, half, half, half);
    glow.addColorStop(0, 'rgba(255,255,255,1)');
    glow.addColorStop(0.45, 'rgba(255,255,255,0.9)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
  });
}

function confettiTexture(scene: Phaser.Scene): string {
  const { w, h } = SHARED_JP_CELEBRATION.confetti;
  return texture(scene, 'jp-win-confetti', w, h, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  });
}

const amountText = (value: number): string => Math.round(value).toLocaleString('zh-TW');

/**
 * JP 中獎的慶祝面板（決策者 2026-12-30 17:36）。煙火、彩帶、光芒一直循環，直到玩家按「確認」。
 * 回傳的函式立刻全部銷毀，不會呼叫 onConfirm，重複呼叫沒有關係。
 */
export function showJpCelebration(scene: Phaser.Scene, { stage, hand, amount, calm, onConfirm }: CelebrationOptions): () => void {
  const shared = SHARED_JP_CELEBRATION;
  const center = { x: stage.w / 2, y: stage.h * shared.centerY };
  const layer = scene.add.container(0, 0).setDepth(shared.depth);
  /** 有補間動畫的東西，關掉時一起停。 */
  const moving: object[] = [];
  const timers: Phaser.Time.TimerEvent[] = [];
  const animate = (target: object, config: object): void => {
    moving.push(target);
    scene.tweens.add({ targets: target, ...config });
  };

  // 比舞台高很多，螢幕特別長時上下也蓋得住
  const dim = scene.add.rectangle(center.x, stage.h / 2, stage.w * 3, stage.h * 2, shared.dim.color, shared.dim.alpha);
  layer.add(dim.setInteractive());

  if (!calm) {
    const { rays, fireworks, confetti } = shared;
    const light = scene.add.image(center.x, center.y, raysTexture(scene));
    layer.add(light);
    animate(light, { angle: 360, duration: rays.turnMs, repeat: -1 });

    const { spark } = fireworks;
    const sparks = scene.add.particles(0, 0, sparkTexture(scene), {
      emitting: false,
      lifespan: spark.lifeMs,
      speed: { min: spark.speedMin, max: spark.speedMax },
      gravityY: spark.gravity,
      scale: { start: 1, end: spark.endScale },
      alpha: { start: spark.alpha, end: 0 },
      tint: [...fireworks.colors],
      maxAliveParticles: fireworks.maxAlive,
    });
    layer.add(sparks);
    let turn = 0;
    const burst = (): void => {
      const { x, y } = fireworks.spots[turn % fireworks.spots.length]!;
      turn += 1;
      sparks.explode(fireworks.perBurst, x * stage.w, y * stage.h);
    };
    burst();
    timers.push(scene.time.addEvent({ delay: fireworks.everyMs, loop: true, callback: burst }));

    layer.add(
      scene.add.particles(0, 0, confettiTexture(scene), {
        x: { min: 0, max: stage.w },
        y: -confetti.h,
        frequency: confetti.everyMs,
        lifespan: confetti.lifeMs,
        speedX: { min: -confetti.drift, max: confetti.drift },
        speedY: { min: confetti.speedMin, max: confetti.speedMax },
        rotate: { start: 0, end: confetti.spin * (confetti.lifeMs / 1000) },
        tint: [...confetti.colors],
        maxAliveParticles: confetti.maxAlive,
      }),
    );
  }

  const text = (x: number, y: number, value: string, fontSize: number, color: string): Phaser.GameObjects.Text =>
    scene.add.text(x, y, value, { fontFamily: FONT, fontSize: `${fontSize}px`, fontStyle: 'bold', color }).setOrigin(0.5);
  const gold = (word: Phaser.GameObjects.Text, look: { top: string; bottom: string; stroke: string; strokeW: number }): Phaser.GameObjects.Text =>
    word.setStroke(look.stroke, look.strokeW).setFill(verticalFill(word.context, 0, word.height, look.top, look.bottom));

  const { panel, title, hand: handLook, amount: sum, button } = shared;
  const total = gold(text(0, sum.y, amountText(amount), sum.fontSize, sum.top), sum);
  // 以最終金額決定大小，跳動時才不會忽大忽小
  const fit = Math.min(1, sum.maxW / total.width);
  total.setScale(fit);
  const confirm = scene.add.container(0, button.y, [
    scene.add.image(0, 0, buttonTexture(scene)).setDisplaySize(button.w, button.h),
    text(0, 0, button.text, button.fontSize, button.color),
  ]);
  const board = scene.add.container(center.x, center.y, [
    scene.add.image(0, 0, panelTexture(scene)).setDisplaySize(panel.w + panel.glow * 2, panel.h + panel.glow * 2),
    ...[-1, 1].map((side) => gold(text(side * title.starX, title.y, title.star, title.starSize, title.top), title)),
    gold(text(0, title.y, title.text, title.fontSize, title.top), title),
    text(0, handLook.y, hand, handLook.fontSize, handLook.color),
    total,
    confirm,
  ]);
  layer.add(board);

  let open = true;
  const destroy = (): void => {
    if (!open) {
      return;
    }
    open = false;
    timers.forEach((timer) => timer.remove());
    scene.tweens.killTweensOf(moving);
    layer.destroy(true);
  };

  // 要在按鈕上按下才算數，免得面板剛彈出時把別處按下的那一下放開也當成確認
  const face = confirm.list[0] as Phaser.GameObjects.Image;
  let pressed: number | null = null;
  face.setInteractive({ useHandCursor: true });
  face.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
    pressed = pointer.id;
  });
  face.on('pointerout', () => {
    pressed = null;
  });
  face.on('pointerup', (pointer: Phaser.Input.Pointer) => {
    if (pointer.id === pressed) {
      destroy();
      onConfirm?.();
    }
  });

  if (!calm) {
    board.setScale(panel.popFrom).setAlpha(0);
    animate(board, { scale: 1, alpha: 1, duration: panel.popMs, ease: 'Back.easeOut' });
    animate(confirm, { scale: button.pulse, duration: button.pulseMs, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
    const counter = { value: 0 };
    total.setText(amountText(0));
    animate(counter, {
      value: amount,
      delay: panel.popMs,
      duration: sum.countMs,
      ease: 'Cubic.easeOut',
      onUpdate: () => total.setText(amountText(counter.value)),
      onComplete: () => {
        total.setText(amountText(amount));
        animate(total, { scale: fit * sum.popScale, duration: sum.popMs, ease: 'Quad.easeOut', yoyo: true });
      },
    });
  }
  return destroy;
}
