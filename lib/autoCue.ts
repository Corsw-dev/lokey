/** Client side of auto-pick: ask /api/peak for a song's hook and its replay
 *  heat, remember the answer, never make the player wait on it.
 *
 *  `fetchAutoCue` resolves null for every failure and for "no hook", so a caller
 *  only ever branches on cue-or-null. Hand-set cues are the caller's to prefer:
 *  call this only for a track that has none. `fetchHeat` is the same request
 *  seen from the strip: the bars, or null.
 *
 *  The cache is localStorage under `lokey:peak:<id>`: 7 days for a hook, 1 day
 *  for "none"; the heat is stored in the same entry and lives as long as it.
 *  Failures (offline, 5xx, bad body) are not cached, so a blip doesn't cost the
 *  song its hook for a day. */

export type AutoCue = { start: number; end: number };

/** What one song's answer holds: the hook (null for "none") and the replay
 *  `heat` the set screen draws as bars (null when the song has none). */
export type Peak = { cue: AutoCue | null; heat: number[] | null };

const HIT_MS = 7 * 86_400_000;
const NONE_MS = 86_400_000;
const MAX_PARALLEL = 2;
const TIMEOUT_MS = 6000;
const MAX_HEAT = 100;
const NO_PEAK: Peak = { cue: null, heat: null };

// Same pattern as VIDEO_ID in playlists.ts, repeated so this file has no
// imports and `node --test` can load it as it is.
const ID = /^[A-Za-z0-9_-]{11}$/;

const key = (id: string) => `lokey:peak:${id}`;

// ── pure parts ─────────────────────────────────────────────────────────────

/** A usable cue, or null: finite seconds with 0 <= start < end. */
export function asCue(x: unknown): AutoCue | null {
  if (x === null || typeof x !== "object") return null;
  const { start, end } = x as Record<string, unknown>;
  if (typeof start !== "number" || typeof end !== "number") return null;
  return Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start < end
    ? { start, end }
    : null;
}

/** A usable heat: 1 to 100 finite numbers in 0..1, or null. */
export function asHeat(x: unknown): number[] | null {
  if (!Array.isArray(x) || x.length === 0 || x.length > MAX_HEAT) return null;
  return x.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1) ? (x as number[]) : null;
}

/** The heat is stored with the cue, under the same key and the same expiry. With
 *  no heat the entry is byte for byte what it was before heat existed. */
export function encodeEntry(cue: AutoCue | null, now: number, heat?: number[] | null): string {
  return JSON.stringify(heat ? { at: now, cue, heat } : { at: now, cue });
}

/** `{cue}` for a fresh entry (cue null = remembered "none"), with `heat` when
 *  the entry carries it; null for a miss: absent, corrupt, expired, or stamped
 *  in the future (clock changed). An entry written before heat existed has no
 *  heat and is still good. A garbled heat costs the heat, not the entry. */
export function decodeEntry(raw: string | null, now: number): { cue: AutoCue | null; heat?: number[] } | null {
  if (!raw) return null;
  try {
    const entry: unknown = JSON.parse(raw);
    if (entry === null || typeof entry !== "object") return null;
    const { at, cue, heat } = entry as Record<string, unknown>;
    if (typeof at !== "number") return null;
    const parsed = cue === null ? null : asCue(cue);
    if (cue !== null && !parsed) return null;
    const age = now - at;
    if (!(age >= 0 && age < (parsed ? HIT_MS : NONE_MS))) return null;
    const h = asHeat(heat);
    return h ? { cue: parsed, heat: h } : { cue: parsed };
  } catch {
    return null;
  }
}

// ── storage (guarded: SSR, private mode, quota, disabled cookies) ──────────

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function remembered(id: string): { cue: AutoCue | null; heat?: number[] } | null {
  try {
    return decodeEntry(storage()?.getItem(key(id)) ?? null, Date.now());
  } catch {
    return null;
  }
}

function remember(id: string, cue: AutoCue | null, heat: number[] | null) {
  try {
    storage()?.setItem(key(id), encodeEntry(cue, Date.now(), heat));
  } catch {
    // quota or private mode: the answer just isn't kept
  }
}

// ── network: 2 at a time, one request per id ───────────────────────────────

let running = 0;
const waiting: (() => void)[] = [];

/** The slot is handed straight to the next waiter, so `running` never dips
 *  below the real count and the limit holds. */
async function limited<T>(job: () => Promise<T>): Promise<T> {
  if (running < MAX_PARALLEL) running++;
  else await new Promise<void>((resolve) => waiting.push(resolve));
  try {
    return await job();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

async function load(id: string): Promise<Peak> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`/api/peak?v=${id}`, { signal: abort.signal });
    if (!res.ok) return NO_PEAK;
    const body: unknown = await res.json();
    const cue = asCue(body);
    const heat = asHeat((body as { heat?: unknown } | null)?.heat);
    if (cue) {
      remember(id, cue, heat);
      return { cue, heat };
    }
    if ((body as { none?: unknown } | null)?.none === true) {
      remember(id, null, heat);
      return { cue: null, heat };
    }
    return NO_PEAK;
  } catch {
    return NO_PEAK;
  } finally {
    clearTimeout(timer);
  }
}

const inflight = new Map<string, Promise<Peak>>();

/** One song's hook and heat, from one request (or from localStorage). Never
 *  rejects; every failure is `{cue: null, heat: null}`. */
export function fetchPeak(videoId: string): Promise<Peak> {
  if (typeof window === "undefined" || !ID.test(videoId)) return Promise.resolve(NO_PEAK);
  const known = remembered(videoId);
  if (known) return Promise.resolve({ cue: known.cue, heat: known.heat ?? null });

  let pending = inflight.get(videoId);
  if (!pending) {
    pending = limited(() => load(videoId))
      .catch(() => NO_PEAK)
      .finally(() => inflight.delete(videoId));
    inflight.set(videoId, pending);
  }
  return pending;
}

/** The hook alone (what auto-pick wants). Shares its request with `fetchHeat`. */
export function fetchAutoCue(videoId: string): Promise<AutoCue | null> {
  return fetchPeak(videoId).then((p) => p.cue);
}

/** The heat alone (what the strip wants). Shares its request with `fetchAutoCue`. */
export function fetchHeat(videoId: string): Promise<number[] | null> {
  return fetchPeak(videoId).then((p) => p.heat);
}
