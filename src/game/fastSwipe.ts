import { SQUEEZE_FLING_VELOCITY, SQUEEZE_FLING_WINDOW_MS } from '../config/game';
import { SHARED_GESTURE } from '../ui/sharedLayout';

export type SwipeDirection = 'right' | 'left' | 'down';

/**
 * 咪牌時快速一滑就開牌（決策者 2027-01-01）：右、左、下都算，往上不算。
 * 距離和角度跟牌桌上滑棄牌一樣，速度跟原本的快速右滑一樣。
 * 只看放手前一小段，慢慢咪到一半再快速一滑也算；停住再放手不算。
 */
export class FastSwipe {
  private samples: Array<{ x: number; y: number; at: number }> = [];

  start(x: number, y: number, at: number): void {
    this.samples = [{ x, y, at }];
  }

  move(x: number, y: number, at: number): void {
    this.samples.push({ x, y, at });
    while (this.samples.length > 2 && at - this.samples[1]!.at > SQUEEZE_FLING_WINDOW_MS) {
      this.samples.shift();
    }
  }

  direction(at: number): SwipeDirection | null {
    const recent = this.samples.filter((sample) => at - sample.at <= SQUEEZE_FLING_WINDOW_MS);
    const first = recent[0];
    const last = recent[recent.length - 1];
    if (!first || !last || recent.length < 2) {
      return null;
    }
    const dx = last.x - first.x;
    const dy = last.y - first.y;
    const sideways = Math.abs(dx) > Math.abs(dy);
    const along = Math.max(Math.abs(dx), Math.abs(dy));
    const across = Math.min(Math.abs(dx), Math.abs(dy));
    const { minUp, steep } = SHARED_GESTURE.swipeUp;
    // 時間至少算一格畫面，避免兩筆同時送達時除以零
    const speed = along / Math.max(16, at - first.at);
    if (along < minUp || along < steep * across || speed < SQUEEZE_FLING_VELOCITY) {
      return null;
    }
    if (sideways) {
      return dx > 0 ? 'right' : 'left';
    }
    return dy > 0 ? 'down' : null;
  }
}
