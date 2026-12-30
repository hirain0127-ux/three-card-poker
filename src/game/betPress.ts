import { SHARED_LONG_PRESS } from '../ui/sharedLayout';

export type PressResult<Spot> = { kind: 'tap' | 'clear'; spot: Spot };

/** 注區的一次按壓：短按加注，按住滿時間就清掉那一區。只管判斷，不碰畫面。 */
export class BetPress<Spot> {
  private press: {
    spot: Spot;
    at: number;
    receivedAt: number;
    x: number;
    y: number;
    clearable: boolean;
    due: boolean;
  } | null = null;

  /** at 是手指按下的時間，receivedAt 是程式收到的時間；clearable：這一區有籌碼可以清。 */
  down(spot: Spot, at: number, x: number, y: number, clearable: boolean, receivedAt = at): void {
    this.press = { spot, at, receivedAt, x, y, clearable, due: false };
  }

  /** 移動太遠算拖曳，這次按壓作廢。 */
  move(x: number, y: number): void {
    if (this.press && Math.hypot(x - this.press.x, y - this.press.y) > SHARED_LONG_PRESS.dragTolerance) {
      this.press = null;
    }
  }

  cancel(): void {
    this.press = null;
  }

  /**
   * 按住期間每格呼叫，時間到就回傳要清的注區，只回傳一次。
   * 從收到按下算起，時間到後再多等一格：手機慢的時候，放開的事件也會晚到，不能把短按當長按。
   */
  tick(now: number): PressResult<Spot> | null {
    if (!this.press || !this.isHold(this.press.receivedAt, now)) {
      return null;
    }
    if (!this.press.due) {
      this.press.due = true;
      return null;
    }
    return this.end('clear');
  }

  /** at 是手指放開的時間。 */
  up(at: number): PressResult<Spot> | null {
    return this.end(this.press && this.isHold(this.press.at, at) ? 'clear' : 'tap');
  }

  private isHold(from: number, to: number): boolean {
    return !!this.press?.clearable && to - from >= SHARED_LONG_PRESS.ms;
  }

  private end(kind: PressResult<Spot>['kind']): PressResult<Spot> | null {
    const { press } = this;
    this.press = null;
    return press && { kind, spot: press.spot };
  }

  /** 正在按、而且會被清掉的注區。 */
  get holding(): Spot | null {
    return this.press?.clearable ? this.press.spot : null;
  }

  /** 進度環走了多少，0 到 1。 */
  progress(now: number): number {
    if (!this.press?.clearable) {
      return 0;
    }
    const { ms, showAfterMs } = SHARED_LONG_PRESS;
    return Math.min(1, Math.max(0, (now - this.press.at - showAfterMs) / (ms - showAfterMs)));
  }
}
