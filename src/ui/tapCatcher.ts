import Phaser from 'phaser';
import { GAME_WIDTH, MAX_GAME_HEIGHT } from '../config/game';

/** 打開時蓋住整個畫面，按下就吃掉那一下並呼叫 onTap，底下的注區與按鈕都不會收到。 */
export class TapCatcher {
  private readonly zone: Phaser.GameObjects.Zone;

  /** passThrough：這個位置的點擊要留給底下的按鈕。 */
  constructor(
    scene: Phaser.Scene,
    stageHeight: number,
    passThrough: (x: number, y: number) => boolean,
    onTap: () => void,
  ) {
    const top = (stageHeight - MAX_GAME_HEIGHT) / 2;
    const area = new Phaser.Geom.Rectangle(0, 0, GAME_WIDTH, MAX_GAME_HEIGHT);
    // 在桌面之上、開牌與彈出視窗之下
    this.zone = scene.add.zone(GAME_WIDTH / 2, stageHeight / 2, GAME_WIDTH, MAX_GAME_HEIGHT).setDepth(15);
    this.zone.setInteractive(area, (_area: unknown, x: number, y: number) => !passThrough(x, y + top));
    this.zone.on('pointerdown', (_pointer: unknown, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      onTap();
    });
    this.zone.disableInteractive();
  }

  setActive(active: boolean): void {
    if (active) {
      this.zone.setInteractive();
    } else {
      this.zone.disableInteractive();
    }
  }
}
