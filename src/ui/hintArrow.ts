import type Phaser from 'phaser';
import type { GuideArea, HintKind } from './hintLayout';

/** 方向箭頭的圖：朝右，尾端透明、頭端亮。用畫的不用字元，各家手機看起來才一樣（決策者 2027-01-01 21:56、22:04）。 */
export const ARROW_KEY = 'hint-arrow';
const WIDTH = 510;
const HEIGHT = 168;

/** 滑過去一次多久、滑幾次、最後淡出多久。 */
const SWEEP_MS = 750;
const SWEEPS = 2;
export const GUIDE_MS = SWEEP_MS * SWEEPS;
export const GUIDE_FADE_MS = 250;

/** 出現 ms 毫秒後：走到哪裡（0 起點、1 終點）、多不透明。播完是 null。calm 是減少動態，不移動。 */
export function guideFrame(ms: number, calm: boolean): { at: number; alpha: number } | null {
  if (ms >= GUIDE_MS + GUIDE_FADE_MS) {
    return null;
  }
  const leaving = 1 - Math.max(0, ms - GUIDE_MS) / GUIDE_FADE_MS;
  if (calm) {
    return { at: 0.5, alpha: Math.min(1, ms / 150) * leaving };
  }
  const sweep = Math.min(SWEEPS - 1, Math.floor(ms / SWEEP_MS));
  const t = Math.min(1, (ms - sweep * SWEEP_MS) / SWEEP_MS);
  const last = sweep === SWEEPS - 1;
  // 中間那幾次滑到底要先淡掉，才回到起點再滑
  const end = last ? leaving : Math.min(1, (1 - t) / 0.2);
  return { at: 1 - (1 - t) ** 2, alpha: Math.min(1, t / 0.2) * end };
}

/** 每種咪法剛進入時滑過一次的方向箭頭，往右、往下兩組共用這一支，位置由 area 傳進來。時間一到或手指一拉就消失，同一輪同一種咪法不再出現（決策者 2027-01-01 22:03）。 */
export class HintArrow {
  readonly image: Phaser.GameObjects.Image;
  private readonly seen = new Set<HintKind>();
  private playing: { area: GuideArea; since: number; calm: boolean } | null = null;

  constructor(scene: Phaser.Scene) {
    ensureArrowTexture(scene);
    this.image = scene.add.image(0, 0, ARROW_KEY).setVisible(false);
  }

  /** 新的一輪。 */
  reset(): void {
    this.seen.clear();
    this.stop();
  }

  start(kind: HintKind, area: GuideArea, now: number, calm: boolean): void {
    if (this.seen.has(kind)) {
      return;
    }
    this.seen.add(kind);
    this.playing = { area, since: now, calm };
    this.image.setRotation(area.way === 'down' ? Math.PI / 2 : 0).setDisplaySize(area.length, area.thickness);
    this.tick(now);
  }

  stop(): void {
    this.playing = null;
    this.image.setVisible(false);
  }

  tick(now: number): void {
    if (!this.playing) {
      return;
    }
    const { area, since, calm } = this.playing;
    const frame = guideFrame(now - since, calm);
    if (!frame) {
      this.stop();
      return;
    }
    const moved = (frame.at - 0.5) * area.travel;
    const down = area.way === 'down';
    this.image
      .setPosition(area.x + (down ? 0 : moved), area.y + (down ? moved : 0))
      .setAlpha(frame.alpha)
      .setVisible(true);
  }
}

function ensureArrowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(ARROW_KEY)) {
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const fill = ctx.createLinearGradient(0, 0, WIDTH, 0);
    fill.addColorStop(0, 'rgba(255, 190, 60, 0)');
    fill.addColorStop(0.55, 'rgba(255, 200, 70, 0.6)');
    fill.addColorStop(0.8, '#ffd35a');
    fill.addColorStop(1, '#fff6d0');
    ctx.fillStyle = fill;
    ctx.strokeStyle = fill;
    ctx.lineWidth = 16;
    ctx.lineJoin = 'round';
    const [middle, neck] = [HEIGHT / 2, WIDTH - 140];
    ctx.beginPath();
    ctx.moveTo(8, middle - 8);
    ctx.lineTo(neck, middle - 24);
    ctx.lineTo(neck, 10);
    ctx.lineTo(WIDTH - 10, middle);
    ctx.lineTo(neck, HEIGHT - 10);
    ctx.lineTo(neck, middle + 24);
    ctx.lineTo(8, middle + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  scene.textures.addCanvas(ARROW_KEY, canvas);
}
