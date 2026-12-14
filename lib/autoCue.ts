/** Client side of auto-pick: ask /api/peak for a song's hook, remember the
 *  answer, never make the player wait on it.
 *
 *  `fetchAutoCue` resolves null for every failure and for "no hook", so a caller
 *  only ever branches on cue-or-null. Hand-set cues are the caller's to prefer:
 *  call this only for a track that has none.
 *
 *  The cache is localStorage under `lokey:peak:<id>`: 7 days for a hook, 1 day
 *  for "none". Failures (offline, 5xx, bad body) are not cached, so a blip
 *  doesn't cost the song its hook for a day. */

export type AutoCue = { start: number; end: number };

const HIT_MS = 7 * 86_400_000;
const NONE_MS = 86_400_000;
const MAX_PARALLEL = 2;
const TIMEOUT_MS = 6000;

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

export function encodeEntry(cue: AutoCue | null, now: number): string {
  return JSON.stringify({ at: now, cue });
}

/** `{cue}` for a fresh entry (cue null = remembered "none"); null for a miss:
 *  absent, corrupt, expired, or stamped in the future (clock changed). */
export function decodeEntry(raw: string | null, now: number): { cue: AutoCue | null } | null {
  if (!raw) return null;
  try {
    const entry: unknown = JSON.parse(raw);
    if (entry === null || typeof entry !== "object") return null;
    const { at, cue } = entry as Record<string, unknown>;
    if (typeof at !== "number") return null;
    const parsed = cue === null ? null : asCue(cue);
    if (cue !== null && !parsed) return null;
    const age = now - at;
    return age >= 0 && age < (parsed ? HIT_MS : NONE_MS) ? { cue: parsed } : null;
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

function remembered(id: string): { cue: AutoCue | null } | null {
  try {
    return decodeEntry(storage()?.getItem(key(id)) ?? null, Date.now());
  } catch {
    return null;
  }
}

function remember(id: string, cue: AutoCue | null) {
  try {
    storage()?.setItem(key(id), encodeEntry(cue, Date.now()));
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

async function load(id: string): Promise<AutoCue | null> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`/api/peak?v=${id}`, { signal: abort.signal });
    if (!res.ok) return null;
    const body: unknown = await res.json();
    const cue = asCue(body);
    if (cue) {
      remember(id, cue);
      return cue;
    }
    if ((body as { none?: unknown } | null)?.none === true) remember(id, null);
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const inflight = new Map<string, Promise<AutoCue | null>>();

export function fetchAutoCue(videoId: string): Promise<AutoCue | null> {
  if (typeof window === "undefined" || !ID.test(videoId)) return Promise.resolve(null);
  const known = remembered(videoId);
  if (known) return Promise.resolve(known.cue);

  let pending = inflight.get(videoId);
  if (!pending) {
    pending = limited(() => load(videoId))
      .catch(() => null)
      .finally(() => inflight.delete(videoId));
    inflight.set(videoId, pending);
  }
  return pending;
}
