/**
 * 測試在 node 裡跑，沒有瀏覽器。共用層 casino-integration/pokerOriginal/hbStorage.ts
 * 會用到 window.setTimeout 與 window.localStorage，這裡只補遊戲用得到的幾樣。
 * 視窗大小等於舞台大小（720×1280、像素比 1），所以版面與繪圖倍率都是 1 倍。
 */
import { beforeEach } from 'vitest';

const saved = new Map<string, string>();
const localStorage = {
  getItem: (key: string): string | null => saved.get(key) ?? null,
  setItem: (key: string, value: string): void => void saved.set(key, String(value)),
  removeItem: (key: string): void => void saved.delete(key),
  clear: (): void => saved.clear(),
};

const events = new EventTarget();
const browser = {
  innerWidth: 720,
  innerHeight: 1280,
  devicePixelRatio: 1,
  localStorage,
  // 呼叫當下才找計時器，vi.useFakeTimers() 才管得到
  setTimeout: (run: () => void, ms?: number) => globalThis.setTimeout(run, ms),
  clearTimeout: (id?: number) => globalThis.clearTimeout(id),
  addEventListener: events.addEventListener.bind(events),
  removeEventListener: events.removeEventListener.bind(events),
  dispatchEvent: events.dispatchEvent.bind(events),
};

Object.defineProperty(globalThis, 'window', { value: browser, configurable: true, writable: true });
Object.defineProperty(globalThis, 'localStorage', { value: localStorage, configurable: true, writable: true });
Object.defineProperty(globalThis, 'document', { value: { getElementById: () => null }, configurable: true, writable: true });

beforeEach(() => localStorage.clear());
