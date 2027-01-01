# Casino shared layer (2027-01-01)

The HB Casino Club shared modules both poker tables run on, copied
from the Casino codebase so this repo is usable on its own. Layout
mirrors the Casino `client/src/` tree, so relative imports inside
these files are unchanged; the table code in `src/` imports them via
`../../casino-integration/...`.

## What's here

- `pokerOriginal/hbStorage.ts` — HB籌碼 wallet / shared JP bridge,
  server-dealt staged hands, squeeze-hand mode + glove choice,
  unsettled-hand refund. Talks to the server through `../api`.
- `pokerOriginal/wholeHand.ts` — whole-hand squeeze layers and the
  locked glove alignment values.
- `pokerOriginal/cardAssets.ts` + `pokerOriginal/assets/` — court
  card SVGs and the Rye font.
- `pokerOriginal/OriginalPokerGame.tsx` — the Casino React shell
  that mounts the Phaser table (reference; needs React, not used by
  the standalone `src/main.ts` entry).
- `pokerOriginal/uth/` — Ultimate Texas Hold'em squeeze layout /
  rules / hand sprites, reused by Three Card Poker's horizontal
  squeeze of the last card.
- `gloveThemes.ts` + `assets/gloveThemes/` — the 16 cartoon glove
  themes, Hirain's original cutouts, unprocessed.
- `cartoonHands.ts` + `assets/gloveBase/` — glove base layers and
  texture glove-ifying.
- `audio.ts` + `assets/*.mp3` — shared sound, JP celebration
  fanfare/fireworks and the "Jackpaaaaaaat winner" voice clip,
  broadcast BGM. `season.ts` is the Taipei-date season check
  (pure functions only; the React hook was dropped standalone).
- `sharedImages.ts` — shared-server image loading with bundled
  fallback.
- `api.ts` — standalone adapter (see below).

## Running standalone

`npm install && npm run dev` (or `npm run build`). No server is
needed: `api.ts` stubs reject, and `hbStorage` falls back to local
uncredited play with a local bankroll/JP cache — same path as when
the Casino action channel cannot land. Gloves, squeeze, JP
celebration and sound all work locally; chips/JP just don't sync
with HB Casino Club.

## Wiring a real backend

Replace the stubs in `api.ts` with calls returning the same shapes:
`pokerWallet` (wallet + shared JP state), `pokerStartHand` (lock
bets, debit, first reveal), `pokerAdvanceHand` (next reveal after a
locked decision), `pokerDecideHand` (final reveal + settlement),
`getHandProfile` (saved squeeze-hand choice), `getSharedImages`
(shared-server glove/lobby image URLs). Keep the server dealing and
settling — the client never sizes bets against undealt cards.

Not included: the Casino lobby, mini-games （跳一跳/砰砰柳丁/匹克球/
拼圖）, player/chip data, or any credentials.
