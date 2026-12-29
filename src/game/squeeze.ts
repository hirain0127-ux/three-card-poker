import {
  SQUEEZE_CATCH_PAUSE_MS,
  SQUEEZE_CATCH_PORTION,
  SQUEEZE_CATCH_RATIO,
  SQUEEZE_CATCH_SIDE_RATIO,
  SQUEEZE_FLING_MIN_DISTANCE,
  SQUEEZE_FLING_VELOCITY,
  SQUEEZE_FLING_WINDOW_MS,
  SQUEEZE_GLYPH_HEIGHT,
  SQUEEZE_GLYPH_TOP,
  SQUEEZE_INDEX_RATIO,
  SQUEEZE_MAX_PEEK_RATIO,
  SQUEEZE_QUEEN_GLYPH_HEIGHT,
} from '../config/game';
import type { Rank } from '../rules/cards';

/**
 * first：只有第一張在動，露出第二張。
 * catch：第二張只露出數字的上面約 3/4，花色還看不到，短暫卡住。
 * second：第二張跟著動，露出第三張；第二張的數字同時慢慢開到完整。
 * done：咪牌結束。
 */
export type SqueezeStage = 'first' | 'catch' | 'second' | 'done';

export interface SqueezeConfig {
  cardWidth: number;
  catchRatio: number;
  /** 卡住時第一張往下讓出的牌高比例，依第二張的點數而定，見 catchDropRatio。 */
  catchDropRatio: number;
  /** 第二張最後露出的牌寬比例，數字完整可見。 */
  indexRatio: number;
  maxPeekRatio: number;
  catchPauseMs: number;
}

export interface SqueezeState {
  /** 手指拉動的距離。第一張實際畫在哪裡由 topCardOffset 決定。 */
  card1X: number;
  /** 第二張離開原位的距離。第三張永遠不動。 */
  card2X: number;
  stage: SqueezeStage;
  catchStartedAt: number | null;
  catchTriggered: boolean;
}

/**
 * 卡住時第一張往下讓出多少（牌高比例）。花色就在數字正下方，
 * 只往右拉會兩個一起露出，所以先讓出上緣，才能只看到數字的上面約 3/4。
 */
export function catchDropRatio(secondRank: Rank): number {
  const height = secondRank === 12 ? SQUEEZE_QUEEN_GLYPH_HEIGHT : SQUEEZE_GLYPH_HEIGHT;
  return SQUEEZE_GLYPH_TOP + height * SQUEEZE_CATCH_PORTION;
}

export const DEFAULT_SQUEEZE_CONFIG: SqueezeConfig = {
  cardWidth: 450,
  catchRatio: SQUEEZE_CATCH_RATIO,
  catchDropRatio: catchDropRatio(14),
  indexRatio: SQUEEZE_INDEX_RATIO,
  maxPeekRatio: SQUEEZE_MAX_PEEK_RATIO,
  catchPauseMs: SQUEEZE_CATCH_PAUSE_MS,
};

export function createSqueezeState(): SqueezeState {
  return { card1X: 0, card2X: 0, stage: 'first', catchStartedAt: null, catchTriggered: false };
}

/** 牌高與牌寬的比例。 */
const CARD_HEIGHT_RATIO = 3.5 / 2.5;

/**
 * 第一張相對於原位的位移，沿著牌身的橫向與縱向。
 * 卡住之前往下讓出第二張數字的上緣；卡住之後往右推並慢慢回到原本高度，拉到底時三張排成階梯。
 */
export function topCardOffset(
  state: SqueezeState,
  config: SqueezeConfig = DEFAULT_SQUEEZE_CONFIG,
): { x: number; y: number } {
  const catchAt = config.cardWidth * config.catchRatio;
  const furthest = config.cardWidth * (config.indexRatio + config.maxPeekRatio);
  const side = config.cardWidth * SQUEEZE_CATCH_SIDE_RATIO;
  const drop = config.cardWidth * CARD_HEIGHT_RATIO * config.catchDropRatio;
  if (state.card1X <= catchAt) {
    const progress = state.card1X / catchAt;
    return { x: side * progress, y: drop * progress };
  }
  const progress = Math.min(1, (state.card1X - catchAt) / (furthest - catchAt));
  return { x: side + (furthest - side) * progress, y: drop * (1 - progress ** 2) };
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
  const furthest = config.cardWidth * config.indexRatio + thirdMax;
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
