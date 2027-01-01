import {
  SQUEEZE_CATCH_PAUSE_MS,
  SQUEEZE_CATCH_PORTIONS,
  SQUEEZE_EDGE_INSET,
  SQUEEZE_FLING_MIN_DISTANCE,
  SQUEEZE_FLING_VELOCITY,
  SQUEEZE_FLING_WINDOW_MS,
  SQUEEZE_INDEX_RATIO,
  SQUEEZE_MAX_PEEK_RATIO,
  SQUEEZE_TRAVEL,
} from '../config/game';
import type { Rank } from '../rules/cards';
import { FACE_WIDTH, indexNumberBox } from '../ui/cardArt/cardLayout';

/**
 * first：只有第一張在動，露出第二張。
 * catch：第二張的角標被第一張逐步讓出，數字露出左邊約 65% 時短暫卡住。
 * second：第二張跟著動，露出第三張；第二張的數字同時慢慢開到完整。
 * done：瞇牌結束。
 */
export type SqueezeStage = 'first' | 'catch' | 'second' | 'done';

export interface SqueezeConfig {
  cardWidth: number;
  /** 第一張往右拉多遠會卡住（牌寬比例），依第二張的點數而定，見 catchRatioFor。 */
  catchRatio: number;
  /** 完整露出角標所需的牌寬比例；行程倍率是 1 時，也是第二張最後露出的比例。 */
  indexRatio: number;
  maxPeekRatio: number;
  /** 第一張最遠拉到 (indexRatio + maxPeekRatio) 的幾倍。 */
  travel: number;
  catchPauseMs: number;
}

export interface SqueezeState {
  /** 第一張離開原位的距離。 */
  card1X: number;
  /** 第二張離開原位的距離。第三張永遠不動。 */
  card2X: number;
  stage: SqueezeStage;
  catchStartedAt: number | null;
  catchTriggered: boolean;
}

/** 第一張往右拉到第二張的數字露出約 65% 的位置。每個字的寬度不同，直接用牌面實際畫的範圍算。 */
export function catchRatioFor(secondRank: Rank): number {
  const { left, right } = indexNumberBox(secondRank);
  return (left + (right - left) * SQUEEZE_CATCH_PORTIONS[secondRank]) / FACE_WIDTH - SQUEEZE_EDGE_INSET;
}

/** 第一張要拉多遠，第二張的數字才剛好整個看得到：數字右緣再留一點牌邊陰影的寬度。 */
export function numberRatioFor(secondRank: Rank): number {
  return (indexNumberBox(secondRank).right + 8) / FACE_WIDTH;
}

export const DEFAULT_SQUEEZE_CONFIG: SqueezeConfig = {
  cardWidth: 450,
  catchRatio: catchRatioFor(14),
  indexRatio: SQUEEZE_INDEX_RATIO,
  maxPeekRatio: SQUEEZE_MAX_PEEK_RATIO,
  travel: SQUEEZE_TRAVEL,
  catchPauseMs: SQUEEZE_CATCH_PAUSE_MS,
};

export function createSqueezeState(): SqueezeState {
  return { card1X: 0, card2X: 0, stage: 'first', catchStartedAt: null, catchTriggered: false };
}

/**
 * 牌往右 distance 時，在傾斜的牌組座標裡的位移。
 * 牌組整個斜放，沿牌身移動會往下滑；這裡抵銷掉，讓牌在螢幕上只左右移動。
 */
export function levelOffset(distance: number, tilt: number): { x: number; y: number } {
  return { x: distance, y: distance === 0 ? 0 : -distance * Math.tan(tilt) };
}

/** 第二、三張目前拉開的距離。 */
export function peekWidth(state: SqueezeState): { second: number; third: number } {
  return {
    second: Math.max(0, state.card1X - state.card2X),
    third: Math.max(0, state.card2X),
  };
}

export function isFullyPeeked(state: SqueezeState, config: SqueezeConfig = DEFAULT_SQUEEZE_CONFIG): boolean {
  return state.stage === 'second' && state.card2X >= config.cardWidth * config.indexRatio;
}

export function tickSqueeze(
  state: SqueezeState,
  now: number,
  config: SqueezeConfig = DEFAULT_SQUEEZE_CONFIG,
): SqueezeState {
  if (state.stage !== 'catch' || state.catchStartedAt === null) {
    return state;
  }
  return now - state.catchStartedAt < config.catchPauseMs ? state : { ...state, stage: 'second' };
}

/** 手指移動 deltaX。可以往回推；放手不需要處理，牌會停在原處。 */
export function dragSqueeze(
  state: SqueezeState,
  deltaX: number,
  now: number,
  config: SqueezeConfig = DEFAULT_SQUEEZE_CONFIG,
): SqueezeState {
  const current = tickSqueeze(state, now, config);
  if (current.stage === 'done' || current.stage === 'catch') {
    return current;
  }

  const catchAt = config.cardWidth * config.catchRatio;
  const thirdMax = config.cardWidth * config.maxPeekRatio;
  const furthest = config.cardWidth * (config.indexRatio + config.maxPeekRatio) * config.travel;
  const pull = Math.min(furthest, Math.max(0, current.card1X + deltaX));

  if (!current.catchTriggered && pull >= catchAt) {
    return { card1X: catchAt, card2X: 0, stage: 'catch', catchStartedAt: now, catchTriggered: true };
  }
  // 超過卡點之後第二張跟著走，但比第一張稍慢，拉到底時第二張的數字剛好完整露出。
  const progress = Math.max(0, pull - catchAt) / (furthest - catchAt);
  return {
    ...current,
    card1X: pull,
    card2X: progress * thirdMax,
    stage: pull >= catchAt ? 'second' : 'first',
  };
}

export function finishSqueeze(state: SqueezeState): SqueezeState {
  return { ...state, stage: 'done', catchStartedAt: null };
}

/**
 * 判斷放手時是不是快速往右滑。
 * 看放手前一小段時間的平均速度，不看單一觸控事件：手機常把幾筆觸控合併送出，
 * 單筆速度會虛高，慢慢拉也會被誤判成結束。
 */
export class FlingTracker {
  private samples: Array<{ x: number; at: number }> = [];

  constructor(
    private readonly minVelocity = SQUEEZE_FLING_VELOCITY,
    private readonly minDistance = SQUEEZE_FLING_MIN_DISTANCE,
    private readonly windowMs = SQUEEZE_FLING_WINDOW_MS,
  ) {}

  start(x: number, at: number): void {
    this.samples = [{ x, at }];
  }

  move(x: number, at: number): void {
    this.samples.push({ x, at });
    while (this.samples.length > 2 && at - this.samples[1]!.at > this.windowMs) {
      this.samples.shift();
    }
  }

  isFling(at: number): boolean {
    const last = this.samples[this.samples.length - 1];
    const recent = this.samples.filter((sample) => at - sample.at <= this.windowMs);
    const first = recent[0];
    if (!last || !first || recent.length < 2) {
      return false;
    }
    const distance = last.x - first.x;
    // 時間至少算一格畫面，避免兩筆同時送達時除以零
    const elapsed = Math.max(16, at - first.at);
    return distance >= this.minDistance && distance / elapsed >= this.minVelocity;
  }
}
