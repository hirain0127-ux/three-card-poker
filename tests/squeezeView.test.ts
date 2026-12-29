import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RANKS, type Card, type Rank } from '../src/rules/cards';

vi.mock('phaser', () => ({ default: { Math: { DegToRad: (degrees: number) => (degrees * Math.PI) / 180 } } }));
vi.mock('../src/ui/cards', () => ({
  CARD_ASPECT: 2.5 / 3.5,
  CARD_DISPLAY_WIDTH: 218,
  ensureLargeCardTexture: (_scene: unknown, card: Card) => `large-${card.rank}${card.suit}`,
}));
vi.mock('../src/ui/hiDpi', () => ({ RENDER_SCALE: 1 }));
vi.mock('../src/ui/widgets', () => ({
  addButton: (scene: FakeScene) => ({ container: scene.make('button') }),
  addLabel: (scene: FakeScene) => scene.make('label'),
}));

const { SqueezeView } = await import('../src/ui/squeezeView');

type Handler = (pointer: unknown) => void;

/** 只記住畫面上看得出差別的屬性，其他呼叫一律忽略。 */
class FakeObject {
  x = 0;
  y = 0;
  alpha = 1;
  visible = true;
  masked = false;
  handlers = new Map<string, Handler>();

  constructor(
    readonly kind: string,
    public texture = '',
    readonly children: FakeObject[] = [],
  ) {}

  setPosition(x: number, y: number) {
    this.x = x;
    this.y = y;
    return this;
  }
  setAlpha(alpha: number) {
    this.alpha = alpha;
    return this;
  }
  setVisible(visible: boolean) {
    this.visible = visible;
    return this;
  }
  setTexture(texture: string) {
    this.texture = texture;
    return this;
  }
  setMask() {
    this.masked = true;
    return this;
  }
  setCrop() {
    this.masked = true;
    return this;
  }
  on(event: string, handler: Handler) {
    this.handlers.set(event, handler);
    return this;
  }
  setInteractive() { return this; }
  setDisplaySize() { return this; }
  setOrigin() { return this; }
  setDepth() { return this; }
  setRotation() { return this; }
  setBackgroundColor() { return this; }
  setPadding() { return this; }
  setText() { return this; }
}

class FakeScene {
  made: FakeObject[] = [];
  moves = new Map<string, Handler>();
  tweened: Array<Record<string, unknown>> = [];

  make(kind: string, texture = '', children: FakeObject[] = []) {
    const object = new FakeObject(kind, texture, children);
    this.made.push(object);
    return object;
  }
  textures = { exists: () => true };
  tweens = { add: (tween: Record<string, unknown>) => this.tweened.push(tween), killTweensOf: () => undefined };
  input = {
    on: (event: string, handler: Handler, context: unknown) => this.moves.set(event, handler.bind(context)),
  };
  add = {
    image: (_x: number, _y: number, texture: string) => this.make('image', texture),
    rectangle: () => this.make('rectangle'),
    container: (x: number, y: number, children: FakeObject[]) => this.make('container', '', children).setPosition(x, y),
  };
}

const SHADOW = 'squeeze-card-shadow';

function openWith(second: Rank) {
  const scene = new FakeScene();
  const view = new SqueezeView(scene as never, { table: { x: 0, y: 0 }, tableGap: 10, onDone: () => undefined });
  view.open([
    { rank: 13, suit: 'h' },
    { rank: second, suit: 'c' },
    { rank: 4, suit: 's' },
  ]);
  const layer = scene.made.find(({ children }) => children.some(({ texture }) => texture.startsWith('large-')))!;
  const dim = scene.made.find(({ handlers }) => handlers.has('pointerdown'))!;
  return { scene, view, layer, dim };
}

describe('the second card on screen', () => {
  let now = 0;
  beforeEach(() => {
    now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([...RANKS])('is covered by nothing but the first card, with no fade or mask, second card rank %i', (rank) => {
    const { scene, view, layer, dim } = openWith(rank);
    const madeAtOpen = scene.made.length;
    const cards = ['large-4s', `large-${rank}c`, 'large-13h'];
    const [third, second, first] = cards.map((texture) => layer.children.find((child) => child.texture === texture)!);
    const startY = layer.y;

    const pointer = (x: number) => ({ x, event: { timeStamp: now } });
    dim.handlers.get('pointerdown')!(pointer(0));
    for (let x = 2; x <= 240; x += 2) {
      now += 16;
      view.update();
      scene.moves.get('pointermove')!(pointer(x));

      // 由下到上只有三張完整牌面和各自的陰影
      expect(layer.children.map(({ texture }) => texture)).toEqual([SHADOW, cards[0], SHADOW, cards[1], SHADOW, cards[2]]);
      for (const child of [layer, ...layer.children]) {
        expect(child.alpha).toBe(1);
        expect(child.visible).toBe(true);
        expect(child.masked).toBe(false);
      }
    }
    // 真的有拉開：第一張在最右邊，接著第二張，第三張不動
    expect(first!.x).toBeGreaterThan(second!.x);
    expect(second!.x).toBeGreaterThan(third!.x);
    expect(third!.x).toBe(0);
    expect(layer.y).toBe(startY);
    // 拉的過程沒有臨時加東西，也沒有動畫去改透明度
    expect(scene.made).toHaveLength(madeAtOpen);
    expect(scene.tweened.every((tween) => !('alpha' in tween) && !('y' in tween))).toBe(true);
  });
});
