import {
  FLING_MIN_DOWN_PX,
  FLING_SAMPLE_MS,
  FLING_SPEED_PX_PER_SEC,
} from '../config/squeeze';

export type PeekMode = 'squeeze' | 'direct';
export type SqueezeOrientation = 'portrait' | 'landscape';

/** 長邊瞇牌：拉到約 80% 大拇指移開、整張揭曉。 */
export const SQUEEZE_REVEAL_PROGRESS = 0.8;
export const THUMB_RELEASE_PROGRESS = SQUEEZE_REVEAL_PROGRESS;
/** 短邊瞇牌：角落數字早就看到了，繼續往下推過六成就整張揭曉。 */
export const PORTRAIT_REVEAL_PROGRESS = 0.6;
/** 手指移動超過這個距離才判定手勢。 */
export const SLIDE_START_PX = 8;
export const ROTATE_DRAG_PX = 48;
export const ROTATE_DURATION_MS = 300;

export interface SqueezeState {
  orientation: SqueezeOrientation;
  progress: number;
  rotating: boolean;
}

export function createSqueezeState(): SqueezeState {
  return { orientation: 'portrait', progress: 0, rotating: false };
}

export function clampOffset(offset: number, travel: number): number {
  if (travel <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(travel, offset));
}

export function squeezeProgress(offset: number, travel: number): number {
  if (travel <= 0) {
    return 0;
  }
  return clampOffset(offset, travel) / travel;
}

export function revealThreshold(orientation: SqueezeOrientation): number {
  return orientation === 'landscape' ? SQUEEZE_REVEAL_PROGRESS : PORTRAIT_REVEAL_PROGRESS;
}

/** 直式與橫式都能一路推到底開牌，不會看到數字花色後就卡住。 */
export function isSqueezeComplete(orientation: SqueezeOrientation, progress: number): boolean {
  return progress >= revealThreshold(orientation);
}

/**
 * 轉橫後右手大拇指固定壓住第二張的角落數字，約 80% 才移開。
 * 直式時右手捏在沒有數字的右上角，左上角數字會直接露出。
 */
export function thumbCoversIndex(orientation: SqueezeOrientation, progress: number): boolean {
  return orientation === 'landscape' && progress < THUMB_RELEASE_PROGRESS;
}

export interface DragSample {
  x: number;
  y: number;
  t: number;
}

/**
 * 放手瞬間的速度（px/s）：拿放手點跟約 windowMs 之前的位置比。
 * 不只看最後兩個事件，掉幀時才不會誤判；停住再放手則自然接近 0。
 */
export function releaseVelocity(
  samples: readonly DragSample[],
  release: DragSample,
  windowMs = FLING_SAMPLE_MS,
): { x: number; y: number } {
  const from = [...samples].reverse().find((sample) => release.t - sample.t >= windowMs) ?? samples[0];
  if (!from) {
    return { x: 0, y: 0 };
  }
  const dt = Math.max(8, release.t - from.t);
  return { x: ((release.x - from.x) / dt) * 1000, y: ((release.y - from.y) / dt) * 1000 };
}

export function isDownwardFling(
  vx: number,
  vy: number,
  dy: number,
  threshold = FLING_SPEED_PX_PER_SEC,
): boolean {
  return dy >= FLING_MIN_DOWN_PX && vy >= threshold && vy > Math.abs(vx) * 1.15;
}

export function detectSqueezeGesture(
  dx: number,
  dy: number,
  orientation: SqueezeOrientation = 'portrait',
): 'rotate' | 'slide' | 'none' {
  if (orientation === 'portrait' && dx >= ROTATE_DRAG_PX && dx > Math.abs(dy)) {
    return 'rotate';
  }
  if (orientation === 'landscape' && dx <= -ROTATE_DRAG_PX && Math.abs(dx) > Math.abs(dy)) {
    return 'rotate';
  }
  if (Math.abs(dy) >= SLIDE_START_PX && Math.abs(dy) >= Math.abs(dx)) {
    return 'slide';
  }
  return 'none';
}

export function slideSqueeze(state: SqueezeState, nextProgress: number): SqueezeState {
  if (state.rotating) {
    return state;
  }
  return { ...state, progress: Math.max(0, Math.min(1, nextProgress)) };
}

/** 開始轉向。進度會在動畫期間歸零，結束時第一張重新完全蓋住第二張。 */
export function beginRotate(state: SqueezeState): SqueezeState {
  if (state.rotating) {
    return state;
  }
  return { ...state, rotating: true };
}

export function rotateProgress(startProgress: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return startProgress * (1 - clamped);
}

export function finishRotate(state: SqueezeState): SqueezeState {
  return {
    orientation: state.orientation === 'portrait' ? 'landscape' : 'portrait',
    progress: 0,
    rotating: false,
  };
}

export class SqueezeSession {
  private state = createSqueezeState();

  snapshot(): SqueezeState {
    return { ...this.state };
  }

  slideTo(progress: number): SqueezeState {
    this.state = slideSqueeze(this.state, progress);
    return this.snapshot();
  }

  rotate(): SqueezeState {
    this.state = beginRotate(this.state);
    this.state = finishRotate(this.state);
    return this.snapshot();
  }
}
