import { SHARED_FOOTER } from './sharedLayout';

/**
 * 防連點：一顆按鈕剛出現在某一格時，先不接受點擊。
 * 看的是手指按下的那一刻，所以太早按下、晚一點才放開也不算。
 */
export class ButtonSwapGuard<Name extends string> {
  private shown = new Map<Name, { x: number; since: number }>();

  /** 告知現在顯示哪些按鈕、各在哪裡。同一顆留在原位的不重新計時。 */
  update(buttons: ReadonlyArray<{ action: Name; x: number }>, now: number): void {
    this.shown = new Map(
      buttons.map(({ action, x }) => {
        const last = this.shown.get(action);
        return [action, last?.x === x ? last : { x, since: now }];
      }),
    );
  }

  accepts(action: Name, pressedAt: number): boolean {
    const button = this.shown.get(action);
    return button !== undefined && pressedAt - button.since >= SHARED_FOOTER.buttonSwapGuardMs;
  }
}
