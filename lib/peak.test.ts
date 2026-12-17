// node --test
//
// Fixtures are small synthetic pages whose STRUCTURE was checked against real
// watch pages fetched on 2026-12-14 (macroMarkersListEntity with string millis,
// both ytInitialData embeddings, videoDetails.lengthSeconds as a string). The
// older HEATSEEKER shape was not served that day; its fixture is from memory.
import test from "node:test";
import assert from "node:assert/strict";
import {
  analyseHtml,
  extractInitialData,
  heatmapOf,
  heatOf,
  hookFromHtml,
  peakBody,
  pickHook,
  type Bucket,
} from "./peak.ts";

/** n buckets of `dur` seconds; `score(i)` gives each one's intensity. */
function buckets(n: number, dur: number, score: (i: number) => number): Bucket[] {
  return Array.from({ length: n }, (_, i) => ({ start: i * dur, dur, score: score(i) }));
}

/** Bucket 0 inflated to 1 (everybody starts there), a flat 0.2 floor, and a
 *  plateau of 0.9 over buckets [from, from + len). */
const plateau = (from: number, len: number) => (i: number) =>
  i === 0 ? 1 : i >= from && i < from + len ? 0.9 : 0.2;

// ── page builders (real structure) ─────────────────────────────────────────

function rawMacro(markers: unknown[], markerType = "MARKER_TYPE_HEATMAP") {
  return {
    responseContext: {},
    frameworkUpdates: {
      entityBatchUpdate: {
        mutations: [
          { type: "ENTITY_MUTATION_TYPE_DELETE", entityKey: "x" },
          {
            type: "ENTITY_MUTATION_TYPE_REPLACE",
            payload: {
              macroMarkersListEntity: {
                key: "k",
                externalVideoId: "dQw4w9WgXcQ",
                markersList: { markerType, markers },
              },
            },
          },
          { type: "ENTITY_MUTATION_TYPE_REPLACE", payload: { likeStatusEntity: { key: "k" } } },
        ],
      },
    },
  };
}

function macroData(bs: Bucket[], markerType?: string) {
  return rawMacro(
    bs.map((b) => ({
      startMillis: String(Math.round(b.start * 1000)), // strings, as on the real page
      durationMillis: String(Math.round(b.dur * 1000)),
      intensityScoreNormalized: b.score,
    })),
    markerType,
  );
}

function seekerData(bs: Bucket[]) {
  return {
    playerOverlays: {
      playerOverlayRenderer: {
        decoratedPlayerBarRenderer: {
          decoratedPlayerBarRenderer: {
            playerBar: {
              multiMarkersPlayerBarRenderer: {
                markersMap: [
                  { key: "DESCRIPTION_CHAPTERS", value: { chapters: [] } },
                  {
                    key: "HEATSEEKER",
                    value: {
                      heatmap: {
                        heatmapRenderer: {
                          heatMarkers: bs.map((b) => ({
                            heatMarkerRenderer: {
                              timeRangeStartMillis: Math.round(b.start * 1000),
                              markerDurationMillis: Math.round(b.dur * 1000),
                              heatMarkerIntensityScoreNormalized: b.score,
                            },
                          })),
                        },
                      },
                    },
                  },
                ],
              },
            },
          },
        },
      },
    },
  };
}

const player = (lengthSeconds: string, extra: object = {}) => ({
  playabilityStatus: { status: "OK" },
  videoDetails: { videoId: "dQw4w9WgXcQ", lengthSeconds, isLiveContent: false, ...extra },
});

/** Awkward on purpose: braces, quotes and an escaped quote inside a string, so
 *  a lazy `{.*?};` would stop in the wrong place. */
const TRAP = { title: 'a } { "quoted" \\ b };', n: [1, { x: "}" }] };

/** The classic embedding: two `var` scripts. */
function classicPage(data: object, pl: object) {
  return (
    `<html><script nonce="a">var ytInitialPlayerResponse = ${JSON.stringify({ ...pl, trap: TRAP })};var meta = {};</script>` +
    `<script nonce="a">var ytInitialData = ${JSON.stringify({ ...data, trap: TRAP })};</script>` +
    `<script>(function(e,c,l,f){})(a.ytPageType,a.ytCommand,a.ytInitialData,a.ytInitialPlayerResponse)</script></html>`
  );
}

/** The newer embedding: ytInitialData lives in a JSON script tag. */
function tagPage(data: object, pl: object) {
  return (
    `<html><script nonce="a">var ytInitialPlayerResponse = ${JSON.stringify(pl)};</script>` +
    `<script id="yt-initial-data" type="application/json" nonce="a">${JSON.stringify(data)}</script>` +
    `<script nonce="a">var ytDataEl = document.getElementById('yt-initial-data'); window['ytInitialData'] = JSON.parse(ytDataEl.textContent);</script></html>`
  );
}

const SONG = buckets(100, 2, plateau(40, 23)); // 200 s song, plateau at 80..126 s

// ── extractInitialData ─────────────────────────────────────────────────────

test("extracts both objects from the classic var embedding", () => {
  const { data, player: p } = extractInitialData(classicPage(macroData(SONG), player("200")));
  assert.ok(data && p);
  assert.deepEqual((data as { trap: unknown }).trap, TRAP);
  assert.equal((p as { videoDetails: { lengthSeconds: string } }).videoDetails.lengthSeconds, "200");
});

test("extracts ytInitialData from the yt-initial-data script tag, ignoring the JSON.parse decoy", () => {
  const { data, player: p } = extractInitialData(tagPage(macroData(SONG), player("200")));
  assert.ok(data && p);
  assert.equal(heatmapOf(data).length, 100);
});

test("the window['ytInitialData'] form is read too", () => {
  const html = `<script>window['ytInitialData'] = ${JSON.stringify(macroData(SONG))};</script>`;
  assert.equal(heatmapOf(extractInitialData(html).data).length, 100);
});

test("malformed or missing JSON gives null, never a throw", () => {
  assert.deepEqual(extractInitialData(""), { data: null, player: null });
  assert.deepEqual(extractInitialData("<html>nothing here</html>"), { data: null, player: null });
  assert.deepEqual(extractInitialData("var ytInitialData = {not json};"), { data: null, player: null });
  assert.deepEqual(extractInitialData('var ytInitialData = {"a":{"b":1'), { data: null, player: null }); // cut off
  assert.deepEqual(extractInitialData('var ytInitialPlayerResponse = {"a":"unterminated};'), { data: null, player: null });
  // a bad first match falls through to a good later form
  const html = `var ytInitialData = {bad};<script id="yt-initial-data">${JSON.stringify({ ok: 1 })}</script>`;
  assert.deepEqual(extractInitialData(html).data, { ok: 1 });
});

// ── heatmapOf ──────────────────────────────────────────────────────────────

test("heatmapOf reads the macroMarkers shape: string millis become seconds", () => {
  const got = heatmapOf(macroData(buckets(3, 2.14, (i) => [1, 0.42, 0.36][i])));
  assert.deepEqual(got, [
    { start: 0, dur: 2.14, score: 1 },
    { start: 2.14, dur: 2.14, score: 0.42 },
    { start: 4.28, dur: 2.14, score: 0.36 },
  ]);
});

test("heatmapOf reads the older HEATSEEKER shape (numeric millis)", () => {
  const got = heatmapOf(seekerData(buckets(3, 1.5, (i) => i / 4)));
  assert.deepEqual(got, [
    { start: 0, dur: 1.5, score: 0 },
    { start: 1.5, dur: 1.5, score: 0.25 },
    { start: 3, dur: 1.5, score: 0.5 },
  ]);
});

test("heatmapOf returns [] when there is no heatmap", () => {
  assert.deepEqual(heatmapOf(null), []);
  assert.deepEqual(heatmapOf("nope"), []);
  assert.deepEqual(heatmapOf({}), []);
  assert.deepEqual(heatmapOf({ frameworkUpdates: { entityBatchUpdate: { mutations: "x" } } }), []);
  // the real page of a video nobody has replayed: mutations without the entity
  assert.deepEqual(heatmapOf({ frameworkUpdates: { entityBatchUpdate: { mutations: [{ payload: { likeStatusEntity: {} } }] } } }), []);
  // a markers list that is not a heatmap (chapters, say) is not used
  assert.deepEqual(heatmapOf(macroData(SONG, "MARKER_TYPE_CHAPTERS")), []);
});

test("heatmapOf drops junk buckets and sorts by start", () => {
  const data = rawMacro([
    { startMillis: "4000", durationMillis: "2000", intensityScoreNormalized: 0.5 },
    { startMillis: "0", durationMillis: "2000", intensityScoreNormalized: 1 },
    { startMillis: "abc", durationMillis: "2000", intensityScoreNormalized: 1 },
    { startMillis: "2000", durationMillis: "0", intensityScoreNormalized: 1 },
    { startMillis: "2000", durationMillis: "2000" },
    null,
  ]);
  assert.deepEqual(heatmapOf(data).map((b) => b.start), [0, 4]);
});

// ── pickHook ───────────────────────────────────────────────────────────────

test("picks the plateau, with a 2 s lead-in and a 45 s window", () => {
  // 100 x 2 s, plateau = buckets 40..62 (80 s .. 126 s); window = 23 buckets
  assert.deepEqual(pickHook(SONG, 200), { start: 78, end: 125 });
});

/** Replay curve that only falls: 0.5 at 6 s down to ~0.04, like most songs. */
const decay = (i: number) => 0.5 * Math.exp((-2.5 * i) / 100);
/** Cheap deterministic noise in [-1, 1], so "noisy" tests never flake. */
function noise(seed: number) {
  let x = seed;
  return () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 2147483648) - 1;
}

test("a pure decay has no hook: null, not the opening", () => {
  assert.equal(pickHook(buckets(100, 2, (i) => (i === 0 ? 1 : decay(i))), 200), null);
  assert.equal(pickHook(buckets(100, 2, (i) => (i === 0 ? 1 : 0.9 - i * 0.008)), 200), null); // linear fall
  const steps = buckets(100, 2, (i) => (i === 0 ? 1 : 0.8 - 0.2 * Math.floor(i / 25))); // staircase down
  assert.equal(pickHook(steps, 200), null);
});

test("a flat curve has no hook, even with a little noise", () => {
  assert.equal(pickHook(buckets(100, 2, (i) => (i === 0 ? 1 : 0.2)), 200), null);
  const n = noise(7);
  assert.equal(pickHook(buckets(100, 2, (i) => (i === 0 ? 1 : 0.4 * (1 + 0.01 * n()))), 200), null);
});

test("a bump on a decaying curve is found, not the opening", () => {
  // 100 x 2 s; buckets 38..52 run 50% above the trend = 76 s .. 106 s
  const bump = (i: number) => (i === 0 ? 1 : decay(i) * (i >= 38 && i <= 52 ? 1.5 : 1));
  const hook = pickHook(buckets(100, 2, bump), 200);
  assert.ok(hook, "a bump is a hook");
  assert.ok(hook.start <= 76 && hook.end >= 106, `window ${hook.start}-${hook.end} must cover the bump`);
  assert.ok(hook.start > 40, "and not the opening");
  assert.equal(hook.end - hook.start, 47);
  // an early one, a few buckets after the 5 s skip, is still a bump (20 s .. 44 s)
  const early = pickHook(buckets(100, 2, (i) => (i === 0 ? 1 : decay(i) * (i >= 10 && i <= 21 ? 1.5 : 1))), 200);
  assert.ok(early && early.start <= 20 && early.end >= 44, JSON.stringify(early));
});

test("the bucket-0 spike is ignored: it can't make a hook on its own or move one", () => {
  const spiky = (i: number) => (i === 0 ? 1 : 0.2);
  assert.equal(pickHook(buckets(100, 2, spiky), 200), null); // only the spike: nothing
  const bump = (i: number) => (i === 0 ? 50 : 0.2 * (i >= 40 && i < 63 ? 4.5 : 1)); // absurd spike
  assert.deepEqual(pickHook(buckets(100, 2, bump), 200), { start: 78, end: 125 });
});

test("a hook at the end of the song is clamped to duration - 2", () => {
  // 100 x 1 s: window = min(45, 40) = 40 buckets, plateau 60..99
  const tail = buckets(100, 1, plateau(60, 40));
  assert.deepEqual(pickHook(tail, 100), { start: 58, end: 98 });
});

test("a result shorter than 15 s is refused", () => {
  // 30 s song: window 12 s + 2 s lead-in = 14 s
  assert.equal(pickHook(buckets(30, 1, plateau(10, 12)), 30), null);
  // 35 s song: window 14 s + 2 s = 16 s, allowed
  const ok = pickHook(buckets(35, 1, plateau(10, 14)), 35);
  assert.ok(ok && ok.end - ok.start >= 15);
});

test("videos over 15 minutes are never cut, and 15 minutes exactly still is", () => {
  const set = buckets(100, 144.37, plateau(40, 1));
  assert.equal(pickHook(set, 14437), null); // a real 4 h mix
  assert.equal(pickHook(buckets(100, 9.01, plateau(40, 5)), 901), null);
  assert.ok(pickHook(buckets(100, 9, plateau(40, 5)), 900));
});

test("too few buckets, no heatmap and nonsense durations all give null", () => {
  assert.equal(pickHook(buckets(19, 10, plateau(5, 3)), 190), null);
  assert.ok(pickHook(buckets(20, 10, plateau(5, 3)), 200));
  assert.equal(pickHook([], 200), null);
  for (const d of [NaN, 0, -5, Infinity]) assert.equal(pickHook(SONG, d), null);
});

test("equal bumps: the earlier window wins", () => {
  const twins = (i: number) => (i === 0 ? 1 : (i >= 20 && i < 43) || (i >= 60 && i < 83) ? 0.9 : 0.2);
  assert.deepEqual(pickHook(buckets(100, 2, twins), 200), { start: 38, end: 85 });
});

// Real curves, saved from the watch pages on 2026-12-14 (2 decimals).
const REAL = {
  // Rick Astley - Never Gonna Give You Up, 213 s, 100 x 2.14 s. First chorus ~43 to 60 s.
  rick: [1, 0.42, 0.36, 0.3, 0.28, 0.24, 0.21, 0.2, 0.19, 0.2, 0.19, 0.18, 0.18, 0.17, 0.18, 0.18, 0.2, 0.2, 0.22, 0.26, 0.27, 0.26, 0.25, 0.23, 0.22, 0.21, 0.2, 0.18, 0.17, 0.17, 0.15, 0.15, 0.15, 0.16, 0.15, 0.16, 0.17, 0.17, 0.18, 0.19, 0.18, 0.18, 0.17, 0.18, 0.17, 0.17, 0.17, 0.16, 0.16, 0.16, 0.15, 0.15, 0.14, 0.14, 0.14, 0.13, 0.13, 0.13, 0.12, 0.13, 0.12, 0.11, 0.11, 0.11, 0.11, 0.11, 0.11, 0.11, 0.1, 0.11, 0.1, 0.1, 0.11, 0.11, 0.11, 0.12, 0.13, 0.13, 0.13, 0.13, 0.12, 0.11, 0.1, 0.1, 0.1, 0.09, 0.09, 0.08, 0.08, 0.09, 0.07, 0.06, 0.06, 0.05, 0.05, 0.03, 0.02, 0.01, 0, 0.01],
  // Brent Faiyaz - Trust, 165 s, 100 x 1.65 s. YouTube labels 51-54 s and 82.5-107 s.
  trust: [1, 0.3, 0.3, 0.31, 0.32, 0.34, 0.35, 0.35, 0.36, 0.37, 0.36, 0.37, 0.38, 0.39, 0.38, 0.38, 0.38, 0.37, 0.38, 0.37, 0.37, 0.37, 0.37, 0.37, 0.38, 0.38, 0.38, 0.39, 0.39, 0.39, 0.4, 0.4, 0.44, 0.39, 0.42, 0.4, 0.39, 0.39, 0.39, 0.4, 0.39, 0.39, 0.39, 0.38, 0.39, 0.39, 0.39, 0.4, 0.41, 0.41, 0.43, 0.43, 0.44, 0.47, 0.48, 0.49, 0.52, 0.53, 0.52, 0.53, 0.52, 0.48, 0.46, 0.47, 0.44, 0.42, 0.41, 0.38, 0.37, 0.37, 0.35, 0.34, 0.34, 0.33, 0.32, 0.37, 0.31, 0.31, 0.32, 0.33, 0.3, 0.3, 0.3, 0.28, 0.26, 0.24, 0.21, 0.2, 0.17, 0.15, 0.21, 0.11, 0.09, 0.17, 0.06, 0.04, 0.03, 0.01, 0, 0.02],
  // Givēon - Heartbreak Anniversary, 248 s, 100 x 2.48 s. YouTube label 39.7-89.3 s.
  giveon: [1, 0.37, 0.4, 0.4, 0.44, 0.44, 0.45, 0.47, 0.5, 0.52, 0.55, 0.56, 0.6, 0.61, 0.63, 0.68, 0.71, 0.73, 0.73, 0.74, 0.73, 0.73, 0.74, 0.76, 0.79, 0.82, 0.84, 0.87, 0.89, 0.85, 0.84, 0.8, 0.8, 0.76, 0.75, 0.72, 0.71, 0.68, 0.67, 0.66, 0.66, 0.62, 0.61, 0.6, 0.6, 0.59, 0.58, 0.57, 0.56, 0.55, 0.54, 0.54, 0.54, 0.54, 0.54, 0.54, 0.55, 0.54, 0.55, 0.55, 0.57, 0.56, 0.58, 0.58, 0.58, 0.56, 0.55, 0.54, 0.54, 0.52, 0.52, 0.51, 0.5, 0.49, 0.5, 0.5, 0.49, 0.49, 0.47, 0.44, 0.42, 0.4, 0.38, 0.36, 0.34, 0.31, 0.3, 0.28, 0.25, 0.23, 0.18, 0.14, 0.11, 0.08, 0.07, 0.04, 0.03, 0.01, 0, 0.09],
};

test("a real curve: Rick Astley lands on the first chorus, not the opening", () => {
  assert.equal(REAL.rick.length, 100);
  const hook = pickHook(buckets(100, 2.14, (i) => REAL.rick[i]), 213);
  // raw means said 4 to 51 s (verse). The chorus, 43 to 60 s, must be inside the window.
  assert.ok(hook && hook.start >= 28 && hook.start <= 42 && hook.end >= 62 && hook.end <= 90, JSON.stringify(hook));
});

test("a real curve: Brent Faiyaz - Trust covers its replay hump (80 to 104 s)", () => {
  const hook = pickHook(buckets(100, 1.65, (i) => REAL.trust[i]), 165);
  assert.ok(hook && hook.start <= 80 && hook.end >= 104, JSON.stringify(hook));
});

test("a real curve: Giveon - Heartbreak Anniversary (248 s, 100 x 2.48 s)", () => {
  assert.equal(REAL.giveon.length, 100);
  // window = 18 buckets (45 s / 2.48 s) around the 0.89 peak; YouTube's own label is 39.7-89.3 s
  assert.deepEqual(pickHook(buckets(100, 2.48, (i) => REAL.giveon[i]), 248), { start: 40, end: 87 });
});

// ── hookFromHtml (the whole page) ──────────────────────────────────────────

test("hookFromHtml: both page embeddings give the same hook", () => {
  const want = { start: 78, end: 125 };
  assert.deepEqual(hookFromHtml(classicPage(macroData(SONG), player("200"))), want);
  assert.deepEqual(hookFromHtml(tagPage(macroData(SONG), player("200"))), want);
  assert.deepEqual(hookFromHtml(classicPage(seekerData(SONG), player("200"))), want);
});

test("hookFromHtml: no heatmap, live, long or broken pages give null", () => {
  assert.equal(hookFromHtml(classicPage({ frameworkUpdates: {} }, player("200"))), null); // low-view video
  assert.equal(hookFromHtml(classicPage(macroData(SONG), player("20000"))), null); // a DJ set
  for (const flag of ["isLive", "isLiveContent", "isLowLatencyLiveStream", "isUpcoming"]) {
    assert.equal(hookFromHtml(classicPage(macroData(SONG), player("200", { [flag]: true }))), null, flag);
  }
  assert.equal(hookFromHtml(classicPage(macroData(SONG), player("not a number"))), null);
  assert.equal(hookFromHtml(`var ytInitialData = ${JSON.stringify(macroData(SONG))};`), null); // no player
  assert.equal(hookFromHtml("var ytInitialData = {broken"), null);
  assert.equal(hookFromHtml(""), null);
});

// ── heat (the strip's bars) ────────────────────────────────────────────────

test("heatOf: the scores in order, 2 decimals, clamped to 0..1, at most 100", () => {
  const got = heatOf(buckets(100, 2, (i) => (i === 0 ? 1.4 : i === 1 ? -0.2 : 0.123456)));
  assert.equal(got.length, 100);
  assert.equal(got[0], 1);
  assert.equal(got[1], 0);
  assert.equal(got[2], 0.12);
  assert.equal(heatOf(buckets(130, 1, () => 0.5)).length, 100);
});

test("heatOf is empty when there are too few buckets to be a heatmap", () => {
  assert.deepEqual(heatOf([]), []);
  assert.deepEqual(heatOf(buckets(19, 10, () => 0.5)), []);
  assert.equal(heatOf(buckets(20, 10, () => 0.5)).length, 20);
});

test("analyseHtml: a song gives its hook and its heat, from either embedding", () => {
  for (const html of [classicPage(macroData(SONG), player("200")), tagPage(macroData(SONG), player("200")), classicPage(seekerData(SONG), player("200"))]) {
    const r = analyseHtml(html);
    assert.deepEqual(r.hook, { start: 78, end: 125 });
    assert.equal(r.heat.length, 100);
    assert.equal(r.heat[0], 1);
    assert.equal(r.heat[50], 0.9);
    assert.equal(r.heat[10], 0.2);
  }
});

test("analyseHtml: a curve with no hook still has heat (the shape is worth drawing)", () => {
  const r = analyseHtml(classicPage(macroData(buckets(100, 2, (i) => (i === 0 ? 1 : decay(i)))), player("200")));
  assert.equal(r.hook, null);
  assert.equal(r.heat.length, 100);
});

test("analyseHtml: sets over 15 minutes, live pages and pages with no heatmap have no heat", () => {
  assert.deepEqual(analyseHtml(classicPage(macroData(SONG), player("20000"))), { hook: null, heat: [] });
  assert.deepEqual(analyseHtml(classicPage(macroData(SONG), player("901"))), { hook: null, heat: [] });
  assert.equal(analyseHtml(classicPage(macroData(SONG), player("900"))).heat.length, 100);
  assert.deepEqual(analyseHtml(classicPage(macroData(SONG), player("200", { isLive: true }))), { hook: null, heat: [] });
  assert.deepEqual(analyseHtml(classicPage({ frameworkUpdates: {} }, player("200"))), { hook: null, heat: [] });
  assert.deepEqual(analyseHtml(""), { hook: null, heat: [] });
  assert.deepEqual(analyseHtml(classicPage(macroData(SONG), player("nope"))), { hook: null, heat: [] });
});

test("peakBody: start, end and heat next to each other; the old keys are unchanged", () => {
  const { body, kind } = peakBody(classicPage(macroData(SONG), player("200")));
  assert.equal(kind, "hit");
  assert.deepEqual(Object.keys(body), ["start", "end", "heat"]);
  assert.equal((body as { start: number }).start, 78);
  assert.equal((body as { end: number }).end, 125);
});

test("peakBody: no hook is {none: true}, with the heat when there is some, and bare when there is not", () => {
  const decayPage = classicPage(macroData(buckets(100, 2, (i) => (i === 0 ? 1 : decay(i)))), player("200"));
  const withHeat = peakBody(decayPage);
  assert.equal(withHeat.kind, "none");
  assert.deepEqual(Object.keys(withHeat.body), ["none", "heat"]);
  assert.equal((withHeat.body as { none: boolean }).none, true);

  assert.deepEqual(peakBody(classicPage({ frameworkUpdates: {} }, player("200"))), { body: { none: true }, kind: "none" });
  assert.deepEqual(peakBody(""), { body: { none: true }, kind: "none" });
});
