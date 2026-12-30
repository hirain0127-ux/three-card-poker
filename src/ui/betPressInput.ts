import Phaser from 'phaser';
import { BetPress, type PressResult } from '../game/betPress';
import { eventTime } from './eventTime';
import { RENDER_SCALE } from './hiDpi';
import { SHARED_LONG_PRESS } from './sharedLayout';

interface PressableSpot {
  x: number;
  y: number;
  radius: number;
  /** 那一區的籌碼，按住時漸淡。 */
  stack: Phaser.GameObjects.Container;
}

interface BetPressHandlers<Spot> {
  /** 現在可以下注，而且這一區有籌碼。 */
  canClear: (spot: Spot) => boolean;
  onTap: (spot: Spot) => void;
  onClear: (spot: Spot) => void;
}

/** 把注區的觸控接到 BetPress，並畫按住時的進度環。 */
export class BetPressInput<Spot> {
  private readonly press = new BetPress<Spot>();
  private readonly spots = new Map<Spot, PressableSpot>();
  private readonly ring: Phaser.GameObjects.Graphics;
  private shown: Spot | null = null;

  constructor(scene: Phaser.Scene, private readonly handlers: BetPressHandlers<Spot>) {
    this.ring = scene.add.graphics();
    const cancel = (): void => this.press.cancel();
    scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) =>
      this.press.move(pointer.x / RENDER_SCALE, pointer.y / RENDER_SCALE),
    );
    scene.input.on('gameout', cancel);
    scene.events.on('pause', cancel);
    scene.game.events.on('blur', cancel).on('hidden', cancel);
    scene.events.once('shutdown', () => scene.game.events.off('blur', cancel).off('hidden', cancel));
  }

  add(spot: Spot, hit: Phaser.GameObjects.GameObject, look: PressableSpot): void {
    this.spots.set(spot, look);
    hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.wasTouch && !pointer.leftButtonDown()) {
        return;
      }
      this.press.down(
        spot,
        eventTime(pointer),
        pointer.x / RENDER_SCALE,
        pointer.y / RENDER_SCALE,
        this.handlers.canClear(spot),
        performance.now(),
      );
    });
    hit.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.wasCanceled) {
        this.press.cancel();
        return;
      }
      this.finish(this.press.up(eventTime(pointer)));
    });
    hit.on('pointerout', () => this.press.cancel());
  }

  /** 每格呼叫：更新進度環，時間到就清。 */
  update(): void {
    const now = performance.now();
    this.finish(this.press.tick(now));
    this.draw(this.press.holding, this.press.progress(now));
  }

  private finish(result: PressResult<Spot> | null): void {
    if (result?.kind === 'tap') {
      this.handlers.onTap(result.spot);
    } else if (result && this.handlers.canClear(result.spot)) {
      this.handlers.onClear(result.spot);
    }
  }

  private draw(spot: Spot | null, progress: number): void {
    if (this.shown !== null && this.shown !== spot) {
      this.spots.get(this.shown)?.stack.setAlpha(1);
    }
    this.ring.clear();
    this.shown = spot;
    const look = spot === null ? undefined : this.spots.get(spot);
    if (!look) {
      return;
    }
    const { fadeTo, ring } = SHARED_LONG_PRESS;
    look.stack.setAlpha(1 - (1 - fadeTo) * progress);
    if (progress <= 0) {
      return;
    }
    const radius = look.radius + ring.offset;
    const top = -Math.PI / 2;
    this.ring.lineStyle(ring.width, ring.track, ring.trackAlpha).strokeCircle(look.x, look.y, radius);
    this.ring.lineStyle(ring.width, ring.color, ring.alpha).beginPath();
    this.ring.arc(look.x, look.y, radius, top, top + Math.PI * 2 * progress).strokePath();
  }
}
