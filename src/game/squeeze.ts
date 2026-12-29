import {
  SQUEEZE_CATCH_PAUSE_MS,
  SQUEEZE_CATCH_RATIO,
  SQUEEZE_FLING_VELOCITY,
  SQUEEZE_MAX_PEEK_RATIO,
} from '../config/game';

export type SqueezeStage = 'first' | 'catch' | 'second' | 'done';

export interface SqueezeConfig {
  cardWidth: number;
  catchRatio: number;
  maxPeekRatio: number;
  catchPauseMs: number;
  flingVelocity: number;
}

export interface SqueezeState {
  card1X: number;
  card2X: number;
  stage: SqueezeStage;
  catchStartedAt: number | null;
  catchTriggered: boolean;
  gap: number;
}

export const DEFAULT_SQUEEZE_CONFIG: SqueezeConfig = {
  cardWidth: 300,
  catchRatio: SQUEEZE_CATCH_RATIO,
  maxPeekRatio: SQUEEZE_MAX_PEEK_RATIO,
  catchPauseMs: SQUEEZE_CATCH_PAUSE_MS,
  flingVelocity: SQUEEZE_FLING_VELOCITY,
};

export function createSqueezeState(): SqueezeState {
  return {
    card1X: 0,
    card2X: 0,
    stage: 'first',
    catchStartedAt: null,
    catchTriggered: false,
    gap: 0,
  };
}

export function peekWidth(state: SqueezeState): { second: number; third: number } {
  return {
    second: Math.max(0, state.card1X - state.card2X),
    third: Math.max(0, state.card2X),
  };
}

export function tickSqueeze(
  state: SqueezeState,
  now: number,
  config: SqueezeConfig = DEFAULT_SQUEEZE_CONFIG,
): SqueezeState {
  if (state.stage !== 'catch' || state.catchStartedAt === null) {
    return state;
  }
  if (now - state.catchStartedAt < config.catchPauseMs) {
    return state;
  }
  return {
    ...state,
    stage: 'second',
  };
}

export function dragSqueeze(
  state: SqueezeState,
  deltaX: number,
  velocityX: number,
  now: number,
  config: SqueezeConfig = DEFAULT_SQUEEZE_CONFIG,
): SqueezeState {
  const current = tickSqueeze(state, now, config);
  if (current.stage === 'done') {
    return current;
  }
  if (velocityX >= config.flingVelocity && deltaX > 8) {
    return finishSqueeze(current, config);
  }
  if (current.stage === 'catch') {
    return current;
  }

  const maxPeek = config.cardWidth * config.maxPeekRatio;
  const catchAt = config.cardWidth * config.catchRatio;

  if (current.stage === 'first') {
    const nextX = clamp(current.card1X + deltaX, 0, maxPeek);
    if (!current.catchTriggered && nextX >= catchAt) {
      return {
        card1X: catchAt,
        card2X: 0,
        stage: 'catch',
        catchStartedAt: now,
        catchTriggered: true,
        gap: catchAt,
      };
    }
    return {
      ...current,
      card1X: nextX,
      card2X: 0,
    };
  }

  const nextCard2 = clamp(current.card2X + deltaX, 0, maxPeek);
  return {
    ...current,
    card2X: nextCard2,
    card1X: nextCard2 + current.gap,
    stage: 'second',
  };
}

export function releaseSqueeze(state: SqueezeState): SqueezeState {
  return state;
}

export function finishSqueeze(
  state: SqueezeState,
  config: SqueezeConfig = DEFAULT_SQUEEZE_CONFIG,
): SqueezeState {
  const spread = config.cardWidth * 0.42;
  return {
    card1X: spread * 2,
    card2X: spread,
    stage: 'done',
    catchStartedAt: null,
    catchTriggered: state.catchTriggered,
    gap: spread,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
