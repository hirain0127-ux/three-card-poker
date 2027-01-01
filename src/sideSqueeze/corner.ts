/**
 * 咪角的核心（決策者 2027-01-01 19:34）：疊牌壓住不動，拇指把底下那張往右拉，只看角標。
 * 跟 core.ts 一樣不匯入任何東西，距離都是牌長的比例。
 */
export interface CornerConfig {
  /** 換到咪角時右手先輕拉這麼多，只露白邊；角標的數字要到 0.03 以後才出現。 */
  nudge: number;
  /** 角標完整露出就停住，再拉也不會多露。 */
  stopAt: number;
}

export const DEFAULT_CORNER_CONFIG: CornerConfig = { nudge: 0.02, stopAt: 0.24 };

/** 手指往拉開的方向移動 delta（牌長的比例）之後，底牌拉開多少。推回去最多回到白邊。 */
export function dragCorner(pull: number, delta: number, config: CornerConfig = DEFAULT_CORNER_CONFIG): number {
  return Math.min(config.stopAt, Math.max(config.nudge, pull + delta));
}
