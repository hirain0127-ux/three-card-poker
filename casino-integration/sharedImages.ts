// Shared images from the server (2026-12-31, Hirain: 小楊桃那邊
// 看不到手套，跨大家要看到的東西設計到伺服器上用共用資料，
// 才不會 miss 掉）. A collaborator route can fail to load
// bundled asset files while the action channel works fine, so
// the glove bases, avatars and club sign are fetched once as
// data URLs through getSharedImages and swapped in over the
// bundled URLs, which stay as the fallback if the fetch fails.
// The worn glove theme's original cutout files (gloveThemes.ts,
// from Hirain's GitHub repo) ride the same channel — a theme's
// three poses when it is picked or worn at a table, the exact
// original bytes as data URLs, so nobody downloads all 48 up
// front and nothing is processed on the way.
import { api } from "./api";
import { GLOVE_BASE_URLS, type HandAnatomyKey } from "./cartoonHands";
import {
  GLOVE_THEME_URLS,
  type GloveThemeKey,
  type GloveThemePose,
} from "./gloveThemes";

export interface LobbyImages {
  xiaoshan: string;
  xiaoyangtao: string;
  /** Everyday originals （小山柳丁/小楊桃楊桃）; the plain keys are
   *  the December Christmas portraits. Pick by season. */
  xiaoshanOriginal: string;
  xiaoyangtaoOriginal: string;
  sign: string;
}

let glovePromise: Promise<boolean> | null = null;
let lobbyPromise: Promise<LobbyImages | null> | null = null;
const themePromises = new Map<GloveThemeKey, Promise<boolean>>();

/** Swap the glove base layers to the server-shared copies.
 *  Resolves true when the shared copies are in place; on any
 *  failure the bundled URLs remain and it resolves false, so
 *  callers can proceed either way. Safe to call repeatedly. */
export function ensureSharedGloveBases(): Promise<boolean> {
  glovePromise ??= (async () => {
    try {
      const { images } = await api.getSharedImages({ kind: "glove" });
      let swapped = 0;
      for (const key of Object.keys(GLOVE_BASE_URLS) as HandAnatomyKey[]) {
        const url = images[key];
        if (url) {
          GLOVE_BASE_URLS[key] = url;
          swapped += 1;
        }
      }
      return swapped > 0;
    } catch {
      glovePromise = null;
      return false;
    }
  })();
  return glovePromise;
}

/** The lobby's shared images （小山/小楊桃 avatars + club sign),
 *  or null when the fetch failed and bundled URLs should stay. */
export function getLobbyImages(): Promise<LobbyImages | null> {
  lobbyPromise ??= (async () => {
    try {
      const { images } = await api.getSharedImages({ kind: "lobby" });
      const { xiaoshan, xiaoyangtao, xiaoshanOriginal, xiaoyangtaoOriginal, sign } =
        images;
      if (!xiaoshan || !xiaoyangtao || !sign) return null;
      return {
        xiaoshan,
        xiaoyangtao,
        // Older server build without originals: fall back to the
        // Christmas portrait rather than no shared image at all.
        xiaoshanOriginal: xiaoshanOriginal ?? xiaoshan,
        xiaoyangtaoOriginal: xiaoyangtaoOriginal ?? xiaoyangtao,
        sign,
      };
    } catch {
      lobbyPromise = null;
      return null;
    }
  })();
  return lobbyPromise;
}

/** Swap one theme's three original pose cutouts to the
 *  server-shared copies (the same original bytes). Same
 *  contract as ensureSharedGloveBases. */
export function ensureSharedGloveTheme(theme: GloveThemeKey): Promise<boolean> {
  let promise = themePromises.get(theme);
  if (!promise) {
    promise = (async () => {
      try {
        const poses: GloveThemePose[] = ["portrait", "landscape", "slide"];
        const results = await Promise.all(
          poses.map((pose) =>
            api.getSharedImages({ kind: "gloveTheme", theme, pose }),
          ),
        );
        let swapped = 0;
        for (const [index, pose] of poses.entries()) {
          const url = results[index]?.images[`${theme}-${pose}`];
          if (url) {
            GLOVE_THEME_URLS[theme][pose] = url;
            swapped += 1;
          }
        }
        return swapped > 0;
      } catch {
        themePromises.delete(theme);
        return false;
      }
    })();
    themePromises.set(theme, promise);
  }
  return promise;
}
