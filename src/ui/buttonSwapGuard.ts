import { SHARED_FOOTER } from './sharedLayout';

/**
 * 防連點：一顆按鈕剛出現在某一格時，先不接受點擊。
 * 看的是手指按下的那一刻，所以太早按下、晚一點才放開也不算。
 * 發牌途中按鈕已經看得到但全部不收，牌到齊才開始算時間（決策者 2026-12-30）。
 */
export class ButtonSwapGuard<Name extends string> {
  private shown = new Map<Name, { x: number; since: number }>();
  private dealing = false;

  /** 告知現在顯示哪些按鈕、各在哪裡。同一顆留在原位的不重新計時。 */
  update(buttons: ReadonlyArray<{ action: Name; x: number }>, now: number): void {
    this.shown = new Map(
      buttons.map(({ action, x }) => {
        const last = this.shown.get(action);
        return [action, last?.x === x ? last : { x, since: now }];
      }),
    );
  }

  /** 這一階段的牌開始發：到 dealt() 之前按下的都不算。 */
  deal(): void {
    this.dealing = true;
  }

  /** 牌到齊了，顯示中的按鈕從現在開始算。沒有在發牌時什麼都不做。 */
  dealt(now: number): void {
    if (!this.dealing) {
      return;
    }
    this.dealing = false;
    this.shown.forEach((button) => {
      button.since = now;
    });
  }

  accepts(action: Name, pressedAt: number): boolean {
    const button = this.shown.get(action);
    return !this.dealing && button !== undefined && pressedAt - button.since >= SHARED_FOOTER.buttonSwapGuardMs;
  }
}
