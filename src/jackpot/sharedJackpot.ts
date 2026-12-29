import {
  GAME_ID,
  JACKPOT_CONTRIBUTION,
  JACKPOT_SEED,
  JACKPOT_STORAGE_KEY,
} from '../config/game';

export interface JackpotLastWin {
  game: string;
  hand: string;
  amount: number;
  at: string;
}

export interface SharedJackpotState {
  version: 1;
  amount: number;
  seed: number;
  lastWin: JackpotLastWin | null;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface JackpotWinInput {
  game?: string;
  hand: string;
  payout: number;
  fromPool: boolean;
  resetPool: boolean;
}

const memoryFallback = new Map<string, string>();

function defaultStorage(): StorageLike {
  if (typeof localStorage !== 'undefined') {
    return localStorage;
  }
  return {
    getItem(key) {
      return memoryFallback.get(key) ?? null;
    },
    setItem(key, value) {
      memoryFallback.set(key, value);
    },
  };
}

export function createDefaultJackpotState(
  seed: number = JACKPOT_SEED,
): SharedJackpotState {
  return {
    version: 1,
    amount: seed,
    seed,
    lastWin: null,
  };
}

function isLastWin(value: unknown): value is JackpotLastWin {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const win = value as JackpotLastWin;
  return (
    typeof win.game === 'string' &&
    typeof win.hand === 'string' &&
    typeof win.amount === 'number' &&
    typeof win.at === 'string'
  );
}

export function parseJackpotState(raw: string | null): SharedJackpotState | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<SharedJackpotState>;
    if (
      parsed.version !== 1 ||
      typeof parsed.amount !== 'number' ||
      typeof parsed.seed !== 'number' ||
      !Number.isFinite(parsed.amount) ||
      !Number.isFinite(parsed.seed)
    ) {
      return null;
    }
    return {
      version: 1,
      amount: parsed.amount,
      seed: parsed.seed,
      lastWin: parsed.lastWin === null || parsed.lastWin === undefined
        ? null
        : isLastWin(parsed.lastWin)
          ? parsed.lastWin
          : null,
    };
  } catch {
    return null;
  }
}

export function serializeJackpotState(state: SharedJackpotState): string {
  return JSON.stringify({
    version: 1,
    amount: state.amount,
    seed: state.seed,
    lastWin: state.lastWin,
  });
}

export function readJackpot(storage: StorageLike = defaultStorage()): SharedJackpotState {
  const parsed = parseJackpotState(storage.getItem(JACKPOT_STORAGE_KEY));
  if (parsed) {
    return parsed;
  }
  const created = createDefaultJackpotState();
  storage.setItem(JACKPOT_STORAGE_KEY, serializeJackpotState(created));
  return created;
}

function writeJackpot(state: SharedJackpotState, storage: StorageLike): SharedJackpotState {
  storage.setItem(JACKPOT_STORAGE_KEY, serializeJackpotState(state));
  return state;
}

/** 每下一注 JP，把設定的金額撥進彩池。 */
export function contributeJackpot(
  contribution: number = JACKPOT_CONTRIBUTION,
  storage: StorageLike = defaultStorage(),
): SharedJackpotState {
  const current = readJackpot(storage);
  return writeJackpot(
    {
      ...current,
      amount: current.amount + contribution,
    },
    storage,
  );
}

export function applyJackpotWin(
  input: JackpotWinInput,
  storage: StorageLike = defaultStorage(),
): SharedJackpotState {
  const current = readJackpot(storage);
  let amount = current.amount;
  if (input.fromPool) {
    amount = Math.max(0, current.amount - input.payout);
  }
  if (input.resetPool) {
    amount = current.seed;
  }
  return writeJackpot(
    {
      ...current,
      amount,
      lastWin: {
        game: input.game ?? GAME_ID,
        hand: input.hand,
        amount: input.payout,
        at: new Date().toISOString(),
      },
    },
    storage,
  );
}

export function resetJackpot(
  seed: number = JACKPOT_SEED,
  storage: StorageLike = defaultStorage(),
): SharedJackpotState {
  return writeJackpot(createDefaultJackpotState(seed), storage);
}

export function subscribeJackpot(
  onChange: (state: SharedJackpotState) => void,
): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }
  const handler = (event: StorageEvent) => {
    if (event.key !== JACKPOT_STORAGE_KEY) {
      return;
    }
    const parsed = parseJackpotState(event.newValue);
    onChange(parsed ?? readJackpot());
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
