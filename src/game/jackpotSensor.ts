import type { GamePhase } from './session';

export type JackpotSensorLook = 'dark' | 'lit';

/**
 * 下注時感應器保持暗燈。有押 JP 且莊家收走籌碼之後，才亮紅燈。
 * 下一局回到下注階段時燈熄滅。
 */
export function jackpotSensorLook(options: {
  phase: GamePhase;
  jackpotBet: boolean;
  accepting: boolean;
}): JackpotSensorLook {
  if (options.phase === 'betting' || options.accepting || !options.jackpotBet) {
    return 'dark';
  }
  return 'lit';
}
