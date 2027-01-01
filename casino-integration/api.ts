// Standalone adapter for the HB Casino Club server API (2027-01-01).
//
// Inside HB Casino Club this module is the Space action client: the
// server holds the HB籌碼 wallet, deals cards in stages and settles
// hands. Standalone there is no server, so every call rejects and
// hbStorage falls back to its local, uncredited path — the table
// plays with a local bankroll/JP cache exactly as it does when the
// Casino action channel cannot land. To wire a real backend,
// replace these stubs with calls returning the same shapes
// (pokerWallet -> wallet/JP state, pokerStartHand -> locked hand
// ticket + first reveal, pokerAdvanceHand / pokerDecideHand ->
// next reveal / settlement, getHandProfile -> saved glove choice,
// getSharedImages -> shared-server image URLs).

const unavailable = (name: string) => async (..._args: unknown[]): Promise<any> => {
  throw new Error(`casino-integration standalone: api.${name} has no server`);
};

export const api = {
  /** No server here: hbStorage keeps chips and the JP pool on this
   *  device. A real backend module simply has no such field. */
  standalone: true as const,
  getHandProfile: unavailable("getHandProfile"),
  getSharedImages: unavailable("getSharedImages"),
  pokerWallet: unavailable("pokerWallet"),
  pokerStartHand: unavailable("pokerStartHand"),
  pokerAdvanceHand: unavailable("pokerAdvanceHand"),
  pokerDecideHand: unavailable("pokerDecideHand"),
};
