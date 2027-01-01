import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Card } from '../src/rules/cards';

vi.mock('phaser', () => ({ default: { Math: { DegToRad: (degrees: number) => (degrees * Math.PI) / 180 } } }));
vi.mock('../src/ui/cards', () => ({
  CARD_ASPECT: 2.5 / 3.5,
  CARD_DISPLAY_WIDTH: 218,
  ensureLargeBackTexture: (_scene: unknown, back: string) => `back-${back}`,
  ensureLargeCardTexture: (_scene: unknown, card: Card) => `large-${card.rank}${card.suit}`,
}));
vi.mock('../src/ui/hiDpi', () => ({ RENDER_SCALE: 1 }));
vi.mock('../src/ui/widgets', () => ({
  addButton: (scene: FakeScene, _x: number, _y: number, _w: number, _h: number, _t: string, press: () => void) => {
    scene.openAll = press;
    return { container: scene.make('button') };
  },
  addLabel: (scene: FakeScene, x: number, y: number, _text: string, size: number) =>
    scene.make('label').setPosition(x, y).setFontSize(size),
}));

const { SqueezeView } = await import('../src/ui/squeezeView');
const { numberRatioFor } = await import('../src/game/squeeze');
const { CORNER_STACK_RIGHT, SIDE_CARD, sidePose } = await import('../src/ui/sideLayout');
const { CROSS } = await import('../src/ui/cornerMove');
const { guideFrame } = await import('../src/ui/hintArrow');

type Handler = (pointer: unknown) => void;
type Tween = { targets: { progress: number }; duration?: number; onUpdate?: () => void; onComplete?: () => void };

class FakeObject {
  x = 0;
  y = 0;
  alpha = 1;
  visible = true;
  scaleX = 1;
  scaleY = 1;
  rotation = 0;
  text = '';
  fontSize = 0;
  lineSpacing = 0;
  /** 照 Phaser 的算法，行高用 Android 中文字型的 1.27 倍。 */
  style = { getTextMetrics: () => ({ fontSize: this.fontSize * 1.27 }) };
  get width() { return Math.max(...this.text.split('\n').map((line) => line.length)) * this.fontSize + 52; }
  get height() {
    const lines = this.text.split('\n').length;
    return lines * this.fontSize * 1.27 + (lines - 1) * this.lineSpacing + 20;
  }
  handlers = new Map<string, Handler>();
  constructor(readonly kind: string, public texture = '', readonly children: FakeObject[] = []) {}
  setPosition(x: number, y: number) { this.x = x; this.y = y; return this; }
  setX(x: number) { this.x = x; return this; }
  setY(y: number) { this.y = y; return this; }
  setAlpha(alpha: number) { this.alpha = alpha; return this; }
  setVisible(visible: boolean) { this.visible = visible; return this; }
  setTexture(texture: string) { this.texture = texture; return this; }
  setRotation(rotation: number) { this.rotation = rotation; return this; }
  setScale(x: number, y = x) { this.scaleX = x; this.scaleY = y; return this; }
  setFontSize(size: number) { this.fontSize = size; return this; }
  setLineSpacing(spacing: number) { this.lineSpacing = spacing; return this; }
  setText(text: string) { this.text = text; return this; }
  on(event: string, handler: Handler) { this.handlers.set(event, handler); return this; }
  setInteractive() { return this; }
  setDisplaySize() { return this; }
  setOrigin() { return this; }
  setDepth() { return this; }
  setBackgroundColor() { return this; }
  setPadding() { return this; }
}

class FakeScene {
  made: FakeObject[] = [];
  moves = new Map<string, Handler>();
  tweened: Tween[] = [];
  openAll = () => undefined as void;
  make(kind: string, texture = '', children: FakeObject[] = []) {
    const object = new FakeObject(kind, texture, children);
    this.made.push(object);
    return object;
  }
  textures = { exists: () => true };
  tweens = { add: (tween: Tween) => this.tweened.push(tween), killTweensOf: () => undefined };
  input = { on: (event: string, handler: Handler, context: unknown) => this.moves.set(event, handler.bind(context)) };
  add = {
    image: (_x: number, _y: number, texture: string) => this.make('image', texture),
    rectangle: () => this.make('rectangle'),
    container: (x: number, y: number, children: FakeObject[]) => this.make('container', '', children).setPosition(x, y),
  };
  /** 把排隊中的動畫全部播完，包括播完才接著排的。 */
  play() {
    for (let tween = this.tweened.shift(); tween; tween = this.tweened.shift()) {
      tween.targets.progress = 1;
      tween.onUpdate?.();
      tween.onComplete?.();
    }
  }
}

const SIDE_ROTATION = -Math.PI / 2;
const EVERY_RANK = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;

let now = 0;
beforeEach(() => {
  now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => vi.restoreAllMocks());

function setup(seen: Card = { rank: 9, suit: 'c' }, lifted = true, last: Card = { rank: 8, suit: 's' }) {
  const scene = new FakeScene();
  const onDone = vi.fn();
  const view = new SqueezeView(scene as never, { table: { x: 0, y: 0 }, tableGap: 10, onDone });
  view.open([{ rank: 13, suit: 'h' }, seen, last], 'red');
  if (lifted) scene.play();
  const layer = scene.made.find(({ children }) => children.filter(({ texture }) => texture === 'squeeze-card-shadow').length >= 3)!;
  const card = (texture: string) => layer.children.find((child) => child.texture === texture)!;
  const dim = scene.made.find(({ handlers }) => handlers.has('pointerdown'))!;
  let at = { x: 0, y: 0 };
  const pointer = () => ({ ...at, event: { timeStamp: now } });
  const press = (x = 0, y = 0) => { at = { x, y }; dim.handlers.get('pointerdown')!(pointer()); };
  const move = (dx: number, dy = 0, ms = 16) => {
    at = { x: at.x + dx, y: at.y + dy };
    now += ms;
    view.update();
    scene.moves.get('pointermove')!(pointer());
  };
  const release = () => scene.moves.get('pointerup')!(pointer());
  /** 在同一個地方快速點兩下。 */
  const doubleTap = () => {
    for (let i = 0; i < 2; i += 1) {
      now += 100;
      press(300, 700);
      now += 40;
      release();
    }
  };
  const next = () => {
    doubleTap();
    scene.play();
  };
  /** 橫拉到看見第二張。 */
  const seeSecond = () => {
    press();
    for (let i = 0; i < 30; i += 1) move(2);
    release();
  };
  const enterLast = () => {
    seeSecond();
    next();
    next();
  };
  const swipe = (dx: number, dy: number) => {
    now += 1000;
    press(360, 600);
    for (let i = 0; i < 5; i += 1) move(dx / 5, dy / 5, 10);
    release();
    scene.play();
  };
  /** 邊咪的兩隻手直接放在最外層。 */
  const hands = () => scene.made.find(({ children }) => children.includes(layer))!.children
    .filter(({ texture, visible, alpha }) => /^(side|corner)-hand-/.test(texture) && visible && alpha > 0);
  return { scene, view, onDone, layer, press, move, release, enterLast, seeSecond, doubleTap, next, swipe, hands,
    hint: () => scene.made.find(({ kind }) => kind === 'label')!.text,
    arrow: () => scene.made.find(({ texture }) => texture === 'hint-arrow')!,
    label: () => scene.made.find(({ kind }) => kind === 'label')!,
    get third() { return card(`large-${last.rank}${last.suit}`); }, get second() { return card(`large-${seen.rank}${seen.suit}`); }, get first() { return card('large-13h'); } };
}

describe('squeezing the last card from the side', () => {
  it('lays the cards sideways in one stack that covers the third card', () => {
    const { enterLast, layer, first, second, third } = setup();
    enterLast();
    expect(layer.rotation).toBeCloseTo(-Math.PI / 2, 6);
    for (const card of [first, second, third]) expect([card.x, card.y]).toEqual([0, 0]);
  });

  it('pulls only the third card, to the right, and further than the finger goes', () => {
    const { enterLast, layer, press, move, first, second, third } = setup();
    enterLast();
    now += 1000;
    const at = layer.x;
    press();
    move(30);
    // 牌轉了 90 度，本地 y 就是畫面的右；手指走 1，牌走 2.4
    expect(third.y * layer.scaleX).toBeCloseTo(72, 6);
    expect([first.y, second.y, layer.x]).toEqual([0, 0, at]);
  });

  it('keeps the card where it is on release and lets it be pushed back', () => {
    const { enterLast, press, move, release, third } = setup();
    enterLast();
    press();
    move(60);
    move(0, 0, 500);
    release();
    const held = third.y;
    expect(held).toBeGreaterThan(0);
    press();
    move(-20);
    expect(third.y).toBeLessThan(held);
  });

  it('opens the card after a slow pull and puts the three cards back once', () => {
    const { enterLast, scene, press, move, onDone, view } = setup();
    enterLast();
    press();
    for (let i = 0; i < 400 && scene.tweened.length === 0; i += 1) move(3);
    expect(onDone).not.toHaveBeenCalled();
    scene.play();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(view.visible).toBe(false);
  });

  it('opens at once on a fast swipe to the right', () => {
    const { enterLast, scene, press, move, release, onDone } = setup();
    enterLast();
    press();
    for (let i = 0; i < 4; i += 1) move(40, 0, 10);
    release();
    scene.play();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('does not take a short slow stroke for a fast swipe', () => {
    const { enterLast, scene, press, move, release, onDone } = setup();
    enterLast();
    press();
    for (let i = 0; i < 25; i += 1) move(4, 0, 32);
    release();
    scene.play();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('can still be opened with the button, also while the card is being shown', () => {
    const { enterLast, scene, press, move, onDone } = setup();
    enterLast();
    press();
    for (let i = 0; i < 400 && scene.tweened.length === 0; i += 1) move(3);
    scene.openAll();
    scene.play();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('starts the next hand covered again, in the usual slide', () => {
    const { enterLast, scene, press, move, view, layer, hands } = setup();
    enterLast();
    press();
    move(60);
    scene.openAll();
    scene.play();
    view.open([{ rank: 2, suit: 'h' }, { rank: 3, suit: 'c' }, { rank: 4, suit: 's' }], 'red');
    scene.play();
    expect(layer.rotation).toBeCloseTo(0, 6);
    expect(layer.children.every(({ y }) => Math.abs(y) < 5)).toBe(true);
    expect(hands()).toEqual([]);
  });

  it('keeps the left hand still and moves the right hand with the card', () => {
    const { enterLast, press, move, hands } = setup();
    enterLast();
    const before = hands().map(({ x }) => x);
    expect(before).toHaveLength(3);
    press();
    move(30);
    const moved = hands().map(({ x }, index) => x - before[index]!);
    expect(moved.sort((a, b) => a - b)).toEqual([0, expect.closeTo(72, 6), expect.closeTo(72, 6)]);
    expect(SIDE_CARD.length).toBeGreaterThan(50);
  });
});

describe('changing the way the last card is squeezed', () => {
  const LANDSCAPE = (73 * Math.PI) / 180;
  const SIDE = -Math.PI / 2;

  it('goes slide, landscape, side, corner, open, one double tap at a time', () => {
    const { seeSecond, next, layer, onDone } = setup();
    seeSecond();
    next();
    expect(layer.rotation).toBeCloseTo(LANDSCAPE, 6);
    next();
    expect(layer.rotation).toBeCloseTo(SIDE, 6);
    next();
    expect(layer.x).toBeCloseTo(sidePose(CORNER_STACK_RIGHT).x, 6);
    expect(onDone).not.toHaveBeenCalled();
    next();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('pulls only to the whole number of the second card when it has not been seen yet, then gathers', () => {
    const { doubleTap, scene, layer, first, second, third } = setup({ rank: 10, suit: 'c' });
    doubleTap();
    const spread = scene.tweened.shift()!;
    let furthest = 0;
    for (const progress of [0.3, 0.7, 1]) {
      spread.targets.progress = progress;
      spread.onUpdate!();
      furthest = Math.max(furthest, first.x);
      // 第三張一點都不能露
      expect(second.x - third.x).toBe(0);
    }
    expect(furthest).toBeCloseTo(472 * numberRatioFor(10), 6);
    expect(furthest).toBeLessThan(472 * 0.16);
    spread.onComplete!();
    const look = scene.tweened[0] as unknown as { duration: number };
    expect(look.duration).toBe(500);
    scene.play();
    expect(layer.rotation).toBeCloseTo(LANDSCAPE, 6);
    expect([first.x, first.y]).toEqual([0, 0]);
  });

  it('gathers straight away when the second number can already be seen', () => {
    const { seeSecond, doubleTap, scene, first, layer } = setup();
    seeSecond();
    const seen = first.x;
    expect(seen).toBeGreaterThan(0);
    now += 1000;
    doubleTap();
    const gather = scene.tweened.at(-1)!;
    for (const progress of [0.1, 0.5, 0.9]) {
      gather.targets.progress = progress;
      gather.onUpdate!();
      expect(first.x).toBeLessThan(seen);
    }
    expect(layer.rotation).toBeGreaterThan(0);
  });

  it('opens at once when the corner of the third card has already been seen', () => {
    const { press, move, release, next, onDone } = setup();
    press();
    for (let i = 0; i < 200; i += 1) move(2);
    release();
    now += 1000;
    next();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('remembers taps made while the cards are still moving', () => {
    const { doubleTap, scene, layer } = setup(undefined, false);
    doubleTap();
    scene.play();
    expect(layer.rotation).toBeCloseTo(LANDSCAPE, 6);
    doubleTap();
    now += 1000;
    doubleTap();
    scene.play();
    expect(layer.visible).toBe(true);
  });

  it('does not take one tap, or two drags, for a double tap', () => {
    const { press, release, move, scene, layer } = setup();
    press();
    now += 40;
    release();
    now += 1000;
    for (let i = 0; i < 2; i += 1) {
      press();
      for (let j = 0; j < 15; j += 1) move(0, 3);
      release();
    }
    scene.play();
    expect(layer.rotation).toBeCloseTo(0, 6);
  });

  it('no longer turns upright on a pull to the left, nor changes on a pull down', () => {
    const { seeSecond, next, press, move, release, scene, layer } = setup();
    seeSecond();
    now += 1000;
    press();
    for (let i = 0; i < 40; i += 1) move(0, 5);
    release();
    scene.play();
    expect(layer.rotation).toBeCloseTo(0, 6);
    now += 1000;
    next();
    now += 1000;
    press(500);
    for (let i = 0; i < 40; i += 1) move(-5);
    release();
    scene.play();
    expect(layer.rotation).toBeCloseTo(LANDSCAPE, 6);
  });

  it.each([['right', 200, 0], ['left', -200, 0], ['down', 0, 200]])('opens on a fast swipe %s in every way', (_name, dx, dy) => {
    for (const taps of [0, 1, 2, 3]) {
      const { seeSecond, next, swipe, onDone } = setup();
      seeSecond();
      for (let i = 0; i < taps; i += 1) next();
      swipe(dx, dy);
      expect(onDone, `after ${taps} changes`).toHaveBeenCalledTimes(1);
    }
  });

  it('covers the third card again after each change', () => {
    const { seeSecond, next, press, move, release, third, first, second } = setup();
    seeSecond();
    next();
    now += 1000;
    press();
    for (let i = 0; i < 20; i += 1) move(0, 5);
    release();
    expect(first.x).toBeGreaterThan(0);
    now += 1000;
    next();
    expect([first, second, third].map(({ x, y }) => [x, y])).toEqual([[0, 0], [0, 0], [0, 0]]);
  });

  // 決策者 2027-01-01 20:09：所有牌都轉
  it.each(EVERY_RANK)('turns a third card of rank %i round only in the side squeeze, out of sight, and back on the way to the table', (rank) => {
    const { seeSecond, next, scene, doubleTap, press, move, third, first, second, layer } = setup(undefined, true, { rank, suit: 's' });
    expect(third.rotation).toBe(0);
    seeSecond();
    expect(third.rotation).toBe(0);
    next();
    expect(third.rotation).toBe(0);
    doubleTap();
    for (let tween = scene.tweened.shift(); tween; tween = scene.tweened.shift()) {
      tween.targets.progress = 0.5;
      tween.onUpdate?.();
      if (third.rotation !== 0) expect([third.x, third.y, first.x, first.y]).toEqual([0, 0, 0, 0]);
      tween.targets.progress = 1;
      tween.onUpdate?.();
      tween.onComplete?.();
    }
    expect(layer.rotation).toBeCloseTo(SIDE, 6);
    expect(Math.abs(third.rotation)).toBeCloseTo(Math.PI, 6);
    expect([first.rotation, second.rotation]).toEqual([0, 0]);
    now += 1000;
    press();
    for (let i = 0; i < 20; i += 1) move(3);
    scene.openAll();
    const back = scene.tweened.find(({ targets }) => (targets as unknown) === third) as unknown as { rotation: number };
    expect(back.rotation).toBe(0);
  });

  it('covers the third card before the hands let go of its corner', () => {
    const { seeSecond, next, press, move, release, doubleTap, scene, layer, first } = setup();
    seeSecond();
    next();
    now += 1000;
    press();
    for (let i = 0; i < 20; i += 1) move(0, 5);
    release();
    now += 1000;
    doubleTap();
    for (let tween = scene.tweened.shift(); tween; tween = scene.tweened.shift()) {
      for (const progress of [0.2, 0.5, 0.8, 1]) {
        tween.targets.progress = progress;
        tween.onUpdate?.();
        if (Math.abs(layer.rotation - LANDSCAPE) > 0.001) expect([first.x, first.y]).toEqual([0, 0]);
      }
      tween.onComplete?.();
    }
    expect(layer.rotation).toBeCloseTo(SIDE, 6);
  });

  // 決策者 2027-01-01 18:40：先全部收起來，不要往左旋轉，收完直接放下來
  it('gathers first, then puts the cards straight down for the side squeeze without turning or flying', () => {
    const { seeSecond, next, press, move, release, doubleTap, scene, layer, first, second, third, hands } = setup();
    seeSecond();
    next();
    now += 1000;
    press();
    for (let i = 0; i < 20; i += 1) move(0, 5);
    release();
    now += 1000;
    const start = { x: layer.x, y: layer.y };
    let putDown = 0;
    let gathered = false;
    const check = () => {
      if (Math.abs(layer.rotation - LANDSCAPE) < 1e-6) {
        expect(gathered).toBe(false);
        expect([layer.x, layer.y]).toEqual([start.x, start.y]);
        return;
      }
      gathered = true;
      expect(layer.rotation).toBeCloseTo(SIDE, 6);
      expect(layer.x).toBeCloseTo(sidePose().x, 6);
      expect(Math.abs(layer.y - sidePose().y)).toBeLessThanOrEqual(20);
      for (const card of [first, second, third]) expect([card.x, card.y]).toEqual([0, 0]);
      expect(hands().map(({ alpha }) => alpha)).toEqual([1, 1, 1]);
    };
    doubleTap();
    for (let tween = scene.tweened.shift(); tween; tween = scene.tweened.shift()) {
      check();
      if (gathered) putDown += tween.duration!;
      for (const progress of [0.1, 0.3, 0.5, 0.7, 0.9, 1]) {
        tween.targets.progress = progress;
        tween.onUpdate?.();
        check();
      }
      tween.onComplete?.();
      check();
    }
    expect(gathered).toBe(true);
    expect(putDown).toBeLessThanOrEqual(150);
    // 放下就能咪
    now += 1000;
    press();
    move(30);
    expect(third.y * layer.scaleX).toBeCloseTo(72, 6);
  });

  it('still stops at 20% and 55% and opens at 74% of the bigger card', () => {
    const { enterLast, scene, press, move, third, layer } = setup(undefined, true, { rank: 7, suit: 's' });
    enterLast();
    now += 1000;
    press();
    const held = new Map<number, number>();
    let furthest = 0;
    for (let i = 0; i < 900 && scene.tweened.length === 0; i += 1) {
      move(2);
      const pull = (third.y * layer.scaleX) / SIDE_CARD.length;
      if (scene.tweened.length > 0) break;
      furthest = pull;
      held.set(Number(pull.toFixed(4)), (held.get(Number(pull.toFixed(4))) ?? 0) + 1);
    }
    expect([...held].filter(([, count]) => count > 3).map(([pull]) => pull)).toEqual([0.2, 0.55]);
    expect(furthest).toBeGreaterThan(0.73);
    expect(furthest).toBeLessThan(0.74);
  });

  // 決策者 2027-01-01 18:49：靈敏度 2 倍；停頓和快滑的門檻不變
  it('stops at 20% and 55% for as long as before, however far one move goes', () => {
    const { enterLast, scene, press, move, third, layer } = setup();
    enterLast();
    now += 1000;
    press();
    const pull = () => (third.y * layer.scaleX) / SIDE_CARD.length;
    for (const [at, pause] of [[0.2, 150], [0.55, 300]] as const) {
      for (let i = 0; i < 20 && pull() < at; i += 1) move(140, 0, 400);
      expect(pull()).toBeCloseTo(at, 6);
      move(5, 0, pause - 10);
      expect(pull()).toBeCloseTo(at, 6);
      move(5, 0, 20);
      expect(pull()).toBeGreaterThan(at);
    }
    expect(scene.tweened).toHaveLength(0);
  });

  it('does not take an ordinary pull for a fast swipe, though the card now runs ahead of the finger', () => {
    const { enterLast, scene, press, move, release, third, layer, onDone } = setup();
    enterLast();
    now += 1000;
    press();
    // 手指每毫秒 0.8，是門檻 1.6 的一半；牌每毫秒走 1.9，用牌算就會誤判
    for (let i = 0; i < 10; i += 1) move(12.8, 0, 16);
    release();
    scene.play();
    expect(onDone).not.toHaveBeenCalled();
    expect((third.y * layer.scaleX) / SIDE_CARD.length).toBeCloseTo(0.2, 1);
  });

  it('tells the player about the double tap in every way', () => {
    const { seeSecond, next, hint } = setup();
    expect(hint()).not.toContain('往右');
    seeSecond();
    expect(hint()).toContain('點兩下換咪牌方式');
    next();
    expect(hint()).toContain('點兩下換咪牌方式');
    next();
    expect(hint()).toContain('點兩下 咪角');
    next();
    expect(hint()).toBe('點兩下開牌\n快速拉 直接開牌');
  });

  // 決策者 2027-01-01 18:54
  // 決策者 2027-01-01 18:59
  it('says in every way and at every moment that a fast pull opens the cards', () => {
    const { press, move, release, seeSecond, next, hint } = setup();
    const ends = () => expect(hint().endsWith('\n快速拉 直接開牌')).toBe(true);
    ends();
    seeSecond();
    ends();
    next();
    ends();
    next();
    ends();
    const other = setup();
    other.press();
    for (let i = 0; i < 200; i += 1) other.move(2);
    expect(other.hint()).toBe('點兩下開牌\n快速拉 直接開牌');
    now += 1000;
    press();
    for (let i = 0; i < 20; i += 1) {
      move(8);
      ends();
    }
    release();
  });

  it('writes the side hint in one size at one height, the same for every card', () => {
    const shown = ([7, 8] as const).map((rank) => {
      const { seeSecond, next, press, move, label, view, scene } = setup(undefined, true, { rank, suit: 's' });
      const usual = { size: label().fontSize, y: label().y };
      seeSecond();
      next();
      expect({ size: label().fontSize, y: label().y }).toEqual(usual);
      next();
      // 測試環境是 375x667 的矮畫面，四行縮到剛好不碰手；放得下時是 52（見 hintLayout）
      const { fontSize } = label();
      const top = () => label().y - label().height / 2;
      const y = top();
      expect(fontSize).toBeGreaterThanOrEqual(40);
      const texts = [label().text];
      now += 1000;
      press();
      for (let i = 0; i < 60; i += 1) {
        move(4, 0, 50);
        texts.push(label().text);
        expect(label().fontSize).toBe(fontSize);
        expect(top()).toBeCloseTo(y, 6);
      }
      scene.openAll();
      scene.play();
      view.open([{ rank: 2, suit: 'h' }, { rank: 3, suit: 'c' }, { rank: 4, suit: 's' }], 'red');
      scene.play();
      expect({ size: label().fontSize, y: label().y }).toEqual(usual);
      return texts;
    });
    expect(shown[0]).toEqual(shown[1]);
    // 拉過兩個停頓點，字也不換
    expect(new Set(shown[0])).toEqual(new Set(['吹？還是頂？\n點兩下 咪角\n快速拉 直接開牌']));
  });
});

// 決策者 2027-01-01 22:03、22:04
describe('the arrow that shows which way to pull', () => {
  const pass = (table: ReturnType<typeof setup>, ms: number) => { now += ms; table.view.update(); };
  const toCorner = (table: ReturnType<typeof setup>) => { now += 1000; table.next(); };
  const ENTER = {
    slide: () => undefined,
    last: (table: ReturnType<typeof setup>) => { table.seeSecond(); table.next(); },
    side: (table: ReturnType<typeof setup>) => table.enterLast(),
    corner: (table: ReturnType<typeof setup>) => { table.enterLast(); toCorner(table); },
  };
  const KINDS = ['slide', 'last', 'side', 'corner'] as const;

  it.each(KINDS)('slides in the %s squeeze on entering, and fades out after about 1.5 s', (kind) => {
    const table = setup();
    ENTER[kind](table);
    const arrow = table.arrow();
    expect([arrow.visible, Math.abs(arrow.rotation)]).toEqual([true, kind === 'last' ? Math.PI / 2 : 0]);
    pass(table, 200);
    const from = { x: arrow.x, y: arrow.y };
    pass(table, 300);
    // 沿著拉的方向走
    expect(arrow.x > from.x).toBe(kind !== 'last');
    expect(arrow.y > from.y).toBe(kind === 'last');
    pass(table, 980);
    expect([arrow.visible, arrow.alpha]).toEqual([true, 1]);
    pass(table, 120);
    expect(arrow.visible).toBe(true);
    expect(arrow.alpha).toBeLessThan(0.7);
    pass(table, 200);
    expect(arrow.visible).toBe(false);
    pass(table, 5000);
    expect(arrow.visible).toBe(false);
  });

  it.each(KINDS)('goes at once when the finger starts to pull in the %s squeeze, and stays away for the rest of the hand', (kind) => {
    const table = setup();
    ENTER[kind](table);
    pass(table, 300);
    table.press(300, 700);
    expect(table.arrow().visible).toBe(true);
    table.move(kind === 'last' ? 0 : 10, kind === 'last' ? 10 : 0);
    expect(table.arrow().visible).toBe(false);
    table.move(-10, 0);
    table.release();
    pass(table, 300);
    expect(table.arrow().visible).toBe(false);
  });

  it('comes once in each squeeze of a hand, and again in the next hand', () => {
    const table = setup();
    const starts: number[] = [];
    let before = false;
    const play = () => {
      for (const step of [() => table.seeSecond(), () => table.next(), () => table.next(), () => toCorner(table)]) {
        for (let i = 0; i < 100; i += 1) {
          pass(table, 20);
          const { visible, rotation } = table.arrow();
          if (visible && !before) starts.push(Math.round(Math.abs(rotation)));
          before = visible;
        }
        step();
      }
      pass(table, 20);
      if (table.arrow().visible) starts.push(0);
      pass(table, 5000);
      before = false;
    };
    play();
    // 往右咪、往下咪、邊咪、咪角各一次
    expect(starts).toEqual([0, 2, 0, 0]);
    table.scene.openAll();
    table.scene.play();
    expect(table.arrow().visible).toBe(false);
    table.view.hide();
    table.view.open([{ rank: 2, suit: 'h' }, { rank: 3, suit: 'c' }, { rank: 4, suit: 's' }], 'red');
    expect(table.arrow().visible).toBe(false);
    table.scene.play();
    expect(table.arrow().visible).toBe(true);
  });

  it('leaves with the squeeze when the cards are opened or the next squeeze starts', () => {
    const table = setup();
    expect(table.arrow().visible).toBe(true);
    table.doubleTap();
    expect(table.arrow().visible).toBe(false);
    const other = setup();
    other.scene.openAll();
    expect(other.arrow().visible).toBe(false);
  });

  it('stands still when the phone asks for less motion, and fades out at the same time', () => {
    const spots = [0, 200, 700, 1400].map((ms) => guideFrame(ms, true)!);
    expect(new Set(spots.map(({ at }) => at)).size).toBe(1);
    expect(spots.slice(1).every(({ alpha }) => alpha === 1)).toBe(true);
    expect(guideFrame(1600, true)!.alpha).toBeLessThan(0.7);
    expect(guideFrame(1750, true)).toBeNull();
  });
});

// 決策者 2027-01-01 19:34
describe('the corner squeeze', () => {
  const enterCorner = (table: ReturnType<typeof setup>) => {
    table.enterLast();
    now += 1000;
    table.next();
    now += 1000;
  };
  const pullOf = ({ third, layer }: ReturnType<typeof setup>) => (third.y * layer.scaleX) / SIDE_CARD.length;

  it('keeps one left hand on the cards all the way from the side squeeze', () => {
    const table = setup();
    table.enterLast();
    now += 1000;
    table.press();
    for (let i = 0; i < 12; i += 1) table.move(4);
    table.release();
    now += 1000;
    const left = table.hands().find(({ texture }) => texture === 'side-hand-left')!;
    const gap = left.x - table.layer.x;
    table.doubleTap();
    const cross = table.scene.tweened[0]!;
    expect(cross.duration).toBe(660);
    const grips = new Set<string>();
    let covered = pullOf(table);
    for (let ms = 0; ms <= CROSS.nudge; ms += 10) {
      cross.targets.progress = ms / CROSS.nudge;
      cross.onUpdate!();
      const lefts = table.hands().filter(({ texture }) => texture.includes('left'));
      expect(lefts).toEqual([left]);
      expect(left.texture).toBe('side-hand-left');
      expect(left.x - table.layer.x).toBeCloseTo(gap, 6);
      expect([left.alpha, table.layer.rotation]).toEqual([1, SIDE_ROTATION]);
      // 收齊的時候第三張只會越蓋越多
      if (ms <= CROSS.back) {
        expect(pullOf(table)).toBeLessThanOrEqual(covered + 1e-9);
        covered = pullOf(table);
      }
      table.hands().filter(({ texture }) => texture.includes('right')).forEach(({ texture }) => grips.add(texture.replace('-loose', '')));
    }
    expect([...grips].sort()).toEqual([
      'corner-hand-right-back', 'corner-hand-right-front', 'side-hand-right-back', 'side-hand-right-front',
    ]);
    expect(pullOf(table)).toBeCloseTo(0.02, 6);
  });

  it('pulls the bottom card to 0.24 of its length and no further, with everything else still', () => {
    const table = setup();
    enterCorner(table);
    const { first, second, layer, press, move, scene, onDone } = table;
    const at = layer.x;
    press(100, 700);
    // 手指走 96，底牌才走 16；邊咪會走 230
    for (let i = 0; i < 32; i += 1) move(3);
    expect(pullOf(table) * SIDE_CARD.length).toBeCloseTo(0.02 * SIDE_CARD.length + 96 * (2.4 / 10), 6);
    for (let i = 0; i < 160; i += 1) move(3);
    expect(pullOf(table)).toBeCloseTo(0.24, 6);
    expect([first.y, second.y, layer.x]).toEqual([0, 0, at]);
    for (let i = 0; i < 200; i += 1) move(-3);
    expect(pullOf(table)).toBeCloseTo(0.02, 6);
    scene.play();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('opens on a fast swipe, and not on a slow pull that runs into the stop', () => {
    for (const [step, ms, opened] of [[40, 10, 1], [12.8, 16, 0], [4, 32, 0]] as const) {
      const table = setup();
      enterCorner(table);
      table.press(300, 700);
      for (let i = 0; i < 10; i += 1) table.move(step, 0, ms);
      table.release();
      table.scene.play();
      expect(table.onDone, `${step} per ${ms} ms`).toHaveBeenCalledTimes(opened);
    }
  });

  it('never takes a long slow pull for a swipe, however far the finger goes', () => {
    for (const [step, ms] of [[3, 33], [6, 16], [12, 16]] as const) {
      const table = setup();
      enterCorner(table);
      table.press(100, 700);
      for (let moved = 0; moved < 600; moved += step) table.move(step, 0, ms);
      table.release();
      table.scene.play();
      expect(pullOf(table)).toBeCloseTo(0.24, 6);
      expect(table.onDone, `${step} per ${ms} ms`).not.toHaveBeenCalled();
    }
  });

  it('reaches the stop after 550 units, 298 px on a 390 wide phone, and a pull that long is no swipe at a slow or middling speed', () => {
    for (const ms of [6, 8, 16, 33, 60]) {
      const table = setup();
      enterCorner(table);
      table.press(100, 700);
      for (let i = 0; i < 78; i += 1) table.move(7, 0, ms);
      expect(pullOf(table)).toBeLessThan(0.24);
      table.move(7, 0, ms);
      expect(pullOf(table)).toBeCloseTo(0.24, 6);
      table.release();
      table.scene.play();
      expect(table.onDone, `${ms} ms`).not.toHaveBeenCalled();
    }
  });

  it('shows the whole corner in two pulls from the thumb: the card stays where it is in between, and nothing opens', () => {
    for (const ms of [6, 16, 60]) {
      // 放手後馬上再按，也不能算成點兩下
      for (const pause of [50, 1000]) {
        const table = setup();
        enterCorner(table);
        const pull = () => {
          table.press(474, 700);
          for (let i = 0; i < 30; i += 1) table.move(7, 0, ms);
          table.release();
          table.scene.play();
        };
        pull();
        const held = pullOf(table);
        expect(held).toBeGreaterThan(0.1);
        expect(held).toBeLessThan(0.24);
        now += pause;
        table.view.update();
        expect(pullOf(table)).toBe(held);
        pull();
        expect(pullOf(table)).toBeCloseTo(0.24, 6);
        expect(table.onDone, `${ms} ms, ${pause}`).not.toHaveBeenCalled();
      }
    }
  });

  it('judges a fast swipe by the finger, not by how far the card came', () => {
    const table = setup();
    enterCorner(table);
    table.press(300, 700);
    for (let i = 0; i < 5; i += 1) table.move(24, 0, 10);
    // 牌還沒到停點，一樣直接開
    expect(pullOf(table)).toBeLessThan(0.24);
    table.release();
    table.scene.play();
    expect(table.onDone).toHaveBeenCalledTimes(1);
  });

  it('opens at once on a fast swipe made while the right hand is changing its grip', () => {
    const table = setup();
    table.enterLast();
    now += 1000;
    table.doubleTap();
    const cross = table.scene.tweened.shift()!;
    cross.targets.progress = 0.5;
    cross.onUpdate!();
    now += 1000;
    table.press(300, 700);
    for (let i = 0; i < 5; i += 1) table.move(40, 0, 10);
    table.release();
    const before = table.third.y;
    cross.targets.progress = 0.9;
    cross.onUpdate!();
    expect(table.third.y).toBe(before);
    table.scene.play();
    expect(table.onDone).toHaveBeenCalledTimes(1);
  });

  it('remembers a double tap made during the change and opens afterwards', () => {
    const table = setup();
    table.enterLast();
    now += 1000;
    table.doubleTap();
    now += 1000;
    table.doubleTap();
    expect(table.onDone).not.toHaveBeenCalled();
    table.scene.play();
    expect(table.onDone).toHaveBeenCalledTimes(1);
  });

  it.each(EVERY_RANK)('turns a third card of rank %i back while it is covered, and starts the next hand in the slide', (rank) => {
    const table = setup(undefined, true, { rank, suit: 's' });
    table.enterLast();
    now += 1000;
    expect(Math.abs(table.third.rotation)).toBeCloseTo(Math.PI, 6);
    table.doubleTap();
    const cross = table.scene.tweened[0]!;
    for (let ms = 0; ms <= CROSS.nudge; ms += 10) {
      const turned = table.third.rotation;
      cross.targets.progress = ms / CROSS.nudge;
      cross.onUpdate!();
      if (table.third.rotation !== turned) expect(table.third.y).toBeCloseTo(0, 6);
    }
    expect(table.third.rotation).toBe(0);
    table.scene.play();
    table.scene.openAll();
    table.scene.play();
    table.view.open([{ rank: 2, suit: 'h' }, { rank: 3, suit: 'c' }, { rank: 4, suit: 's' }], 'red');
    table.scene.play();
    expect(table.hands()).toEqual([]);
    expect(table.layer.rotation).toBeCloseTo(0, 6);
  });
});
