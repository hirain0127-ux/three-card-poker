// ---------------------------------------------------------------------------
// Room audio. Background music is a real recording, not synthesized
// (Hirain, 2026-12-25: 現在 MIDI 太無聊，要換成真的無版權輕音樂，不要
// MIDI 合成感）. Two real public-domain recordings (no attribution
// required; our own copies in assets/, re-encoded 128 kbps, silence
// trimmed for looping, never hotlinked — see DATA-PLAN.md for
// provenance):
//   - Christmas season (all of December, through Dec 31 — the same
//     dates as the room's Christmas dressing; Hirain, 2026-12-25:
//     這週都是聖誕節的輕音樂，聖誕週後自動換回一般輕音樂）:
//     "Jingle Bells" （鈴兒響叮噹） performed by the U.S. Marine
//     Corps Band — a full warm band with sleigh bells, the classic
//     instantly-Christmas tune. It replaced "Deck the Halls" the
//     same day (Hirain: 這個音樂沒有聖誕節的溫馨感，重找，要有經典
//     一聽就是歡樂聖誕節）. Level-matched to the track it replaced
//     (−19.2 LUFS), so the Jan 1 switch doesn't jump in volume and
//     the doubled music gain below is exactly twice as loud.
//   - The rest of the year: "Happy Whistling Ukulele" by Rafael Krux
//     (CC0 1.0 via FreePD.com), cheerful ukulele + whistling light
//     music.
// They replace both synthesized loops (a synthesized Christmas
// Jingle Bells and the everyday pentatonic tune). Sound effects stay
// synthesized with
// WebAudio. Browsers only allow audio after a user gesture, so nothing
// starts until the first tap/keypress; the toggle in the room corner
// turns everything off (remembered).
// ---------------------------------------------------------------------------

import bgmUrl from "./assets/happy-whistling-ukulele.mp3";
import christmasBgmUrl from "./assets/jingle-bells.mp3";
import jackpotWinnerUrl from "./assets/jackpot-winner.mp3";
import { isChristmasSeason } from "./season";

const STORAGE_KEY = "cat-room-sound";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let enabled = (() => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
})();

export function isSoundEnabled(): boolean {
  return enabled;
}

function ensureContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = enabled ? 1 : 0;
    // Safety limiter: music + sfx were raised repeatedly at
    // Hirain's request (2026-12-25: 整體音樂跟音效都偏小聲，全部
    // 增加一倍音量；再增加一倍；再增加一倍，背景音樂1.5倍；
    // 兩個都再增加一倍；音樂2倍，音效一倍；音樂再大一倍聲音；
    // 兩個都再增加一倍）, so a
    // stack of overlapping effects can now peak well past full
    // scale. The compressor only catches those peaks (threshold
    // −3 dB); everything below it plays at the full raised volume,
    // just without clipping distortion.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;
    master.connect(limiter);
    limiter.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 15.36; // 0.16 → 0.32 → 0.64 → 0.96 → 1.92 → 3.84 → 7.68 → 15.36, last step 兩個都再增加一倍 (Hirain, 2026-12-25)
    musicGain.connect(master);
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 16.0; // 0.5 → 1.0 → 2.0 → 4.0 → 8.0 → 16.0, last step 兩個都再增加一倍 (Hirain, 2026-12-25)
    sfxGain.connect(master);
  }
  if (ctx.state !== "running") void ctx.resume();
  return ctx;
}

/** Call from the first user gesture (tap/keypress) to start the music. */
export function unlockAudio(): void {
  if (!enabled) return;
  if (ensureContext()) startMusic();
  preloadJackpotVoice();
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    // preference just won't persist
  }
  if (on) {
    if (ensureContext() && master && ctx) {
      master.gain.setTargetAtTime(1, ctx.currentTime, 0.05);
      startMusic();
    }
  } else if (master && ctx) {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    stopMusic();
    stopJumpCharge();
  }
}

// --- synth helpers ---------------------------------------------------------

function midiFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function tone(
  freq: number,
  at: number,
  dur: number,
  type: OscillatorType,
  peak: number,
  dest: GainNode,
  slideTo?: number,
): void {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), at + dur);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain).connect(dest);
  // Release the nodes when the tone ends: a long 砰砰柳丁 run
  // fires thousands of these, and ended-but-connected nodes pile
  // up in the audio graph until GC gets around to them
  // (2026-12-28 crash hardening).
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

// One shared noise buffer, reused by every burst (2026-12-31 crash
// hardening): allocating a fresh AudioBuffer per hit churned memory
// through a long 砰砰柳丁 volley. The decay envelope lives in the
// gain ramp below, so a flat 0.5 s of noise serves every duration.
let noiseBuffer: AudioBuffer | null = null;
function sharedNoiseBuffer(): AudioBuffer | null {
  if (!ctx) return null;
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    const len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

function noiseBurst(at: number, dur: number, peak: number, filterFreq: number): void {
  if (!ctx || !sfxGain) return;
  const buffer = sharedNoiseBuffer();
  if (!buffer) return;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.9;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(filter).connect(gain).connect(sfxGain);
  src.onended = () => {
    src.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
  src.start(at, Math.random() * 0.2, dur + 0.05);
}

// --- background music ------------------------------------------------------
// The track streams through an <audio> element routed into
// musicGain → master → limiter, so the music shares the toggle and
// the raised volume with the effects while the browser only buffers
// a few seconds of audio at a time.
//
// It must NOT be fetched and decodeAudioData'd into an AudioBuffer:
// that was tried 2026-12-28 (to fix the collaborator route below)
// and Hirain's phone crashed twice in 砰砰柳丁 the same night
// (runs reaching layer 35/38, ~7 minutes in, never submitted —
// every run before that change finished). A decoded 97 s stereo
// track is ~34 MB of float samples held for the whole session,
// on top of the game's canvas/effects and the other Space kept
// alive beside it; the Android webview renderer ran out of memory
// late in the run, when 20+ balls and their effects peak.
//
// The collaborator route (HB遊戲間 embedded inside HB小空間 on
// 老大's phone, assets served through the owner's route) is why
// decode was tried: a plain element routed through
// createMediaElementSource outputs zeroes when the media is
// cross-origin without CORS (tainted), so 老大 heard effects but
// no music. Setting crossOrigin="anonymous" turns that silent
// taint into a load error instead: same-origin (owner) and
// CORS-enabled routes play through the loud WebAudio chain as
// before, and a route that refuses CORS errors out and falls back
// to a plain element played directly (no WebAudio routing, so no
// taint silence — quieter than the boosted chain, but audible and
// streaming). The track follows the season: Jingle Bells through
// Dec 31, Happy Whistling Ukulele from Jan 1 — checked on every
// start and every 30 s, so a room left open across midnight
// switches on its own. Every tap and sound effect re-enters
// startMusic(), so a play() rejected by the autoplay policy is
// retried on the next gesture, never stuck.

let wantMusic = false;
let musicTimer: number | null = null;
// Routed element (crossOrigin + MediaElementSource → musicGain).
let routedEl: HTMLAudioElement | null = null;
let routedSource: MediaElementAudioSourceNode | null = null;
let routedTrack: string | null = null;
// Tracks the routed element could not load (CORS refused): play
// them via the direct-element fallback instead. Cleared for a
// retry if that element errors too and a while has passed.
const elementModeTracks = new Set<string>();
let fallbackEl: HTMLAudioElement | null = null;
let fallbackTrack: string | null = null;
let fallbackErrorAt = 0;

function desiredBgmUrl(): string {
  return isChristmasSeason() ? christmasBgmUrl : bgmUrl;
}

function ensureRoutedElement(): HTMLAudioElement | null {
  if (!ctx || !musicGain) return null;
  if (!routedEl) {
    routedEl = new Audio();
    routedEl.loop = true;
    routedEl.preload = "auto";
    // CORS mode: a cross-origin route without CORS headers fails
    // the load (error event) instead of silently tainting the
    // WebAudio output to zeroes.
    routedEl.crossOrigin = "anonymous";
    routedEl.addEventListener("error", () => {
      if (routedTrack) elementModeTracks.add(routedTrack);
      if (wantMusic && enabled) syncMusicTrack();
    });
    // One MediaElementSource per element, ever.
    routedSource = ctx.createMediaElementSource(routedEl);
    routedSource.connect(musicGain);
  }
  return routedEl;
}

function playRoutedTrack(url: string): void {
  const el = ensureRoutedElement();
  if (!el) return;
  fallbackEl?.pause();
  if (routedTrack !== url) {
    routedTrack = url;
    el.src = url;
  }
  if (el.paused) {
    // Autoplay rejection retries on the next tap/effect; a
    // NotSupportedError means the load itself was refused
    // (CORS), so switch this track to the direct fallback.
    void el.play().catch((err: unknown) => {
      if (err instanceof DOMException && err.name === "NotSupportedError") {
        elementModeTracks.add(url);
        if (wantMusic && enabled) syncMusicTrack();
      }
    });
  }
}

function playFallbackTrack(url: string): void {
  routedEl?.pause();
  if (!fallbackEl) {
    fallbackEl = new Audio();
    fallbackEl.loop = true;
    fallbackEl.preload = "auto";
    fallbackEl.addEventListener("error", () => {
      fallbackErrorAt = Date.now();
    });
  }
  if (fallbackTrack !== url) {
    fallbackTrack = url;
    fallbackEl.src = url;
  }
  fallbackEl.volume = 1;
  if (fallbackEl.paused) {
    // Rejected by autoplay policy: the next tap / effect retries.
    void fallbackEl.play().catch(() => {});
  }
}

function syncMusicTrack(): void {
  if (!ctx || !musicGain || !enabled || !wantMusic) return;
  const desired = desiredBgmUrl();
  if (elementModeTracks.has(desired)) {
    // Both routes failed a while ago: give the routed element
    // another chance (the collaborator route may only have been
    // briefly unreadable).
    if (fallbackErrorAt && Date.now() - fallbackErrorAt > 10_000) {
      elementModeTracks.delete(desired);
      fallbackErrorAt = 0;
      fallbackTrack = null;
      routedTrack = null;
    } else {
      playFallbackTrack(desired);
      return;
    }
  }
  playRoutedTrack(desired);
}

function startMusic(): void {
  if (!ctx || !musicGain) return;
  wantMusic = true;
  if (musicTimer === null) {
    musicTimer = window.setInterval(() => {
      if (enabled && wantMusic) syncMusicTrack();
    }, 30_000);
  }
  syncMusicTrack();
}

function stopMusic(): void {
  wantMusic = false;
  routedEl?.pause();
  fallbackEl?.pause();
}

// --- interaction sound effects ---------------------------------------------
// Each is a no-op until audio is unlocked by a gesture, and silent when
// the toggle is off.

function sfxReady(): AudioContext | null {
  if (!enabled) return null;
  // Self-unlocking (fix 2026-12-25): when the games moved from HB小空間
  // to HB遊戲間, the room's first-tap unlockAudio() listener stayed
  // behind, so no AudioContext was ever created here and every sfx —
  // plus the music — was silently dropped. Any sound effect now
  // creates/resumes the context itself (the first one always comes
  // from a finger-down gesture: charge, aim, drag, long-press) and
  // starts the background music with it, so a game can never again
  // be silent just because a host screen forgot to unlock audio.
  // App.tsx also unlocks on the first tap anywhere (capture phase),
  // which covers music-before-first-sfx and iOS resume rules.
  const c = ensureContext();
  if (!c || !sfxGain) return null;
  startMusic();
  return c;
}

/** Feeding: a happy little arpeggio, like a can opening + "开饭囉". */
export function sfxFeed(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  noiseBurst(t, 0.06, 0.12, 3200);
  [72, 76, 79, 84].forEach((m, i) =>
    tone(midiFreq(m), t + 0.05 + i * 0.09, 0.32, "triangle", 0.32, sfxGain as GainNode),
  );
}

/** Throwing the ball: a soft whoosh up. */
export function sfxPlay(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(320, t, 0.34, "sine", 0.3, sfxGain, 880);
  noiseBurst(t, 0.22, 0.05, 1400);
}

/** Tapping a resident: a friendly pop-chirp. */
export function sfxGreet(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(660, t, 0.16, "sine", 0.32, sfxGain, 990);
  tone(1320, t + 0.09, 0.18, "sine", 0.16, sfxGain, 1560);
}

/** Puzzle piece snapping in: click + soft ding. */
export function sfxPuzzleSnap(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  noiseBurst(t, 0.045, 0.22, 2400);
  tone(1180, t + 0.02, 0.22, "sine", 0.2, sfxGain);
}

/** Wrong puzzle drop: a gentle low thud, not a buzzer. */
export function sfxPuzzleWrong(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  tone(220, c.currentTime, 0.16, "sine", 0.18, sfxGain, 165);
}

/** Puzzle finished: a small celebration arpeggio. */
export function sfxPuzzleComplete(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  [72, 76, 79, 84, 88, 91].forEach((m, i) =>
    tone(midiFreq(m), t + i * 0.11, 0.5, "triangle", 0.34, sfxGain as GainNode),
  );
  tone(midiFreq(96), t + 0.68, 0.8, "sine", 0.2, sfxGain);
}

/** Pickleball paddle hit: the hollow "pop" of a solid paddle. */
export function sfxPickleHit(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  noiseBurst(t, 0.05, 0.3, 1800);
  tone(420, t, 0.09, "triangle", 0.3, sfxGain, 260);
}

/** Pickleball bounce on the court. */
export function sfxPickleBounce(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  tone(240, c.currentTime, 0.08, "sine", 0.14, sfxGain, 150);
}

/** Point scored (player) / conceded (ai) / match won. */
export function sfxPickleScore(who: "player" | "ai", matchWon: boolean): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  const notes = matchWon
    ? [72, 76, 79, 84, 79, 84]
    : who === "player"
      ? [76, 79, 84]
      : [67, 64, 60];
  notes.forEach((m, i) =>
    tone(midiFreq(m), t + i * 0.12, 0.42, "triangle", 0.32, sfxGain as GainNode),
  );
}

// --- HB Casino Club poker tables ------------------------------------------
// The hall music keeps playing over the tables (one broadcast track for
// the whole club); these are the table sounds on top of it: cards
// sliding/flipping, chips clacking, and the settle jingles.

/** A card dealt or flipped: short paper swish. */
export function sfxCardFlip(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  noiseBurst(t, 0.09, 0.16, 3600);
  noiseBurst(t + 0.05, 0.06, 0.1, 2400);
}

/** Chips placed on a bet spot: ceramic clack. */
export function sfxChipPlace(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  noiseBurst(t, 0.035, 0.26, 5200);
  tone(2100, t, 0.07, "sine", 0.12, sfxGain, 1600);
  noiseBurst(t + 0.045, 0.03, 0.18, 4600);
}

/** A stack of chips pushed to the player on a win. */
export function sfxChipWin(big = false): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  const clacks = big ? 9 : 5;
  for (let i = 0; i < clacks; i++) {
    noiseBurst(t + i * 0.055, 0.035, 0.2, 4200 + (i % 3) * 700);
  }
  const notes = big ? [72, 76, 79, 84, 88, 91, 96] : [76, 79, 84];
  notes.forEach((m, i) =>
    tone(midiFreq(m), t + 0.08 + i * 0.1, 0.45, "triangle", 0.3, sfxGain as GainNode),
  );
}

/** Losing the hand: two soft descending notes, no buzzer. */
export function sfxPokerLose(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(midiFreq(64), t, 0.3, "triangle", 0.22, sfxGain);
  tone(midiFreq(59), t + 0.16, 0.42, "triangle", 0.22, sfxGain);
}

// --- JP 中獎慶祝 (2027-01-01, Hirain: 中獎面再慶祝一點，放煙火，
// 配煙火的音樂；滾分的時候放一段電視慶祝語音；pot 唸 pa
// 不要 pu，A 拉長，音高慢慢輕微上揚像飛機起飛到高點，再用同一
// 高昂開心的語調接 Winner；參考賭場 slot game 的 jackpot 慶祝。
// 語音同日換成小楊桃錄的最終版（方式一模一樣、只換她的聲音），
// 音量要明顯超過背景至少一倍、不被背景音蓋住）:
// a slot-machine style show over the hall music — brass fanfare,
// coin-count ticks while the amount rolls, 小楊桃 announcing
// "Jackpaaaaaaat winner!!!", and fireworks volleys
// (launch whistle, boom, crackle) looping until the player taps
// 確認. Returns the stop function; silent when the toggle is off.

let jackpotVoiceEl: HTMLAudioElement | null = null;
let jackpotVoiceRouted = false;
// Set when the routed element's load is refused (cross-origin
// collaborator route without CORS — 老大's phone, 2027-01-01:
// JP 中獎 2,700 彈窗有出、煙火有聲，就是沒小楊桃錄音）. Without
// crossOrigin the routed element loaded fine but
// createMediaElementSource output zeroes for tainted media, so
// she was silent exactly on the peer route. Same fix as the BGM
// above: crossOrigin="anonymous" turns the silent taint into a
// load error, and the voice then plays through a plain direct
// element (no WebAudio routing, no taint silence; the recording
// itself is −10.2 LUFS against the hall track's −18.7, so at
// full element volume she still sits well over twice as loud
// as the direct-fallback music on that route).
let jackpotVoiceDirect = false;
let jackpotVoiceDirectEl: HTMLAudioElement | null = null;

function ensureJackpotVoice(): HTMLAudioElement {
  if (!jackpotVoiceEl) {
    jackpotVoiceEl = new Audio();
    // Before src, like the BGM element: CORS mode must be set
    // before the load starts or the taint stays silent.
    jackpotVoiceEl.crossOrigin = "anonymous";
    jackpotVoiceEl.preload = "auto";
    jackpotVoiceEl.src = jackpotWinnerUrl;
    jackpotVoiceEl.addEventListener("error", () => {
      jackpotVoiceDirect = true;
      ensureJackpotVoiceDirect();
    });
  }
  return jackpotVoiceEl;
}

function ensureJackpotVoiceDirect(): HTMLAudioElement {
  if (!jackpotVoiceDirectEl) {
    jackpotVoiceDirectEl = new Audio(jackpotWinnerUrl);
    jackpotVoiceDirectEl.preload = "auto";
    jackpotVoiceDirectEl.volume = 1;
  }
  return jackpotVoiceDirectEl;
}

/** Fetch 小楊桃's JP voice ahead of any win so the shout is never
 *  waiting on the network (called from unlockAudio). */
function preloadJackpotVoice(): void {
  ensureJackpotVoice().load();
}

function playJackpotVoice(): void {
  if (jackpotVoiceDirect) {
    const direct = ensureJackpotVoiceDirect();
    direct.currentTime = 0;
    void direct.play().catch(() => {});
    return;
  }
  const el = ensureJackpotVoice();
  // Route through the sfx chain so the voice shares the toggle
  // and the raised volume with everything else.
  if (!jackpotVoiceRouted && ctx && sfxGain) {
    try {
      const source = ctx.createMediaElementSource(el);
      const gain = ctx.createGain();
      // Doubled from 0.9 (Hirain, 2027-01-01: 聲音調大一倍，
      // 重點要突出超過背景音）. Measured levels: 小楊桃's final
      // recording is −10.2 LUFS integrated (the old male voice
      // was −21.4, which sat under the hall music at −18.7), so
      // at 1.8 into sfxGain the voice runs ~14 dB above the
      // background track before the master limiter — well over
      // twice as loud — and the limiter ducks the music further
      // under each shout instead of letting it cover her.
      gain.gain.value = 1.8;
      source.connect(gain).connect(sfxGain);
      jackpotVoiceRouted = true;
    } catch {
      // already routed or refused: playback below still runs
    }
  }
  el.currentTime = 0;
  void el.play().catch((err: unknown) => {
    // CORS-refused load surfacing at play time instead of the
    // error event: fall back direct immediately so this win
    // still gets its shout, not just the next one.
    if (err instanceof DOMException && err.name === "NotSupportedError") {
      jackpotVoiceDirect = true;
      const direct = ensureJackpotVoiceDirect();
      direct.currentTime = 0;
      void direct.play().catch(() => {});
    }
  });
}

export function startJpCelebrationSound(): () => void {
  const c = sfxReady();
  if (!c || !sfxGain) return () => {};
  const gain = sfxGain;
  const t0 = c.currentTime;
  const timers: number[] = [];
  let stopped = false;

  // Fanfare: rising brass chords, slot-machine big-win style.
  const fanfare: [number, number][] = [
    [60, 0], [64, 0], [67, 0],
    [65, 0.16], [69, 0.16], [72, 0.16],
    [67, 0.32], [71, 0.32], [74, 0.32],
    [72, 0.5], [76, 0.5], [79, 0.5], [84, 0.5],
  ];
  for (const [midi, at] of fanfare) {
    tone(midiFreq(midi), t0 + at, 0.55, "sawtooth", 0.055, gain);
    tone(midiFreq(midi), t0 + at, 0.55, "triangle", 0.16, gain);
  }
  // Coin-count ticks while the amount rolls (count-up ~1.4 s),
  // pitch climbing as it goes.
  for (let i = 0; i < 18; i++) {
    const at = t0 + 0.4 + i * 0.085;
    noiseBurst(at, 0.03, 0.14, 5200 + i * 160);
    tone(1500 + i * 70, at, 0.06, "sine", 0.07, gain, 1900 + i * 70);
  }
  // The announcer, over the roll.
  timers.push(window.setTimeout(() => {
    if (!stopped && enabled) playJackpotVoice();
  }, 420));

  // Fireworks volley: whistle up, boom, then crackling sparks.
  const volley = (big: boolean) => {
    if (stopped || !enabled || !ctx) return;
    const t = ctx.currentTime;
    tone(700, t, 0.42, "sine", 0.05, gain, 2400); // launch whistle
    const boomAt = t + 0.42;
    noiseBurst(boomAt, 0.5, big ? 0.5 : 0.34, 180); // boom body
    noiseBurst(boomAt, 0.22, 0.3, 900); // burst crack
    tone(120, boomAt, 0.45, "sine", 0.32, gain, 42); // deep thump
    const crackles = big ? 22 : 13;
    for (let i = 0; i < crackles; i++) {
      noiseBurst(
        boomAt + 0.08 + Math.random() * 0.85,
        0.025,
        0.05 + Math.random() * 0.09,
        3200 + Math.random() * 4200,
      );
    }
  };
  volley(true);
  timers.push(window.setTimeout(() => volley(false), 650));
  timers.push(window.setTimeout(() => volley(true), 1350));
  const loop = window.setInterval(() => {
    volley(Math.random() < 0.45);
    if (Math.random() < 0.5) {
      timers.push(window.setTimeout(() => volley(false), 380));
    }
  }, 1750);
  timers.push(loop);

  return () => {
    stopped = true;
    for (const timer of timers) {
      window.clearTimeout(timer);
      window.clearInterval(timer);
    }
    if (jackpotVoiceEl && !jackpotVoiceEl.paused) jackpotVoiceEl.pause();
    if (jackpotVoiceDirectEl && !jackpotVoiceDirectEl.paused) jackpotVoiceDirectEl.pause();
  };
}

// --- 跳一跳 ---------------------------------------------------------------
// The charge sound is the heart of the game (Hirain, 2026-12-24: 蓄力感
// 要做足，音效越來越急迫): a continuous tone whose pitch climbs with the
// charge while its pulse quickens, like a spring being wound tighter and
// tighter. Release, landing, perfect-centre streaks and the fall each
// have their own sound.

interface ChargeNodes {
  osc: OscillatorNode;
  osc2: OscillatorNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}
let chargeNodes: ChargeNodes | null = null;

/** Finger down: start winding the spring. */
export function startJumpCharge(): void {
  const c = sfxReady();
  if (!c || !sfxGain || chargeNodes) return;
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.value = 130;
  const osc2 = c.createOscillator();
  osc2.type = "triangle";
  osc2.frequency.value = 260;
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 700;
  filter.Q.value = 2.5;
  const gain = c.createGain();
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(0.16, c.currentTime, 0.04);
  osc.connect(filter);
  osc2.connect(filter);
  filter.connect(gain).connect(sfxGain);
  osc.start();
  osc2.start();
  chargeNodes = { osc, osc2, filter, gain };
}

/**
 * Called every frame while holding. `power` is 0..1: pitch rises about
 * two octaves, the filter opens up, and the gain pulses faster and
 * deeper the fuller the charge — calm hum at first, urgent throbbing
 * near max.
 */
export function updateJumpCharge(power: number): void {
  if (!chargeNodes || !ctx) return;
  const t = ctx.currentTime;
  const p = Math.max(0, Math.min(1, power));
  const freq = 130 * Math.pow(2, p * 2.15); // 130 -> ~580 Hz
  chargeNodes.osc.frequency.setTargetAtTime(freq, t, 0.03);
  chargeNodes.osc2.frequency.setTargetAtTime(freq * 2.02, t, 0.03);
  chargeNodes.filter.frequency.setTargetAtTime(650 + p * 2600, t, 0.05);
  const pulseHz = 3.5 + p * p * 15; // 3.5 -> 18.5 pulses a second
  const pulse = 0.72 + 0.28 * Math.sin(t * pulseHz * Math.PI * 2);
  const level = (0.13 + p * 0.17) * pulse;
  chargeNodes.gain.gain.setTargetAtTime(level, t, 0.016);
}

/** Finger up (or game closed): unwind and silence the charge tone. */
export function stopJumpCharge(): void {
  if (!chargeNodes || !ctx) return;
  const nodes = chargeNodes;
  chargeNodes = null;
  const t = ctx.currentTime;
  nodes.gain.gain.cancelScheduledValues(t);
  nodes.gain.gain.setTargetAtTime(0, t, 0.025);
  nodes.osc.onended = () => {
    nodes.osc.disconnect();
    nodes.osc2.disconnect();
    nodes.filter.disconnect();
    nodes.gain.disconnect();
  };
  nodes.osc.stop(t + 0.16);
  nodes.osc2.stop(t + 0.16);
}

/** Release: a springy boing + whoosh, higher the fuller the charge. */
export function sfxJumpLaunch(power: number): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  const base = 240 + power * 320;
  tone(base, t, 0.34, "sine", 0.34, sfxGain, base * 2.6);
  tone(base * 2, t + 0.03, 0.22, "triangle", 0.12, sfxGain, base * 3.4);
  noiseBurst(t, 0.26, 0.05 + power * 0.05, 1200 + power * 1400);
}

/** Landing: soft thud; a centre hit adds a chime that climbs with the streak. */
export function sfxJumpLand(perfectStreak: number): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(190, t, 0.14, "sine", 0.3, sfxGain, 105);
  noiseBurst(t, 0.07, 0.1, 900);
  if (perfectStreak > 0) {
    const start = 76 + Math.min(perfectStreak - 1, 4) * 2;
    [0, 4, 7, 12].forEach((step, i) =>
      tone(midiFreq(start + step), t + 0.05 + i * 0.07, 0.4, "triangle", 0.3, sfxGain as GainNode),
    );
  }
}

/** Staying on a music box / fruit stand long enough: a little tune. */
export function sfxJumpBonus(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  [79, 84, 88, 84, 91].forEach((m, i) =>
    tone(midiFreq(m), t + i * 0.13, 0.45, "triangle", 0.3, sfxGain as GainNode),
  );
}

/** Missing the platform: a long slide down, then a soft poof. */
export function sfxJumpFall(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(720, t, 0.65, "sine", 0.24, sfxGain, 150);
  noiseBurst(t + 0.55, 0.18, 0.12, 500);
  tone(140, t + 0.58, 0.2, "sine", 0.2, sfxGain, 80);
}

// --- 砰砰柳丁 ---------------------------------------------------------------
// Punchy arcade feedback in the spirit of the genre （砰砰法師-style:
// bright pops, zaps and booms layered over the music), all synthesized
// here — no recordings. Every special ball has its own hit timbre so
// you can hear the build working: frost glass, fire whoosh, lightning
// crackle, drill buzz, split double-pop, missile lock-on, laser pew,
// bomb thump, blackhole swirl, backstab slice. The caller throttles
// per sound key so a rattling volley stays musical, not noisy.

export type BounceBallSfx =
  | "normal"
  | "frost"
  | "fire"
  | "lightning"
  | "drill"
  | "split"
  | "missile"
  | "laser"
  | "bomb"
  | "blackhole"
  | "backstab"
  | "knock"
  | "execute"
  | "orange";

export function sfxBounceShoot(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(520, t, 0.16, "sine", 0.22, sfxGain, 980);
  noiseBurst(t, 0.12, 0.04, 2200);
  // the stream leaving: three quick pops trailing the whoosh
  [0, 1, 2].forEach((i) =>
    tone(760 + i * 140, t + 0.05 + i * 0.07, 0.07, "triangle", 0.1, sfxGain as GainNode),
  );
}

/** One ball hitting a monster, voiced by ball type. */
export function sfxBounceBallHit(type: BounceBallSfx, combo: number, shielded: boolean): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  const g = sfxGain;
  if (shielded) {
    // metallic clang off the shield face
    tone(880, t, 0.14, "triangle", 0.2, g);
    tone(1318, t, 0.11, "triangle", 0.12, g);
    noiseBurst(t, 0.04, 0.08, 4600);
    return;
  }
  switch (type) {
    case "normal": {
      // tick climbs with the combo — the rattle getting hotter
      const step = Math.min(combo, 24);
      tone(620 * Math.pow(2, step / 24), t, 0.07, "triangle", 0.13, g);
      break;
    }
    case "frost":
      // glassy ice ping + crackle
      tone(2093, t, 0.22, "sine", 0.16, g, 2637);
      tone(3136, t + 0.03, 0.16, "sine", 0.07, g);
      noiseBurst(t, 0.06, 0.07, 5600);
      break;
    case "fire":
      // flame whoosh with a low growl
      noiseBurst(t, 0.2, 0.16, 750);
      tone(300, t, 0.18, "sawtooth", 0.06, g, 140);
      break;
    case "lightning":
      // short electric crackle (the chain jump gets the full zap)
      noiseBurst(t, 0.07, 0.14, 3800);
      tone(1900, t, 0.08, "sawtooth", 0.07, g, 700);
      break;
    case "drill":
      // grinding buzz as it pierces through
      tone(165, t, 0.11, "square", 0.1, g, 120);
      noiseBurst(t, 0.09, 0.09, 950);
      break;
    case "split":
      // one pop becoming two, pitches diverging
      tone(660, t, 0.08, "triangle", 0.16, g);
      tone(520, t + 0.045, 0.09, "triangle", 0.13, g);
      tone(880, t + 0.045, 0.09, "triangle", 0.13, g);
      break;
    case "missile":
      // lock-on beeps; the launch whoosh is the missile event
      tone(1318, t, 0.06, "square", 0.07, g);
      tone(1318, t + 0.09, 0.06, "square", 0.07, g);
      break;
    case "laser":
      // short pew (the row sweep gets the long one)
      tone(1500, t, 0.12, "sine", 0.13, g, 520);
      break;
    case "orange":
      // juicy splat: wet burst over a low thump
      noiseBurst(t, 0.16, 0.18, 900);
      tone(240, t, 0.14, "sine", 0.2, g, 110);
      tone(720, t + 0.02, 0.08, "triangle", 0.08, g, 420);
      break;
    case "bomb":
      // fuse thump; the boom is the explosion event
      tone(190, t, 0.12, "sine", 0.24, g, 90);
      noiseBurst(t, 0.08, 0.1, 500);
      break;
    case "blackhole":
      // deep swirl sucking everything in
      tone(620, t, 0.48, "sine", 0.2, g, 72);
      tone(310, t + 0.06, 0.42, "triangle", 0.1, g, 55);
      noiseBurst(t + 0.1, 0.3, 0.05, 420);
      break;
    case "knock":
      // heavy wooden shove: low thump + scrape
      tone(150, t, 0.16, "sine", 0.26, g, 70);
      noiseBurst(t, 0.1, 0.1, 600);
      tone(420, t + 0.02, 0.08, "triangle", 0.1, g, 240);
      break;
    case "execute":
      // guillotine slice over a low boom — the 秒殺 ball lands
      noiseBurst(t, 0.09, 0.18, 5000);
      tone(2800, t, 0.12, "sine", 0.12, g, 600);
      tone(160, t + 0.02, 0.2, "sine", 0.22, g, 60);
      break;
    case "backstab":
      // sharp slice, twice — crit from behind
      noiseBurst(t, 0.07, 0.16, 4400);
      tone(2400, t, 0.1, "sine", 0.13, g, 850);
      tone(1900, t + 0.07, 0.09, "sine", 0.1, g, 700);
      break;
  }
}

/** Ice cracking open after the slide (status settlement). */
export function sfxBounceThaw(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  noiseBurst(t, 0.12, 0.16, 5200);
  tone(2637, t, 0.18, "sine", 0.12, sfxGain, 1568);
  tone(3136, t + 0.05, 0.14, "sine", 0.08, sfxGain, 2093);
  noiseBurst(t + 0.07, 0.08, 0.08, 6400);
}

/** Status tick landing after the slide: burn whoosh, shock zap,
 *  scorch ember pop — the payoff sound for each lingering effect. */
export function sfxBounceStatusTick(kind: "burn" | "shock" | "scorch"): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  if (kind === "burn") {
    noiseBurst(t, 0.3, 0.2, 650);
    tone(220, t, 0.26, "sawtooth", 0.08, sfxGain, 110);
  } else if (kind === "shock") {
    tone(2600, t, 0.16, "sawtooth", 0.1, sfxGain, 380);
    noiseBurst(t, 0.12, 0.16, 3600);
  } else {
    noiseBurst(t, 0.16, 0.14, 900);
    tone(340, t, 0.14, "triangle", 0.1, sfxGain, 170);
  }
}

/** Ball rattling off a wall or the ceiling: soft tick. */
export function sfxBounceWall(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  tone(480, c.currentTime, 0.045, "sine", 0.055, sfxGain, 390);
}

/** First ball home: sets next turn's launch spot. */
export function sfxBounceLand(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(392, t, 0.12, "sine", 0.14, sfxGain, 523);
  noiseBurst(t, 0.05, 0.05, 900);
}

export function sfxBounceKill(boss = false): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  noiseBurst(t, boss ? 0.3 : 0.1, boss ? 0.24 : 0.14, 1100);
  tone(boss ? 220 : 340, t, boss ? 0.4 : 0.16, "sine", boss ? 0.3 : 0.2, sfxGain, boss ? 55 : 150);
  if (boss) {
    [72, 76, 79].forEach((m, i) =>
      tone(midiFreq(m), t + 0.12 + i * 0.1, 0.4, "triangle", 0.22, sfxGain as GainNode),
    );
  }
}

/** Laser row sweep. */
export function sfxBounceLaser(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(1900, t, 0.26, "sawtooth", 0.07, sfxGain, 380);
  tone(950, t, 0.26, "sine", 0.12, sfxGain, 300);
}

/** Lightning jumping to the next monster. */
export function sfxBounceChain(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(2200, t, 0.14, "sawtooth", 0.09, sfxGain, 420);
  noiseBurst(t, 0.1, 0.12, 3400);
}

/** Missile launching toward its target. */
export function sfxBounceMissile(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(480, t, 0.34, "sine", 0.13, sfxGain, 1500);
  noiseBurst(t + 0.05, 0.28, 0.07, 1600);
}

/** Bomb / death-nova / combo explosion, scaled by radius. */
export function sfxBounceExplosion(radius: number): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  const big = Math.min(1, radius / 1.8);
  noiseBurst(t, 0.32 + big * 0.25, 0.2 + big * 0.12, 260);
  tone(150, t, 0.4 + big * 0.25, "sine", 0.3, sfxGain, 38);
}

/** The 50-combo orange bursting （爆柳丁汁）: a wet splat, a spray
 *  hiss as the juice flies out, then droplet plips raining down —
 *  juicy, not a fireball boom (Hirain, 2026-12-25). */
export function sfxBounceOrangeBurst(radius: number): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  const big = Math.min(1, radius / 2);
  // Wet splat: low thump + mid squelch.
  tone(210, t, 0.22 + big * 0.1, "sine", 0.34, sfxGain, 62);
  noiseBurst(t, 0.2, 0.24, 720);
  noiseBurst(t + 0.02, 0.14, 0.16, 1500);
  // Spray hiss as the juice jets outward.
  noiseBurst(t + 0.04, 0.42 + big * 0.2, 0.13, 3400);
  noiseBurst(t + 0.1, 0.34, 0.09, 5200);
  // Droplets landing across the splash, pitch falling as they settle.
  [980, 860, 740, 640, 560].forEach((freq, i) =>
    tone(freq, t + 0.14 + i * 0.09, 0.09, "triangle", 0.09, sfxGain as GainNode, freq * 0.55),
  );
}

export function sfxBouncePickup(skill: boolean): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  if (skill) {
    // treasure chest: sparkle arpeggio
    [76, 81, 88, 93].forEach((m, i) =>
      tone(midiFreq(m), t + i * 0.07, 0.34, "triangle", 0.26, sfxGain as GainNode),
    );
    noiseBurst(t, 0.08, 0.05, 5200);
  } else {
    // +1 ball: bright two-note chime
    [79, 86].forEach((m, i) =>
      tone(midiFreq(m), t + i * 0.08, 0.3, "triangle", 0.26, sfxGain as GainNode),
    );
  }
}

/** The three-choice skill prompt appearing. */
export function sfxBounceChoice(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  [72, 79, 84].forEach((m, i) =>
    tone(midiFreq(m), t + i * 0.1, 0.4, "triangle", 0.24, sfxGain as GainNode),
  );
}

/** Skill picked: fanfare. */
export function sfxBounceSkill(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  [72, 76, 79, 84].forEach((m, i) =>
    tone(midiFreq(m), t + i * 0.09, 0.42, "triangle", 0.3, sfxGain as GainNode),
  );
  tone(midiFreq(91), t + 0.38, 0.5, "sine", 0.16, sfxGain);
}

export function sfxBounceHurt(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(180, t, 0.28, "sine", 0.32, sfxGain, 90);
  noiseBurst(t, 0.14, 0.12, 600);
}

export function sfxBounceShield(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  tone(1046, t, 0.3, "sine", 0.18, sfxGain, 1568);
  tone(1568, t + 0.05, 0.3, "sine", 0.1, sfxGain);
  noiseBurst(t, 0.05, 0.06, 4800);
}

export function sfxBounceHeal(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  [76, 81].forEach((m, i) =>
    tone(midiFreq(m), t + i * 0.1, 0.36, "sine", 0.16, sfxGain as GainNode),
  );
}

/** Skeleton mage summon: spooky minor arpeggio + bone rattle. */
export function sfxBounceSummon(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  [69, 72, 76, 81].forEach((m, i) =>
    tone(midiFreq(m), t + i * 0.07, 0.34, "sine", 0.14, sfxGain as GainNode),
  );
  tone(midiFreq(57), t, 0.5, "triangle", 0.12, sfxGain, midiFreq(64));
  noiseBurst(t + 0.22, 0.09, 0.07, 3600);
  noiseBurst(t + 0.32, 0.07, 0.05, 4200);
}

export function sfxBounceRevive(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  [60, 64, 67, 72, 76, 79, 84].forEach((m, i) =>
    tone(midiFreq(m), t + i * 0.09, 0.55, "triangle", 0.26, sfxGain as GainNode),
  );
}

/** Stage cleared early: skip-a-stage jingle. */
export function sfxBounceClear(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  [67, 72, 76, 79, 84].forEach((m, i) =>
    tone(midiFreq(m), t + i * 0.08, 0.4, "triangle", 0.28, sfxGain as GainNode),
  );
}

export function sfxBounceBoss(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  // war drums + a low horn stab
  [0, 0.22, 0.44].forEach((offset, i) => {
    tone(i === 2 ? 82 : 98, t + offset, 0.34, "sine", 0.36, sfxGain as GainNode, 49);
    noiseBurst(t + offset, 0.1, 0.1, 300);
  });
  tone(midiFreq(43), t + 0.44, 0.7, "sawtooth", 0.09, sfxGain);
  tone(midiFreq(50), t + 0.44, 0.7, "sawtooth", 0.07, sfxGain);
}

/** Boss down: full victory fanfare. */
export function sfxBounceVictory(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  const melody: [number, number][] = [
    [72, 0], [76, 0.14], [79, 0.28], [84, 0.42], [79, 0.62], [84, 0.76], [88, 0.95],
  ];
  for (const [m, offset] of melody) {
    tone(midiFreq(m), t + offset, 0.5, "triangle", 0.3, sfxGain);
    tone(midiFreq(m - 12), t + offset, 0.5, "sine", 0.14, sfxGain);
  }
  noiseBurst(t + 0.42, 0.2, 0.06, 5200);
}

/** Run over: descending slide down. */
export function sfxBounceDefeat(): void {
  const c = sfxReady();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  [67, 64, 60, 55].forEach((m, i) =>
    tone(midiFreq(m), t + i * 0.22, 0.55, "triangle", 0.26, sfxGain as GainNode),
  );
  tone(220, t + 0.85, 0.8, "sine", 0.18, sfxGain, 65);
}
