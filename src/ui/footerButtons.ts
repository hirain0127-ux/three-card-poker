import { buttonRow } from './sharedLayout';

export type FooterButton = 'clear' | 'start' | 'rebet' | 'fold' | 'play' | 'next' | 'collect';

/**
 * 各階段底部按鈕的格位，null 是空格。
 * 棄牌、收回籌碼、重複下注、開始都在中格：手指停在同一個位置就能一路按到下一局（決策者 2026-12-30 17:58、19:19）。
 */
const SLOTS = {
  betting: ['clear', 'start', 'rebet'],
  decision: ['play', 'fold', null],
  /** 這局有籌碼可收：從賠付開始，到玩家收完為止。 */
  collectable: ['next', 'collect', null],
  settled: ['next', 'rebet', null],
} as const satisfies Record<string, ReadonlyArray<FooterButton | null>>;

/** 要顯示的按鈕與中心 x。 */
export function footerButtons(phase: keyof typeof SLOTS): Array<{ name: FooterButton; x: number }> {
  const slots: ReadonlyArray<FooterButton | null> = SLOTS[phase];
  return buttonRow(slots.length).flatMap((x, index) => {
    const name = slots[index];
    return name ? [{ name, x }] : [];
  });
}
