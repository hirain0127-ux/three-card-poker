# Casino integration note (2027-01-01)

This branch (`casino-updates-20270101`) is the HB Casino Club version of
this table, copied back from the Casino codebase: gestures (double-tap,
swipe-up fold / Rebet), squeeze changes, JP celebration, payout
placement, top hint text placement, and refund of unsettled hands.

Deliberately NOT included (Casino shared layer, lives in the Casino
codebase, not in this repo): the HB chips wallet / server hand wiring
(`hbStorage`), cartoon glove themes and alignment, the JP winner
voice clip, card asset bundling (`cardAssets`), the lobby and the
mini-games. Files here import those Casino modules
(`../../hbStorage`, `../../../gloveThemes`, etc.), so this branch is a
faithful snapshot of the table as it runs inside HB Casino Club; to run
it standalone again, those imports need local adapters (localStorage
bankroll, default hands only). `src/main.ts` is kept as the original
standalone entry; the Casino shell boot (container mount + GPU cleanup
on destroy) was not copied over it.
