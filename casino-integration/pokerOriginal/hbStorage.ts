// HB Casino Club chip/JP bridge for Hirain's original poker games
// (2026-12-31, server-verified hand edition). The two Phaser games
// are his original code, UI/UX, squeeze （瞇牌） and payouts
// untouched; the only wiring changed is where their storage lives
// and where the cards come from:
//
// - Their bankroll/chips key and the shared 'shared-poker-jp-v1'
//   pool read/write an in-memory cache of the server HB籌碼 wallet
//   and the one shared JP pool, so the balance is the same HB籌碼
//   earned in 跳一跳/砰砰柳丁 and the pool is shared by both tables
//   and everyone in the club. Cache writes are display-only — no
//   chip delta is ever reported to the server.
// - Cards are dealt by the server and revealed in stages, the
//   shuffle seed never leaving it: bets lock and stakes debit
//   first (pokerStartHand), then only the player's own cards are
//   revealed for the original squeeze; each Check locks
//   server-side before the next community cards show
//   (pokerAdvanceHand); the final decision locks before the dealer
//   cards reveal, and settlement replays the hand server-side
//   (pokerDecideHand, queued in a device outbox so a flaky channel
//   retries instead of losing the payout). 老大， collaborators and
//   guests all credit for real; nobody can size bets or decisions
//   against known undealt cards, mint chips, or drain the shared
//   pool on the client's word. Where the action channel cannot
//   land at all (the embedded peer route) bets cannot lock, so
//   after a short deadline the hand plays locally uncredited
//   rather than not playing at all — and if that lock lands late
//   anyway, it closes out as a fold on the next table open (cards
//   were revealed server-side, so no whole refund).
import { api } from "../api";
import {
  DEFAULT_GLOVE_ALIGNMENT,
  normalizeGloveAlignment,
  type CartoonPose,
  type GloveAlignPose,
  type GloveAlignment,
} from "./wholeHand";

export type PokerTableKey = "threecard" | "uth";

/** Which hands the squeeze shows (瞇牌手部調整， Hirain 2026-12-31):
 *  the default photographic hands, cartoon gloves, or no hands
 *  at all — card face only. (The personal uploaded-hand option
 *  was removed the same day.) */
export type SqueezeHandsMode = "default" | "cartoon" | "none";

export type CartoonHandKey =
  | "doraemon"
  | "pikachu"
  | "kitty"
  | "pikmin"
  | "superman"
  | "captain"
  | "spiderman"
  | "batman"
  | "ironman"
  | "mickey"
  | "tmnt"
  | "mario"
  | "donald"
  | "snoopy"
  | "spongebob"
  | "luigi";

let squeezeHandsMode: SqueezeHandsMode = "default";
let cartoonHand: CartoonHandKey | null = null;

export function hbSqueezeHandsMode(): SqueezeHandsMode {
  return squeezeHandsMode;
}

export function hbCartoonHand(): CartoonHandKey | null {
  return cartoonHand;
}

// The stored cartoonOffsets from the flat-glove version are
// simply no longer read here. What the tables do read is the
// shared theme-glove overlay alignment: one {x, y, scale}
// per pose for the whole original cutout picture, the same
// for all sixteen theme gloves and everyone — Hirain tuned
// it himself, then had the 疊圖校正 tool removed
// (2027-01-01); it is stored once on the server and both
// tables lay the picture at the aligned box.
let gloveAlignment: GloveAlignment = DEFAULT_GLOVE_ALIGNMENT;

export function hbGloveAlignment(pose: CartoonPose): GloveAlignPose {
  return gloveAlignment[pose];
}

/** Adopt the fixed shared alignment read by the panel, so
 *  the next table opened on this device uses it without
 *  waiting for a refresh round-trip. */
export function setHbGloveAlignment(alignment: GloveAlignment): void {
  gloveAlignment = normalizeGloveAlignment(alignment);
}

/** Pull the player's 瞇牌手部調整 choice plus the shared glove
 *  alignment; tables read it at boot (skip hand textures
 *  entirely for "none", lay the theme cutout at the aligned
 *  box for "cartoon") and at squeeze open. */
export async function refreshHbHandsMode(): Promise<void> {
  try {
    const state = await api.getHandProfile({});
    squeezeHandsMode = state.mode;
    cartoonHand = state.cartoonHand;
    gloveAlignment = normalizeGloveAlignment(state.gloveAlignment);
  } catch {
    // Keep the last known mode; default hands are the safe fallback.
  }
}

export interface JackpotLastWin {
  game: string;
  hand: string;
  amount: number;
  at: string;
}

export interface HbTcpBets {
  ante: number;
  pairPlus: number;
  sixCard: number;
  jackpot: boolean;
}

export interface HbUthBets {
  ante: number;
  trips: number;
  pairs: number;
  jackpot: boolean;
}

const BANKROLL_KEYS = new Set(["three-card-poker-bankroll-v1", "uth-chips"]);
const JACKPOT_KEY = "shared-poker-jp-v1";
const JACKPOT_SEED = 1_000_000;
const OUTBOX_KEY = "hb-casino:poker-outbox";
const OUTBOX_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
// A slow or stuck connection must never leave a player staring at
// the betting screen (same deadline the mini games use): past it
// the hand deals locally and simply is not credited.
const START_WAIT_MS = 6_000;

// Local cache the original games read synchronously.
let balance = 0;
let pool = JACKPOT_SEED;
let lastWin: JackpotLastWin | null = null;
let serverKnown = false;
let handInProgress = false;
// The server hand currently being played at each table, if its bets
// locked. Settlement reports its decision against this ticket.
const currentTicket: Record<PokerTableKey, string | null> = {
  threecard: null,
  uth: null,
};

// --- Standalone test build (決策者 2027-01-01 16:30) ------------------------
// No server behind ../api: chips and the JP pool live in this
// device's localStorage, one pool per phone, shared with nobody. New keys, so saves from the older
// standalone versions are left alone and not read back.
const STANDALONE = (api as unknown as { standalone?: boolean }).standalone === true;
const LOCAL_PREFIX = "hb-standalone:v1:";
const LOCAL_START = 200_000;
/** 低於這個數字就自動加 LOCAL_TOP_UP。 */
const LOCAL_LOW = 10_000;
const LOCAL_TOP_UP = 300_000;
const TABLE_BANKROLL_KEY: Record<PokerTableKey, string> = {
  threecard: "three-card-poker-bankroll-v1",
  uth: "uth-chips",
};
// Values localStorage refused (private mode, quota): kept for this visit.
const localUnsaved = new Map<string, string>();

function localGet(key: string): string | null {
  const pending = localUnsaved.get(key);
  if (pending !== undefined) return pending;
  try {
    return window.localStorage.getItem(LOCAL_PREFIX + key);
  } catch {
    return null;
  }
}

function localSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(LOCAL_PREFIX + key, value);
    localUnsaved.delete(key);
  } catch {
    localUnsaved.set(key, value);
  }
}

/** Read when a table opens: 200,000 for a new player, topped up when low. */
function localBankroll(key: string): string {
  const raw = localGet(key);
  const saved = raw === null || raw.trim() === "" ? NaN : Number(raw);
  const chips = Number.isFinite(saved) && saved >= 0 ? saved : LOCAL_START;
  const next = chips < LOCAL_LOW ? chips + LOCAL_TOP_UP : chips;
  if (String(next) !== raw) localSet(key, String(next));
  return String(next);
}

/** seed is always the start value: Three Card Poker resets the pool
 *  to it after a royal, while the Hold'em store writes a random one. */
function localJackpot(): string {
  try {
    const state = JSON.parse(localGet(JACKPOT_KEY) ?? "null") as {
      version?: unknown;
      amount?: unknown;
      lastWin?: JackpotLastWin | null;
    } | null;
    if (state?.version === 1 && typeof state.amount === "number" && Number.isFinite(state.amount)) {
      return JSON.stringify({
        version: 1,
        amount: Math.max(0, state.amount),
        seed: JACKPOT_SEED,
        lastWin: state.lastWin ?? null,
      });
    }
  } catch {
    // Malformed save: start the pool over.
  }
  return JSON.stringify({ version: 1, amount: JACKPOT_SEED, seed: JACKPOT_SEED, lastWin: null });
}

/** Session hook between hands (no chips on the table): returns the
 *  chips to go on with. Unchanged whenever a server is wired. */
export function hbStandaloneTopUp(game: PokerTableKey, chips: number): number {
  if (!STANDALONE || chips >= LOCAL_LOW) return chips;
  const next = chips + LOCAL_TOP_UP;
  localSet(TABLE_BANKROLL_KEY[game], String(next));
  return next;
}

const syncedListeners = new Set<() => void>();

/** Host hook: fired after a hand lands server-side, so the lobby sign can refresh. */
export function onHbPokerSynced(listener: () => void): () => void {
  syncedListeners.add(listener);
  return () => syncedListeners.delete(listener);
}

export function setHbPokerTable(_table: PokerTableKey): void {
  // Table identity travels with each hand call now; kept for the host.
}

/**
 * Seed the cache from data the lobby already loaded, so the table can
 * open instantly even before pokerWallet answers.
 */
export function seedHbPokerWallet(seedBalance: number | null, seedPool: number | null): void {
  if (serverKnown) return;
  if (seedBalance !== null) balance = seedBalance;
  if (seedPool !== null) pool = seedPool;
}

function announceJackpot(): void {
  try {
    window.dispatchEvent(
      new StorageEvent("storage", { key: JACKPOT_KEY, newValue: jackpotJson() }),
    );
  } catch {
    // StorageEvent constructor unavailable: the next refresh reads
    // the cache directly anyway.
  }
}

function jackpotJson(): string {
  return JSON.stringify({ version: 1, amount: pool, seed: JACKPOT_SEED, lastWin });
}

/**
 * Pull the authoritative wallet + pool. Snapped into the cache only
 * when no local hand movement is unaccounted for (no hand in
 * progress, settle outbox empty); otherwise the table keeps its
 * local numbers and the snap happens after the outbox lands. A pool
 * change from someone else's table is announced through the same
 * storage event the original games already subscribe to.
 */
export async function refreshHbPokerWallet(resumeGame?: PokerTableKey): Promise<void> {
  void refreshHbHandsMode();
  // resumeGame only on a fresh table open: the server closes out
  // that table's interrupted started hand first (settled as a
  // fold when undecided — its cards were already revealed).
  // Polls pass nothing and never touch a live hand.
  const state = await api.pokerWallet(resumeGame ? { resumeGame } : {});
  serverKnown = true;
  if (!handInProgress && loadOutbox().length === 0) {
    balance = state.balance;
    const poolChanged = state.jackpotPool !== pool;
    pool = state.jackpotPool;
    lastWin = state.jackpotLastWin;
    if (poolChanged) announceJackpot();
  }
  void flushHbPokerOutbox();
}

export interface HbCard {
  rank: number;
  suit: string;
}

export interface HbStartResult {
  playerCards: HbCard[];
  dealerCards: HbCard[];
  communityCards: HbCard[];
  settled: boolean;
}

export interface HbReveal {
  dealerCards: HbCard[];
  communityCards: HbCard[];
}

/** True while a server-locked hand is being played at this table. */
export function hbPokerHasLockedHand(game: PokerTableKey): boolean {
  return currentTicket[game] !== null;
}

/**
 * Scene hook at deal time: lock the bets server-side (stakes
 * debited, JP 300 fed into the shared pool) and return the player's
 * own cards the server reveals. Null — server unreachable,
 * view-only, or bets refused — means the hand deals locally
 * uncredited. A lock that lands after the deadline stays started
 * and undecided server-side, so it closes out as a fold at the
 * next table open or hand start.
 */
export async function hbPokerStartHand(
  game: PokerTableKey,
  bets: HbTcpBets | HbUthBets,
): Promise<HbStartResult | null> {
  // Standalone: no api call at all, the hand deals locally.
  if (STANDALONE) return null;
  handInProgress = true;
  currentTicket[game] = null;
  const request = api.pokerStartHand({ game, bets });
  // A late-landing lock needs no outbox entry: undecided, it
  // closes out as a fold at the next table open or hand start.
  void request.catch(() => undefined);
  try {
    const result = await Promise.race([
      request,
      new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error("server wait timed out")), START_WAIT_MS),
      ),
    ]);
    if (!result.applied || result.ticket === null) return null;
    if (!result.settled) currentTicket[game] = result.ticket;
    serverKnown = true;
    // The pool cache already includes this hand's JP contribution
    // locally once the original contribute() runs; adopting the
    // server pool here would double-count it in the tick animation,
    // so only the last-win record is adopted.
    lastWin = result.jackpotLastWin;
    return {
      playerCards: result.playerCards,
      dealerCards: result.dealerCards,
      communityCards: result.communityCards,
      settled: result.settled,
    };
  } catch {
    return null;
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/**
 * Scene hook for an Ultimate Texas Hold'em Check: lock the stage
 * decision server-side, then return the community cards it reveals
 * (flop from preflop, turn+river from flop). Retries a flaky
 * channel; null means the reveal never landed and the scene keeps
 * waiting rather than showing placeholder cards.
 */
export async function hbPokerAdvanceHand(
  from: "preflop" | "flop",
): Promise<HbCard[] | null> {
  const ticket = currentTicket.uth;
  if (!ticket) return null;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      const result = await api.pokerAdvanceHand({ ticket, from });
      if (result.applied) return result.communityCards;
      return null;
    } catch (error) {
      if (!isTransientError(error)) return null;
      await sleep(1_500);
    }
  }
  return null;
}

/**
 * Scene hook for the final decision: queue it in the outbox first
 * (so the payout lands even if this reveal never does), then lock
 * it server-side and return the dealer/community cards settlement
 * reveals. Retries a flaky channel; null means the scene keeps
 * waiting rather than showing placeholder cards.
 */
export async function hbPokerDecideHand(
  game: PokerTableKey,
  decision: string,
): Promise<HbReveal | null> {
  const ticket = currentTicket[game];
  if (!ticket) return null;
  const entries = loadOutbox();
  if (!entries.some((e) => e.ticket === ticket)) {
    entries.push({ ticket, game, decision, updatedAt: Date.now() });
    saveOutbox(entries);
  }
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      const result = await api.pokerDecideHand({
        game,
        ticket,
        decision: decision as
          | "play"
          | "fold"
          | "none"
          | "play4"
          | "play3"
          | "play2"
          | "play1",
      });
      if (!result.applied) return null;
      saveOutbox(loadOutbox().filter((e) => e.ticket !== ticket));
      syncedListeners.forEach((listener) => listener());
      return { dealerCards: result.dealerCards, communityCards: result.communityCards };
    } catch (error) {
      if (!isTransientError(error)) {
        saveOutbox(loadOutbox().filter((e) => e.ticket !== ticket));
        return null;
      }
      await sleep(1_500);
    }
  }
  scheduleFlush();
  return null;
}

/** Session hook at settlement: a locked hand's decision was already
 *  queued by hbPokerDecideHand; this just closes the local hand. */
export function hbPokerHandSettled(game: PokerTableKey, _decision: string): void {
  handInProgress = false;
  currentTicket[game] = null;
  if (!STANDALONE) scheduleFlush();
}

// --- Placeholder decks ------------------------------------------------------
// The original games deal from a full deck; undealt cards the server
// has not revealed yet are filled with distinct placeholder cards
// (never shown face-up: they are replaced by the real reveal before
// any decision that would display them).

const ALL_CARDS: HbCard[] = ["s", "h", "d", "c"].flatMap((suit) =>
  Array.from({ length: 13 }, (_, i) => ({ rank: i + 2, suit })),
);

function placeholders(known: HbCard[], count: number): HbCard[] {
  const used = new Set(known.map((c) => `${c.rank}${c.suit}`));
  return ALL_CARDS.filter((c) => !used.has(`${c.rank}${c.suit}`)).slice(0, count);
}

/** Three Card Poker deck in the original deal order (player 3,
 *  dealer 3, JP community 2, rest). */
export function hbTcpDeck(
  player: HbCard[],
  dealer: HbCard[],
  community: HbCard[],
  jackpot: boolean,
): HbCard[] {
  const known = [...player, ...dealer, ...community];
  const dealerCards = dealer.length === 3 ? dealer : placeholders(known, 3);
  const communityCards = jackpot
    ? community.length === 2
      ? community
      : placeholders([...known, ...dealerCards], 2)
    : [];
  const head = [...player, ...dealerCards, ...communityCards];
  return [...head, ...placeholders(head, 52 - head.length)];
}

/** Ultimate Texas Hold'em cards in pop order (player 2, dealer 2,
 *  flop 3, turn, river), placeholders for unrevealed cards. */
export function hbUthPopOrder(
  player: HbCard[],
  dealer: HbCard[],
  community: HbCard[],
): HbCard[] {
  const known = [...player, ...dealer, ...community];
  const dealerCards = dealer.length === 2 ? dealer : placeholders(known, 2);
  const communityCards =
    community.length === 5
      ? community
      : [...community, ...placeholders([...known, ...dealerCards], 5 - community.length)];
  return [...player, ...dealerCards, ...communityCards];
}


// --- Settle outbox ----------------------------------------------------------

interface OutboxEntry {
  ticket: string;
  game: PokerTableKey;
  decision: string;
  updatedAt: number;
}

function loadOutbox(): OutboxEntry[] {
  try {
    const raw = window.localStorage.getItem(OUTBOX_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (e): e is OutboxEntry =>
        typeof e === "object" &&
        e !== null &&
        typeof (e as OutboxEntry).ticket === "string" &&
        ((e as OutboxEntry).game === "threecard" || (e as OutboxEntry).game === "uth") &&
        typeof (e as OutboxEntry).decision === "string" &&
        typeof (e as OutboxEntry).updatedAt === "number" &&
        now - (e as OutboxEntry).updatedAt < OUTBOX_MAX_AGE_MS,
    );
  } catch {
    return [];
  }
}

function saveOutbox(entries: OutboxEntry[]): void {
  try {
    if (entries.length === 0) window.localStorage.removeItem(OUTBOX_KEY);
    else window.localStorage.setItem(OUTBOX_KEY, JSON.stringify(entries));
  } catch {
    // Storage unavailable: the in-session flush still runs.
  }
}

let flushTimer: number | null = null;
let retryDelayMs = 2_000;

function scheduleFlush(delayMs = 350): void {
  if (flushTimer !== null) return;
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void flushHbPokerOutbox();
  }, delayMs);
}

/** Transient failure (retry later) vs a deterministic server refusal
 *  (this hand can never land; drop it so it does not block the
 *  queue). Only our own server's Chinese refusals are deterministic,
 *  and the one asking to retry later （稍後再試： Play stake not
 *  coverable yet) stays transient. */
function isTransientError(error: unknown): boolean {
  if (!(error instanceof Error)) return true;
  if (/[一-鿿]/.test(error.message)) return /稍後再試/.test(error.message);
  return true;
}

let flushing = false;

/**
 * Land every queued settlement (server replay credits the return).
 * Returns how many hands settled. Stops at the first transient
 * failure; deterministic refusals drop just that hand.
 */
export async function flushHbPokerOutbox(): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  let landed = 0;
  try {
    for (;;) {
      const entry = loadOutbox()[0];
      if (!entry) break;
      try {
        await api.pokerDecideHand({
          game: entry.game,
          ticket: entry.ticket,
          decision: entry.decision as
            | "play"
            | "fold"
            | "none"
            | "play4"
            | "play3"
            | "play2"
            | "play1",
        });
        saveOutbox(loadOutbox().filter((e) => e.ticket !== entry.ticket));
        landed += 1;
        retryDelayMs = 2_000;
      } catch (error) {
        if (isTransientError(error)) {
          scheduleFlush(retryDelayMs);
          retryDelayMs = Math.min(20_000, retryDelayMs * 2);
          break;
        }
        saveOutbox(loadOutbox().filter((e) => e.ticket !== entry.ticket));
      }
    }
  } finally {
    flushing = false;
  }
  if (landed > 0) {
    syncedListeners.forEach((listener) => listener());
    void refreshHbPokerWallet().catch(() => undefined);
  }
  return landed;
}

/**
 * The StorageLike both original games now use. Bankroll/chips and JP
 * keys hit the HB cache (display only — value moves through the
 * server-locked hands above); anything else (squeeze/settings prefs
 * the originals keep per device) passes through to localStorage.
 */
export const hbStorage = {
  getItem(key: string): string | null {
    if (STANDALONE && BANKROLL_KEYS.has(key)) return localBankroll(key);
    if (STANDALONE && key === JACKPOT_KEY) return localJackpot();
    if (BANKROLL_KEYS.has(key)) return String(balance);
    if (key === JACKPOT_KEY) return jackpotJson();
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    if (STANDALONE && (BANKROLL_KEYS.has(key) || key === JACKPOT_KEY)) {
      localSet(key, value);
      return;
    }
    if (BANKROLL_KEYS.has(key)) {
      balance = Math.max(0, Math.floor(Number(value) || 0));
      return;
    }
    if (key === JACKPOT_KEY) {
      try {
        const parsed = JSON.parse(value) as {
          amount?: unknown;
          lastWin?: JackpotLastWin | null;
        };
        if (typeof parsed.amount === "number" && Number.isFinite(parsed.amount)) {
          pool = Math.max(0, Math.round(parsed.amount));
        }
        if (parsed.lastWin) lastWin = parsed.lastWin;
      } catch {
        // Malformed pool write: ignore, cache stays authoritative.
      }
      return;
    }
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Private-mode storage failure: prefs just do not persist.
    }
  },
};
