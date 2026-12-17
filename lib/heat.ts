// No React, no window, no runtime imports: `node --test` loads this file as it
// is, and lib/heat.test.ts drives every function here.

/** The bars of the strip: where they are, how tall, what colour. All pure.
 *
 *  Height is how often a slice of the song is replayed (YouTube's "Most
 *  replayed", 100 buckets), scaled by the tallest bar after the first 5% (the
 *  start is inflated: everybody starts there), so the shape of the song shows:
 *  the chorus is tall. With no replay data the strip draws `seededBars`
 *  instead, a quiet pattern from the video id. That pattern is DECORATIVE: it
 *  says nothing about the song, and the strip marks it aria-hidden. */

/** Bars on the set screen's strip. */
export const BAR_COUNT = 88;
/** The shortest a bar is drawn, as a fraction of the strip's height. */
export const MIN_BAR = 0.06;
/** Seconds one arrow key press moves the playhead. */
export const KEY_STEP_S = 5;
/** The first share of the song that is ignored when scaling. */
const SKIP_FRACTION = 0.05;

/** off: outside the hook window. on: inside it, not played yet. played: inside
 *  it, behind the playhead. */
export type BarState = "off" | "on" | "played";
/** A hook window in the video's own seconds. */
export type HookWindow = { start: number; end: number };

const known = (duration: number) => Number.isFinite(duration) && duration > 0;

/** Scale to 0..1 by the tallest value after the first 5%, floor at MIN_BAR.
 *  [] when there is nothing to scale (empty, or flat zero after the skip). */
function scale(values: number[]): number[] {
  const n = values.length;
  if (n === 0) return [];
  const skip = Math.min(Math.ceil(n * SKIP_FRACTION), n - 1);
  let max = 0;
  for (let i = skip; i < n; i++) if (values[i] > max) max = values[i];
  if (!(max > 0)) return [];
  return values.map((v) => Math.min(1, Math.max(MIN_BAR, v / max)));
}

/** `heat` (0..1 per bucket, at most 100) resampled to `n` bars by area, then
 *  scaled. [] when there is nothing to draw, so the caller falls back. */
export function toBars(heat: number[], n: number): number[] {
  if (!Number.isInteger(n) || n < 1 || heat.length === 0) return [];
  const m = heat.length;
  const raw: number[] = [];
  for (let i = 0; i < n; i++) {
    // Bar i covers [from, to) of the source, measured in buckets.
    const from = (i * m) / n;
    const to = ((i + 1) * m) / n;
    let sum = 0;
    let weight = 0;
    for (let j = Math.floor(from); j < Math.ceil(to) && j < m; j++) {
      const w = Math.min(j + 1, to) - Math.max(j, from);
      if (w > 0) {
        sum += (Number.isFinite(heat[j]) ? heat[j] : 0) * w;
        weight += w;
      }
    }
    raw.push(weight > 0 ? sum / weight : 0);
  }
  return scale(raw);
}

/** FNV-1a, the id as a 32-bit number. */
function hash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: a small seeded generator, so the same id always draws the same bars. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The decorative strip: a slow fall-off, one hump, a little noise. Deterministic
 *  per video id, `n` bars in [MIN_BAR, 1]. NOT data. */
export function seededBars(videoId: string, n: number): number[] {
  if (!Number.isInteger(n) || n < 1) return [];
  const rand = rng(hash(videoId));
  const hump = 0.3 + 0.35 * rand();
  const width = 0.07 + 0.05 * rand();
  const raw: number[] = [];
  for (let i = 0; i < n; i++) {
    const l = n > 1 ? i / (n - 1) : 0;
    const v =
      0.35 + 0.65 * Math.exp(-3.2 * l) + 0.55 * Math.exp(-(((l - hump) / width) ** 2)) + (rand() - 0.5) * 0.12;
    raw.push(Math.max(0, v));
  }
  return scale(raw);
}

/** The state of each of `n` bars. A bar is judged by its centre. `hook` null
 *  (hooks off, no hook, Play full) means the whole strip counts as the window.
 *  An unknown duration draws every bar as `on`. */
export function barStates(n: number, hook: HookWindow | null, playhead: number, duration: number): BarState[] {
  const out: BarState[] = [];
  const win = hook && hook.end > hook.start ? hook : null;
  for (let i = 0; i < n; i++) {
    if (!known(duration)) {
      out.push("on");
      continue;
    }
    const t = ((i + 0.5) / n) * duration;
    if (win && (t < win.start || t > win.end)) out.push("off");
    else out.push(t <= playhead ? "played" : "on");
  }
  return out;
}

/** The video second under a pointer at `x` (px from the strip's left edge) on a
 *  strip `width` px wide. Clamped to 0..duration; 0 for nonsense. */
export function seekFromPointer(x: number, width: number, duration: number): number {
  if (!Number.isFinite(x) || !(width > 0) || !known(duration)) return 0;
  return Math.min(1, Math.max(0, x / width)) * duration;
}

/** Where a strip seek may land. The strip shows the whole song, but while a hook
 *  window applies the engine ends the track at its OUT: a seek past it would hand
 *  over to the next song at the next tick. So it stops one second short of OUT
 *  (never before IN, for a window under a second). Before IN is allowed: it plays
 *  into the hook. `hook` null (hooks off, no hook, Play full) clamps nothing. */
export function clampSeek(seconds: number, hook: HookWindow | null): number {
  if (!hook || !(hook.end > hook.start)) return seconds;
  return Math.min(seconds, Math.max(hook.start, hook.end - 1));
}

/** The keys the strip keeps for itself whenever it has focus, even before the
 *  song's length is known (then they do nothing): the page's own handler would
 *  take Left and Right as previous and next track. */
export function stripOwnsKey(key: string): boolean {
  return ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(key);
}

/** Where a key press on the strip seeks to, or null when the key is not ours.
 *  Left and Right (and Down and Up) move `step` seconds, Home and End jump. */
export function seekFromKey(key: string, current: number, duration: number, step = KEY_STEP_S): number | null {
  if (!known(duration)) return null;
  const now = Number.isFinite(current) ? current : 0;
  const clamp = (s: number) => Math.min(duration, Math.max(0, s));
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return clamp(now - step);
    case "ArrowRight":
    case "ArrowUp":
      return clamp(now + step);
    case "Home":
      return 0;
    case "End":
      return duration;
    default:
      return null;
  }
}

/** The IN and OUT flags as percentages of the strip's width; null without a window. */
export function flagPercents(hook: HookWindow | null, duration: number): { start: number; end: number } | null {
  if (!hook || !known(duration) || !(hook.end > hook.start)) return null;
  const pct = (s: number) => Math.min(100, Math.max(0, (s / duration) * 100));
  return { start: pct(hook.start), end: pct(hook.end) };
}

/** The playhead as a percentage of the strip's width. */
export function playheadPercent(playhead: number, duration: number): number {
  if (!known(duration) || !Number.isFinite(playhead)) return 0;
  return Math.min(100, Math.max(0, (playhead / duration) * 100));
}
