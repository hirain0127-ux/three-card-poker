import Phaser from 'phaser';
import { GAME_WIDTH, MAX_GAME_HEIGHT } from '../config/game';
import { RENDER_SCALE } from './hiDpi';
import { SingleTap } from './tableGestures';

/** 上方那排按鈕（咪牌、賠率、規則、重置）的中心 y 與高度。 */
export const HUD_BAR = { y: 36, h: 44 } as const;

/**
 * 打開時蓋住牌桌，按下就吃掉那一下，底下的注區與按鈕都不會收到。
 * 放開時才呼叫 onTap，手指有滑動的不算點（決策者 2026-12-30 20:45）。
 * 上方那排按鈕不算牌桌，照常可按（2026-12-30 19:29）。
 */
export class TapCatcher {
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly single = new SingleTap();
  private pressedAt = 0;

  /** passThrough：這個位置的點擊要留給底下的按鈕。 */
  constructor(
    scene: Phaser.Scene,
    stageHeight: number,
    passThrough: (x: number, y: number) => boolean,
    onTap: (pressedAt: number) => void,
    /** 按下的那一刻，給滑動手勢用。 */
    onPress: (pointer: Phaser.Input.Pointer) => void = () => {},
  ) {
    const top = (stageHeight - MAX_GAME_HEIGHT) / 2;
    const area = new Phaser.Geom.Rectangle(0, 0, GAME_WIDTH, MAX_GAME_HEIGHT);
    // 在桌面之上、開牌與彈出視窗之下
    this.zone = scene.add.zone(GAME_WIDTH / 2, stageHeight / 2, GAME_WIDTH, MAX_GAME_HEIGHT).setDepth(15);
    this.zone.setInteractive(
      area,
      (_area: unknown, x: number, y: number) => y + top > HUD_BAR.y + HUD_BAR.h / 2 && !passThrough(x, y + top),
    );
    this.zone.on('pointerdown', (pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      this.single.down(pointer.id, pointer.x / RENDER_SCALE, pointer.y / RENDER_SCALE);
      this.pressedAt = pointer.downTime;
      onPress(pointer);
    });
    scene.input.on('pointermove', ({ id, x, y }: Phaser.Input.Pointer) => this.single.move(id, x / RENDER_SCALE, y / RENDER_SCALE));
    scene.input.on('pointerup', ({ id, x, y, wasCanceled }: Phaser.Input.Pointer) => {
      if (wasCanceled) {
        this.single.reset();
      } else if (this.single.up(id, x / RENDER_SCALE, y / RENDER_SCALE)) {
        onTap(this.pressedAt);
      }
    });
    scene.input.on('pointerupoutside', () => this.single.reset());
    this.zone.disableInteractive();
  }

  /** 換了階段：前一階段按下、還沒放開的不算。 */
  reset(): void {
    this.single.reset();
  }

  setActive(active: boolean): void {
    this.reset();
    if (active) {
      this.zone.setInteractive();
    } else {
      this.zone.disableInteractive();
    }
  }
}
