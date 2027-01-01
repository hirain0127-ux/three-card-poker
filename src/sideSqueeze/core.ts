/**
 * 邊咪的核心（決策者 2027-01-01）：只咪最後一張（第三張），左手壓住上面的牌，右手把第三張往右抽。
 * 先看兩邊有幾個花色，重點是中間的花色有沒有出現，用來分辨 4/5、6/7/8、9/10，角標最後才看到。
 *
 * 這個檔案不匯入任何東西，整個複製就能用在別的版本（2D、3D 都行）：
 * - 距離一律是牌長的比例（0 完全蓋著，1 完全拉開），畫面自己換算成像素或 3D 單位。
 * - 牌面座標是直立的牌，左上角為原點；從牌底往牌頂露出，跟參考影片一樣。
 */

export interface SideStop {
  /** 拉開到這裡停一下。 */
  at: number;
  /** 停多久。 */
  pauseMs: number;
  /** 停完之後到這裡為止，牌走得比手指慢，讓中間的花色慢慢出來。 */
  slowUntil: number;
}

export interface SideConfig {
  /**
   * 卡點，由前到後。每張牌都停在同樣的位置，才不會從停頓猜到點數。
   * 中間的花色依牌面排版：第一個最早在 0.205（10）露出，第二個最早在 0.559（7、8）。
   */
  stops: readonly SideStop[];
  /** 慢下來時，牌的移動是手指的幾倍。 */
  slowRate: number;
  /** 拉開到這裡就整張揭曉。要早於另一頭角標露出的位置。 */
  openAt: number;
  /** 拉開的距離裡，右手往右拉的占比；其餘是左手往左。1 是左手不動。 */
  rightShare: number;
}

export const DEFAULT_SIDE_CONFIG: SideConfig = {
  stops: [
    { at: 0.2, pauseMs: 150, slowUntil: 0.33 },
    { at: 0.55, pauseMs: 300, slowUntil: 0.74 },
  ],
  slowRate: 0.6,
  openAt: 0.74,
  rightShare: 1,
};

/** pull：手指帶著右手拉開。catch：在卡點停一下。open：整張揭曉。 */
export type SideStage = 'pull' | 'catch' | 'open';

/** slide：慢慢拉到底。pull-out：快速一滑，右手把牌抽出來。 */
export type SideOpening = 'slide' | 'pull-out';

export interface SideState {
  /** 拉開的距離，牌長的比例。 */
  pull: number;
  stage: SideStage;
  catchStartedAt: number | null;
  /** 已經停過幾個卡點；推回去再拉不會重複停。 */
  stopsPassed: number;
  /** 怎麼揭曉的，畫面依此決定動畫；還沒揭曉是 null。 */
  openedBy: SideOpening | null;
}

export function createSideState(): SideState {
  return { pull: 0, stage: 'pull', catchStartedAt: null, stopsPassed: 0, openedBy: null };
}

/** 停頓的時間到了就可以繼續拉。每格畫面呼叫一次。 */
export function tickSide(state: SideState, now: number, config: SideConfig = DEFAULT_SIDE_CONFIG): SideState {
  if (state.stage !== 'catch' || state.catchStartedAt === null) {
    return state;
  }
  const { pauseMs } = config.stops[state.stopsPassed - 1]!;
  return now - state.catchStartedAt < pauseMs ? state : { ...state, stage: 'pull', catchStartedAt: null };
}

/**
 * 手指往拉開的方向移動 delta（牌長的比例），負的是推回去。
 * 手指是哪個方向由畫面決定。放手不用處理，牌停在原處。
 */
export function dragSide(
  state: SideState,
  delta: number,
  now: number,
  config: SideConfig = DEFAULT_SIDE_CONFIG,
): SideState {
  const current = tickSide(state, now, config);
  if (current.stage !== 'pull') {
    return current;
  }
  const slow = config.stops.some(({ at, slowUntil }) => current.pull >= at && current.pull < slowUntil);
  const pull = Math.max(0, current.pull + delta * (slow ? config.slowRate : 1));
  const stop = config.stops[current.stopsPassed];
  if (stop && pull >= stop.at) {
    return { ...current, pull: stop.at, stage: 'catch', catchStartedAt: now, stopsPassed: current.stopsPassed + 1 };
  }
  return pull >= config.openAt ? openSide(current) : { ...current, pull };
}

/** 整張揭曉。快速一滑時由畫面呼叫，openedBy 給 pull-out。 */
export function openSide(state: SideState, openedBy: SideOpening = 'slide'): SideState {
  return { ...state, pull: 1, stage: 'open', catchStartedAt: null, openedBy };
}

/** 兩隻手離開原位的距離，牌長的比例，往右為正。 */
export function handOffsets(
  state: SideState,
  config: SideConfig = DEFAULT_SIDE_CONFIG,
): { left: number; right: number } {
  return { left: state.pull * (config.rightShare - 1), right: state.pull * config.rightShare };
}

/** 角標可不可以讓玩家看到。false 時手和遮片都要在。 */
export function cornerShown(state: SideState): boolean {
  return state.stage === 'open';
}

/** 現在該看哪裡：兩邊、中間第一個、中間第二個。只看距離不看牌，提示文字才不會洩漏點數。 */
export type SidePhase = 'sides' | 'first' | 'second';

export function sidePhase(state: SideState, config: SideConfig = DEFAULT_SIDE_CONFIG): SidePhase {
  const [first, second] = config.stops;
  if (second && state.pull >= second.at) {
    return 'second';
  }
  return first && state.pull >= first.at ? 'first' : 'sides';
}

export interface SideBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface SideMark {
  /** side：靠長邊的花色。middle：中欄的花色。picture：人頭牌等整片的圖。 */
  kind: 'side' | 'middle' | 'picture';
  box: SideBox;
}

/** 一張牌面上有什麼、在哪裡。換牌面只要換這份資料。 */
export interface SideFace {
  width: number;
  height: number;
  cornerRadius: number;
  marks: readonly SideMark[];
  /** 兩個角標（數字加小花色）：左上、右下。 */
  corners: readonly [SideBox, SideBox];
}

/** 整張牌轉 180 度之後的牌面。角標本來就兩頭對稱，位置不變。 */
export function turnedFace(face: SideFace): SideFace {
  const turn = ({ left, right, top, bottom }: SideBox): SideBox => ({
    left: face.width - right,
    right: face.width - left,
    top: face.height - bottom,
    bottom: face.height - top,
  });
  return {
    ...face,
    marks: face.marks.map(({ kind, box }) => ({ kind, box: turn(box) })),
    corners: [turn(face.corners[1]), turn(face.corners[0])],
  };
}

export interface RevealStep {
  kind: SideMark['kind'] | 'corner';
  /** 同時出現幾個。 */
  count: number;
  /** 滑到多少開始看得到。 */
  from: number;
}

/** 這張牌從頭到尾依序會看到什麼。 */
export function revealSteps(face: SideFace, config: SideConfig = DEFAULT_SIDE_CONFIG): RevealStep[] {
  const steps: RevealStep[] = [];
  const marks = face.marks
    .map(({ kind, box }) => ({ kind, from: (face.height - box.bottom) / face.height }))
    .sort((a, b) => a.from - b.from);
  for (const { kind, from } of marks) {
    const same = steps.find((step) => step.kind === kind && Math.abs(step.from - from) < 0.001);
    if (same) {
      same.count += 1;
    } else {
      steps.push({ kind, count: 1, from });
    }
  }
  return [...steps, { kind: 'corner', count: 1, from: config.openAt }];
}

/** 先露出那一頭的角標要遮住的範圍，留一點邊，但不碰到花色。 */
export function cornerCover(face: SideFace, margin = 4): SideBox {
  const { left, right, top, bottom } = face.corners[1];
  return { left: left - margin, right: right + margin, top: top - margin, bottom: bottom + margin };
}
