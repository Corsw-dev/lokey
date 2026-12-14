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
/** The trend is whatever is wider than this share of the song (see trendOf). */
const TREND_FRACTION = 0.25;
/** The best window must run at least 10% above its own trend, else no hook.
 *  Real peaks on three popular songs came out at 1.15 to 1.20. A pure decay
 *  scores 1.00. Pure noise: those songs show 1 to 3% bucket noise, where a flat
 *  curve reaches 1.09 at its 95th percentile and a decaying one 1.02; it takes
 *  8% noise (a thinly watched video) before a noisy decay starts to pass. */
const MIN_LIFT = 1.1;
/** A bucket scoring under 5% of the peak is noise, not a trend to rise above. */
const TREND_FLOOR = 0.05;

/** The curve's own trend: a morphological opening (running minimum, then running
 *  maximum, window 2h+1). It follows any slow rise or fall exactly and removes
 *  every bump narrower than the window, which is what a chorus is.
 *
 *  Why not a moving average: a decaying curve (people leave) sits above its
 *  average at the start and below it at the end, so the "peak" lands on a
 *  boundary. The opening is exact on a monotone curve, but only if the edges are
 *  handled: the left is padded with the first value (a plateau, still monotone),
 *  and the right treats the outside as -Infinity in the minimum so a hook in the
 *  last stretch is not taken for trend. Known blind spot: a bump flush against
 *  the left edge (the very first usable bucket, ~6 s in) can't be told from the
 *  decay's shoulder and reads as trend. */
function trendOf(scores: number[], h: number): number[] {
  const p = [...new Array<number>(h).fill(scores[0]), ...scores];
  const last = p.length - 1;
  const eroded = p.map((_, i) => {
    if (i + h > last) return -Infinity;
    let m = Infinity;
    for (let j = Math.max(0, i - h); j <= i + h; j++) if (p[j] < m) m = p[j];
    return m;
  });
  return scores.map((_, i) => {
    const at = i + h; // index into p
    let m = -Infinity;
    for (let j = Math.max(0, at - h); j <= Math.min(last, at + h); j++) if (eroded[j] > m) m = eroded[j];
    return m;
  });
}

/** Detrend the heatmap, slide a window of min(45 s, 40% of the song) over it and
 *  keep the one that runs highest above its own trend (ratio of sums), then add
 *  a 2 s lead-in and clamp. null = don't cut.
 *
 *  Detrending matters because the heatmap is "relative replay intensity": people
 *  drop off, so the raw curve falls from the start and a raw-mean window always
 *  lands on the opening, never the chorus. A curve with no clear rise (a pure
 *  decay, or flat) has no hook and answers null: better the start than a guess. */
export function pickHook(buckets: Bucket[], durationSec: number): Hook | null {
  if (!Number.isFinite(durationSec) || durationSec <= 0 || durationSec > MAX_SONG_SEC) return null;
  if (buckets.length < MIN_BUCKETS) return null;

  const usable = buckets.filter((b) => b.start >= SKIP_SEC);
  const windowSec = Math.min(WINDOW_SEC, durationSec * WINDOW_FRACTION);
  const meanDur = usable.reduce((t, b) => t + b.dur, 0) / (usable.length || 1);
  const k = Math.max(1, Math.round(windowSec / meanDur));
  if (usable.length < k) return null;

  const scores = usable.map((b) => b.score);
  // The trend window is at least a bit wider than the hook window, so a bump the
  // size of the hook is still a bump and not "the trend".
  const h = Math.max(Math.round((usable.length * TREND_FRACTION) / 2), Math.ceil(k / 2) + 1);
  const floor = TREND_FLOOR * Math.max(...scores);
  const trend = trendOf(scores, h).map((t) => Math.max(t, floor));

  let sumScore = 0;
  let sumTrend = 0;
  for (let i = 0; i < k; i++) {
    sumScore += scores[i];
    sumTrend += trend[i];
  }
  let best = sumTrend > 0 ? sumScore / sumTrend : 0;
  let bestAt = 0;
  for (let i = 1; i + k <= scores.length; i++) {
    sumScore += scores[i + k - 1] - scores[i - 1];
    sumTrend += trend[i + k - 1] - trend[i - 1];
    const lift = sumTrend > 1e-9 ? sumScore / sumTrend : 0;
    if (lift > best) {
      best = lift;
      bestAt = i; // strict: ties keep the earlier window
    }
  }
  if (best < MIN_LIFT) return null;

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
