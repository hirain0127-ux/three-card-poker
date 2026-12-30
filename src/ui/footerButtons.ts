import { buttonRow } from './sharedLayout';

export type FooterButton = 'clear' | 'start' | 'rebet' | 'fold' | 'play' | 'next';

/**
 * 各階段底部按鈕的格位，null 是空格。
 * 結算後的「重複下注」和下注時的「開始」同一格：同一個位置按兩次就開始下一局。
 */
const SLOTS = {
  betting: ['clear', 'start', 'rebet'],
  decision: ['play', 'fold'],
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
