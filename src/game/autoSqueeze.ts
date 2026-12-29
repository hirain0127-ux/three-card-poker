import type { RevealMode } from './squeezeSettings';

/** 等發牌動畫落定，並看得到桌上三張牌背的時間。 */
export const AUTO_SQUEEZE_DELAY_MS = 900;

interface AutoSqueezeHooks {
  delay: (ms: number, run: () => void) => void;
  /** 拿起三張牌進入咪牌。 */
  openSqueeze: () => void;
  /** 不咪牌，直接亮出玩家的牌。 */
  showCards: () => void;
}

/** 發完牌自動拿起牌進咪牌，玩家不用再點任何東西。 */
export class AutoSqueeze {
  private waiting = false;
  private deal = 0;

  constructor(private readonly hooks: AutoSqueezeHooks) {}

  dealt(mode: RevealMode): void {
    this.deal += 1;
    this.waiting = mode === 'squeeze';
    if (!this.waiting) {
      this.hooks.showCards();
      return;
    }
    const deal = this.deal;
    this.hooks.delay(AUTO_SQUEEZE_DELAY_MS, () => {
      if (this.waiting && deal === this.deal) {
        this.waiting = false;
        this.hooks.openSqueeze();
      }
    });
  }

  /** 等待時改成直接開牌，就馬上亮牌，不會停在牌桌上等人點。 */
  modeChanged(mode: RevealMode): void {
    if (this.waiting && mode === 'direct') {
      this.waiting = false;
      this.hooks.showCards();
    }
  }

  /** 牌局重置，上一局的等待作廢。 */
  cancel(): void {
    this.waiting = false;
  }
}
