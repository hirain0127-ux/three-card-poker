import type Phaser from 'phaser';
import { SHARED_GESTURE } from './sharedLayout';

const FONT = 'Georgia, "Times New Roman", serif';

interface Point {
  x: number;
  y: number;
}

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** 這一刻各手勢代表什麼；沒寫的手勢不做事。 */
export interface GestureActions<Name> {
  doubleTap?: Name;
  swipeUp?: Name;
}

interface Press<Name> extends Point {
  id: number;
  at: number;
  actions: GestureActions<Name>;
  moved: boolean;
}

/**
 * 牌桌空白處的雙擊與往上滑，都在手指放開時判定。只管時間與位置，不碰畫面。
 * 能不能算看按下的那一刻，由外面決定：actions 給 null 就不算，連前一下也作廢，
 * 所以從按鈕、押注區、牌上開始的，或防連點期間按下的，都湊不成手勢。
 */
export class TableGestures<Name extends string> {
  private press: Press<Name> | null = null;
  private last: Press<Name> | null = null;

  down(id: number, x: number, y: number, at: number, actions: GestureActions<Name> | null): void {
    // 另一根手指還按著，兩根都不算
    if (this.press !== null || actions === null) {
      this.reset();
      return;
    }
    this.press = { id, x, y, at, actions, moved: false };
  }

  move(id: number, x: number, y: number): void {
    const { press } = this;
    if (press?.id === id && apart(press, { x, y }) > SHARED_GESTURE.moveTolerance) {
      press.moved = true;
      this.last = null;
    }
  }

  /** 成立時回傳要做的事，其他時候是 null。 */
  up(id: number, x: number, y: number, at: number): Name | null {
    this.move(id, x, y);
    const { press, last } = this;
    if (press?.id !== id) {
      return null;
    }
    this.reset();
    const { doubleTap, swipeUp } = SHARED_GESTURE;
    const held = at - press.at;
    if (press.moved) {
      const up = press.y - y;
      const straight = up >= swipeUp.steep * Math.abs(x - press.x);
      return (up >= swipeUp.minUp && straight && held <= swipeUp.maxMs && press.actions.swipeUp) || null;
    }
    const action = press.actions.doubleTap;
    if (!action || held > doubleTap.ms) {
      return null;
    }
    const pair = last !== null && press.at - last.at <= doubleTap.ms && apart(press, last) <= doubleTap.radius;
    if (pair && last.actions.doubleTap === action) {
      return action;
    }
    this.last = press;
    return null;
  }

  reset(): void {
    this.press = null;
    this.last = null;
  }
}

/** 結算時點桌面用的單擊：放開時才算，滑動的不算。 */
export class SingleTap {
  private press: (Point & { id: number; moved: boolean }) | null = null;

  /** 已經有手指按著時，後來的不理會。 */
  down(id: number, x: number, y: number): void {
    this.press ??= { id, x, y, moved: false };
  }

  move(id: number, x: number, y: number): void {
    if (this.press?.id === id && apart(this.press, { x, y }) > SHARED_GESTURE.moveTolerance) {
      this.press.moved = true;
    }
  }

  up(id: number, x: number, y: number): boolean {
    this.move(id, x, y);
    if (this.press?.id !== id) {
      return false;
    }
    const { moved } = this.press;
    this.press = null;
    return !moved;
  }

  reset(): void {
    this.press = null;
  }
}

/** 手勢成功：牌桌中間閃一下字，手指放開的地方擴散一圈。calm 是減少動態效果，只有字。 */
export function showGestureWord(scene: Phaser.Scene, text: string, at: Point, stageHeight: number, calm: boolean): void {
  const { word, ripple } = SHARED_GESTURE;
  const label = scene.add
    .text(word.x, stageHeight * word.y, text, {
      fontFamily: FONT,
      fontSize: `${word.fontSize}px`,
      fontStyle: 'bold',
      color: word.color,
      stroke: word.stroke,
      strokeThickness: word.strokeWidth,
    })
    .setOrigin(0.5)
    .setDepth(word.depth);
  if (calm) {
    scene.time.delayedCall(word.holdMs + word.fadeMs, () => label.destroy());
    return;
  }
  scene.tweens.add({ targets: label, alpha: 0, delay: word.holdMs, duration: word.fadeMs, onComplete: () => label.destroy() });
  const ring = scene.add
    .circle(at.x, at.y, ripple.to)
    .setStrokeStyle(ripple.width, ripple.color)
    .setScale(ripple.from / ripple.to)
    .setDepth(word.depth);
  scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: ripple.ms, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
}
