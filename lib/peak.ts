/** Auto-pick: read YouTube's "Most replayed" heatmap off the public watch page
 *  and turn it into a hook window.
 *
 *  Pure, no I/O. Unofficial and best-effort: the heatmap is not in the Data API
 *  or the IFrame API, only in JSON embedded in the page, and YouTube changes that
 *  without notice. Every function here answers "nothing" (null / []) rather than
 *  throw, so the caller can always fall back to playing from the start.
 *
 *  Shapes verified against real pages on 2026-12-14 (see README, "Auto-pick"):
 *  - heatmap, current:  data.frameworkUpdates.entityBatchUpdate.mutations[]
 *      .payload.macroMarkersListEntity.markersList  (markerType MARKER_TYPE_HEATMAP)
 *      .markers[] = { startMillis: "0", durationMillis: "2140", intensityScoreNormalized: 1 }
 *    Always 100 buckets, so bucket length is duration / 100. Millis are STRINGS.
 *  - heatmap, older (seen in 2023-24, NOT seen on 2026-12-14, fixture is from
 *    memory): data.playerOverlays.playerOverlayRenderer.decoratedPlayerBarRenderer
 *      .decoratedPlayerBarRenderer.playerBar.multiMarkersPlayerBarRenderer
 *      .markersMap[key HEATSEEKER].value.heatmap.heatmapRenderer.heatMarkers[]
 *      .heatMarkerRenderer = { timeRangeStartMillis, markerDurationMillis,
 *        heatMarkerIntensityScoreNormalized }
 *  - the page embeds ytInitialData two ways, both seen the same day:
 *      `var ytInitialData = {...};`  and
 *      `<script id="yt-initial-data" type="application/json">{...}</script>`
 *    ytInitialPlayerResponse is always `var ytInitialPlayerResponse = {...};`
 *    (its videoDetails.lengthSeconds is a string). */

export type Bucket = { start: number; dur: number; score: number };
export type Hook = { start: number; end: number };

// ── extracting the JSON ────────────────────────────────────────────────────

/** From the `{` at `open`, return the balanced object text. A regex can't do
 *  this (`.*?};` stops inside strings and nested objects), so count braces and
 *  skip over string literals, honouring backslash escapes. */
function balanced(src: string, open: number): string | null {
  let depth = 0;
  let inString = false;
  for (let i = open; i < src.length; i++) {
    const c = src.charCodeAt(i);
    if (inString) {
      if (c === 92) i++; // backslash: skip the escaped char
      else if (c === 34) inString = false;
    } else if (c === 34) inString = true;
    else if (c === 123) depth++;
    else if (c === 125 && --depth === 0) return src.slice(open, i + 1);
  }
  return null;
}

/** Each pattern ends just before the opening `{` (lookahead), so the match end
 *  is where the object starts. `window['ytInitialData'] = JSON.parse(` has no
 *  `{` after the `=` and correctly does not match. */
const DATA = [
  /\bytInitialData\s*=\s*(?=\{)/,
  /\bytInitialData["']\]\s*=\s*(?=\{)/,
  /id="yt-initial-data"[^>]*>\s*(?=\{)/,
];
const PLAYER = [
  /\bytInitialPlayerResponse\s*=\s*(?=\{)/,
  /\bytInitialPlayerResponse["']\]\s*=\s*(?=\{)/,
];

function pull(html: string, patterns: RegExp[]): unknown {
  for (const re of patterns) {
    const m = re.exec(html);
    if (!m) continue;
    const text = balanced(html, m.index + m[0].length);
    if (!text) continue;
    try {
      return JSON.parse(text);
    } catch {
      // try the next form
    }
  }
  return null;
}

/** `data` is ytInitialData, `player` is ytInitialPlayerResponse; either is null
 *  when absent or not valid JSON. */
export function extractInitialData(html: string): { data: unknown; player: unknown } {
  return { data: pull(html, DATA), player: pull(html, PLAYER) };
}

// ── reading the heatmap ────────────────────────────────────────────────────

/** Safe deep read: undefined instead of a TypeError on any missing step. */
function get(o: unknown, ...path: (string | number)[]): unknown {
  let cur = o;
  for (const key of path) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string | number, unknown>)[key];
  }
  return cur;
}

const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

/** Numbers arrive as strings ("2140") in one shape and numbers in the other. */
function num(x: unknown): number {
  return typeof x === "number" || typeof x === "string" ? Number(x) : NaN;
}

function bucket(startMs: unknown, durMs: unknown, score: unknown): Bucket | null {
  const start = num(startMs) / 1000;
  const dur = num(durMs) / 1000;
  const s = num(score);
  if (!Number.isFinite(start) || !Number.isFinite(dur) || !Number.isFinite(s)) return null;
  if (start < 0 || dur <= 0) return null;
  return { start, dur, score: s };
}

function fromMacroMarkers(data: unknown): Bucket[] {
  for (const m of list(get(data, "frameworkUpdates", "entityBatchUpdate", "mutations"))) {
    const markers = get(m, "payload", "macroMarkersListEntity", "markersList");
    if (get(markers, "markerType") !== "MARKER_TYPE_HEATMAP") continue;
    return list(get(markers, "markers")).flatMap((x) => {
      const b = bucket(
        get(x, "startMillis"),
        get(x, "durationMillis"),
        get(x, "intensityScoreNormalized"),
      );
      return b ? [b] : [];
    });
  }
  return [];
}

function fromHeatseeker(data: unknown): Bucket[] {
  const map = get(
    data,
    "playerOverlays",
    "playerOverlayRenderer",
    "decoratedPlayerBarRenderer",
    "decoratedPlayerBarRenderer",
    "playerBar",
    "multiMarkersPlayerBarRenderer",
    "markersMap",
  );
  for (const entry of list(map)) {
    if (get(entry, "key") !== "HEATSEEKER") continue;
    const markers = get(entry, "value", "heatmap", "heatmapRenderer", "heatMarkers");
    return list(markers).flatMap((x) => {
      const r = get(x, "heatMarkerRenderer");
      const b = bucket(
        get(r, "timeRangeStartMillis"),
        get(r, "markerDurationMillis"),
        get(r, "heatMarkerIntensityScoreNormalized"),
      );
      return b ? [b] : [];
    });
  }
  return [];
}

/** Heatmap buckets in seconds, ordered by start; [] when the page has none. */
export function heatmapOf(data: unknown): Bucket[] {
  const found = fromMacroMarkers(data);
  const buckets = found.length ? found : fromHeatseeker(data);
  return buckets.sort((a, b) => a.start - b.start);
}

// ── picking the hook ───────────────────────────────────────────────────────

/** Past this the song is a set or a mix and is never auto-cut. */
export const MAX_SONG_SEC = 900;
const MIN_BUCKETS = 20;
/** Bucket 0 is inflated: everybody starts there. */
const SKIP_SEC = 5;
const WINDOW_SEC = 45;
const WINDOW_FRACTION = 0.4;
const LEAD_SEC = 2;
const TAIL_SEC = 2;
const MIN_HOOK_SEC = 15;

/** Slide a window of min(45 s, 40% of the song) over the buckets, keep the one
 *  with the highest mean, then add a 2 s lead-in and clamp. null = don't cut.
 *
 *  The heatmap is "relative replay intensity", so on a song people mostly drop
 *  off the curve decays and the best window is just the first one after the
 *  skipped 5 s. That is a fair hook (the song's opening) rather than a bug. */
export function pickHook(buckets: Bucket[], durationSec: number): Hook | null {
  if (!Number.isFinite(durationSec) || durationSec <= 0 || durationSec > MAX_SONG_SEC) return null;
  if (buckets.length < MIN_BUCKETS) return null;

  const usable = buckets.filter((b) => b.start >= SKIP_SEC);
  const windowSec = Math.min(WINDOW_SEC, durationSec * WINDOW_FRACTION);
  const meanDur = usable.reduce((t, b) => t + b.dur, 0) / (usable.length || 1);
  const k = Math.max(1, Math.round(windowSec / meanDur));
  if (usable.length < k) return null;

  let sum = 0;
  for (let i = 0; i < k; i++) sum += usable[i].score;
  let best = sum;
  let bestAt = 0;
  for (let i = 1; i + k <= usable.length; i++) {
    sum += usable[i + k - 1].score - usable[i - 1].score;
    if (sum > best) {
      best = sum;
      bestAt = i; // strict: ties keep the earlier window
    }
  }

  const start = Math.max(0, usable[bestAt].start - LEAD_SEC);
  const end = Math.min(start + windowSec + LEAD_SEC, durationSec - TAIL_SEC);
  const hook = { start: Math.round(start), end: Math.round(end) };
  return hook.start < hook.end && hook.end - hook.start >= MIN_HOOK_SEC ? hook : null;
}

/** The whole job for one watch page: null whenever there is no safe hook
 *  (no heatmap, live, a set, unparseable, too short). */
export function hookFromHtml(html: string): Hook | null {
  const { data, player } = extractInitialData(html);
  const details = get(player, "videoDetails");
  if (!details) return null;
  // Live and ex-live content report nonsense durations and no stable heatmap.
  for (const flag of ["isLive", "isLiveContent", "isLowLatencyLiveStream", "isUpcoming"]) {
    if (get(details, flag) === true) return null;
  }
  return pickHook(heatmapOf(data), num(get(details, "lengthSeconds")));
}
