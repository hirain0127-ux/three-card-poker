// Host for Hirain's original poker tables (2026-12-31). The games
// themselves are his Phaser code verbatim (./tcp, ./uth — UI/UX,
// squeeze 瞇牌， gestures, payouts all as tuned); this shell only
// mounts one into the club, feeds it the HB籌碼 wallet + shared JP
// pool through hbStorage (server-held hand seeds, staged card reveal, server-replayed
// settlement — see hbStorage.ts), and adds the two club controls the
// standalone pages never needed: back to the lobby and the broadcast
// music toggle. Portrait-first like the originals.
import { useEffect, useRef, useState } from "react";
import {
  flushHbPokerOutbox,
  hbCartoonHand,
  hbSqueezeHandsMode,
  onHbPokerSynced,
  refreshHbHandsMode,
  refreshHbPokerWallet,
  seedHbPokerWallet,
  setHbPokerTable,
  type PokerTableKey,
} from "./hbStorage";
import { ensureSharedGloveBases, ensureSharedGloveTheme } from "../sharedImages";
import { hasGloveTheme } from "../gloveThemes";

const WALLET_WAIT_MS = 2_500;
const POOL_POLL_MS = 20_000;

export function OriginalPokerGame({
  game,
  soundOn,
  onToggleSound,
  onClose,
  onChipsChanged,
  seedBalance,
  seedPool,
}: {
  game: PokerTableKey;
  soundOn: boolean;
  onToggleSound: () => void;
  onClose: () => void;
  onChipsChanged: () => void;
  seedBalance: number | null;
  seedPool: number | null;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const chipsChangedRef = useRef(onChipsChanged);
  chipsChangedRef.current = onChipsChanged;
  const seedRef = useRef({ seedBalance, seedPool });
  seedRef.current = { seedBalance, seedPool };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let cancelled = false;
    let destroy: (() => void) | null = null;
    setStatus("loading");
    setHbPokerTable(game);
    seedHbPokerWallet(seedRef.current.seedBalance, seedRef.current.seedPool);
    // Flush any queued settlements from earlier hands.
    void flushHbPokerOutbox();

    const boot = async () => {
      // Authoritative wallet/pool first, but never stare at loading
      // on a slow peer route: deltas keep a stale seed safe, and the
      // poll below reconciles the pool display. The 瞇牌手部調整 choice
      // rides along so a "不要手" player never loads hand textures.
      await Promise.race([
        (async () => {
          await Promise.all([
            refreshHbPokerWallet(game).catch(() => undefined),
            refreshHbHandsMode(),
            // Glove bases from the server's shared images, so a
            // collaborator route that cannot load bundled assets
            // still squeezes with gloves （小楊桃看不到手套，
            // 2026-12-31). Capped by the same wallet wait.
            ensureSharedGloveBases(),
          ]);
          // The worn glove theme's cutouts ride the same
          // shared channel, once the hand choice is known.
          const character = hbCartoonHand();
          if (hbSqueezeHandsMode() === "cartoon" && character && hasGloveTheme(character)) {
            await ensureSharedGloveTheme(character);
          }
        })(),
        new Promise((resolve) => window.setTimeout(resolve, WALLET_WAIT_MS)),
      ]);
      if (cancelled) return;
      try {
        if (game === "threecard") {
          const { bootThreeCardPoker } = await import("./tcp/boot");
          if (cancelled) return;
          const booted = await bootThreeCardPoker(mount);
          if (cancelled) {
            booted.destroy();
            return;
          }
          destroy = booted.destroy;
        } else {
          const { bootUltimateTexasHoldem } = await import("./uth/boot");
          if (cancelled) return;
          const booted = bootUltimateTexasHoldem(mount);
          destroy = booted.destroy;
        }
        setStatus("ready");
      } catch (error) {
        console.error(error);
        if (!cancelled) setStatus("error");
      }
    };
    void boot();

    // Someone else's table feeding/winning the shared pool shows up
    // here without reopening; queued hands flush on hide/close.
    const poll = window.setInterval(() => {
      void refreshHbPokerWallet().catch(() => undefined);
    }, POOL_POLL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        void flushHbPokerOutbox();
      } else {
        void refreshHbPokerWallet().catch(() => undefined);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    const offSynced = onHbPokerSynced(() => chipsChangedRef.current());
    // A phone under GPU/memory pressure can drop the table's WebGL
    // context mid-squeeze or at settlement (friend's crash report,
    // 2026-12-31): surface the reload path instead of a dead canvas.
    // preventDefault marks the context restorable; the reload button
    // remounts the table with fresh textures.
    const onContextLost = (event: Event) => {
      event.preventDefault();
      if (!cancelled) setStatus("error");
    };
    mount.addEventListener("webglcontextlost", onContextLost, true);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisibility);
      mount.removeEventListener("webglcontextlost", onContextLost, true);
      offSynced();
      destroy?.();
      void flushHbPokerOutbox();
    };
  }, [game, attempt]);

  return (
    <div
      className="relative h-full w-full overflow-hidden text-[#f4e4b3]"
      style={{ backgroundColor: game === "threecard" ? "#071910" : "#06261c" }}
    >
      {/* id="game" is what the original Three Card Poker measures for
          its stage height, same as its standalone page. */}
      <div
        id="game"
        ref={mountRef}
        className="absolute inset-0 touch-none select-none [&>canvas]:block [&>canvas]:mx-auto"
        aria-label={game === "threecard" ? "Three Card Poker" : "Ultimate Texas Hold'em 極限德州撲克"}
      />
      {/* No club loading overlay: the originals show their own
          loading state (UTH BootScene's 牌面載入中）, and a wrapper
          overlay was seen sticking over the finished UTH table in
          the audit probe while the game underneath was already up. */}
      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-lg">牌桌畫面中斷了，重新載入一次。籌碼和這一局的紀錄都在。</p>
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            className="rounded-full bg-[#d4b36a] px-6 py-2.5 font-black text-[#2b1c12]"
          >
            重新載入
          </button>
        </div>
      )}
      {/* Club chrome only: back + broadcast music, top-left where
          both original HUDs leave the corner free. */}
      <div className="absolute left-2.5 top-2.5 z-10 flex gap-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="回大廳"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 ring-1 ring-white/25 backdrop-blur-sm"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundOn ? "關閉音樂和音效" : "開啟音樂和音效"}
          aria-pressed={soundOn}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 ring-1 ring-white/25 backdrop-blur-sm"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
            {!soundOn && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
    </div>
  );
}
