// node --test
import test from "node:test";
import assert from "node:assert/strict";
import {
  BAR_COUNT,
  MIN_BAR,
  barStates,
  flagPercents,
  playheadPercent,
  seededBars,
  seekFromKey,
  seekFromPointer,
  toBars,
} from "./heat.ts";

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

// ── toBars ──────────────────────────────────────────────────────────────────

test("toBars: the bar count is what was asked for, every height in [MIN_BAR, 1]", () => {
  const heat = Array.from({ length: 100 }, (_, i) => (i === 0 ? 1 : 0.2 + 0.6 * Math.sin(i / 9) ** 2));
  for (const n of [1, 7, 56, BAR_COUNT, 100, 150]) {
    const bars = toBars(heat, n);
    assert.equal(bars.length, n);
    for (const b of bars) assert.ok(b >= MIN_BAR && b <= 1, String(b));
  }
});

test("toBars ignores the first 5% when scaling, so the inflated start cannot flatten the song", () => {
  // Bucket 0 is everybody pressing play. The chorus (0.8) must still reach full height.
  const heat = [1, ...Array.from({ length: 99 }, (_, i) => (i >= 40 && i < 60 ? 0.8 : 0.2))];
  const bars = toBars(heat, 100);
  near(bars[50], 1);
  near(bars[20], 0.25);
  near(bars[0], 1); // the spike itself is clamped, not drawn off the strip
});

test("toBars resamples: 4 buckets into 2 bars averages the pairs", () => {
  const bars = toBars([0.2, 0.4, 0.6, 0.8], 2);
  near(bars[0], 0.3 / 0.7);
  near(bars[1], 1);
});

test("toBars resamples up: 2 buckets into 4 bars repeats each", () => {
  const bars = toBars([0.5, 1], 4);
  assert.deepEqual(bars.map((b) => Number(b.toFixed(3))), [0.5, 0.5, 1, 1]);
});

test("toBars gives [] when there is nothing to draw", () => {
  assert.deepEqual(toBars([], 88), []);
  assert.deepEqual(toBars([0.5, 0.5], 0), []);
  assert.deepEqual(toBars([0.5, 0.5], 2.5), []);
  assert.deepEqual(toBars(Array(100).fill(0), 88), []); // all zero: no structure
  assert.deepEqual(toBars([NaN, NaN, NaN], 3), []);
});

// ── seededBars ──────────────────────────────────────────────────────────────

test("seededBars: same id, same bars; another id, other bars", () => {
  assert.deepEqual(seededBars("dHU8B76kR_s", BAR_COUNT), seededBars("dHU8B76kR_s", BAR_COUNT));
  assert.notDeepEqual(seededBars("dHU8B76kR_s", BAR_COUNT), seededBars("WALhMdVuCYE", BAR_COUNT));
});

test("seededBars is bounded and the right length, down to one bar", () => {
  for (const n of [1, 2, 56, BAR_COUNT]) {
    const bars = seededBars("TWqUtor6Gdc", n);
    assert.equal(bars.length, n);
    for (const b of bars) assert.ok(b >= MIN_BAR && b <= 1, String(b));
  }
  assert.deepEqual(seededBars("x", 0), []);
  assert.deepEqual(seededBars("x", -3), []);
});

// ── barStates ───────────────────────────────────────────────────────────────

test("barStates: outside the window is off, inside and unplayed is on, inside and played is played", () => {
  // 10 bars over 100 s: bar i is centred at 10i + 5. Window 30..70, playhead at 50.
  const s = barStates(10, { start: 30, end: 70 }, 50, 100);
  assert.deepEqual(s, ["off", "off", "off", "played", "played", "on", "on", "off", "off", "off"]);
});

test("barStates: no window (hooks off, no hook, Play full) means the whole strip counts", () => {
  assert.deepEqual(barStates(4, null, 30, 100), ["played", "on", "on", "on"]);
  // a window that ends before it starts is no window
  assert.deepEqual(barStates(4, { start: 60, end: 20 }, 0, 100), ["on", "on", "on", "on"]);
});

test("barStates: bars outside the window are never played, even behind the playhead", () => {
  const s = barStates(10, { start: 30, end: 70 }, 95, 100);
  assert.deepEqual(s, ["off", "off", "off", "played", "played", "played", "played", "off", "off", "off"]);
});

test("barStates: unknown duration draws every bar as on, never throws", () => {
  assert.deepEqual(barStates(3, { start: 1, end: 2 }, 1, 0), ["on", "on", "on"]);
  assert.deepEqual(barStates(3, null, NaN, NaN), ["on", "on", "on"]);
  assert.deepEqual(barStates(0, null, 0, 100), []);
});

// ── seekFromPointer / seekFromKey ───────────────────────────────────────────

test("seekFromPointer maps x across the strip and clamps at both edges", () => {
  assert.equal(seekFromPointer(0, 400, 200), 0);
  assert.equal(seekFromPointer(200, 400, 200), 100);
  assert.equal(seekFromPointer(400, 400, 200), 200);
  assert.equal(seekFromPointer(-50, 400, 200), 0);
  assert.equal(seekFromPointer(9999, 400, 200), 200);
});

test("seekFromPointer answers 0 for nonsense instead of NaN", () => {
  assert.equal(seekFromPointer(10, 0, 200), 0);
  assert.equal(seekFromPointer(10, 400, 0), 0);
  assert.equal(seekFromPointer(10, 400, NaN), 0);
  assert.equal(seekFromPointer(NaN, 400, 200), 0);
});

test("seekFromKey: arrows move 5 s, Home and End jump, everything clamps", () => {
  assert.equal(seekFromKey("ArrowRight", 72, 228), 77);
  assert.equal(seekFromKey("ArrowLeft", 72, 228), 67);
  assert.equal(seekFromKey("ArrowLeft", 3, 228), 0);
  assert.equal(seekFromKey("ArrowRight", 226, 228), 228);
  assert.equal(seekFromKey("Home", 72, 228), 0);
  assert.equal(seekFromKey("End", 72, 228), 228);
  assert.equal(seekFromKey("ArrowRight", 10, 228, 15), 25);
});

test("seekFromKey ignores other keys and an unknown duration", () => {
  assert.equal(seekFromKey("a", 72, 228), null);
  assert.equal(seekFromKey("Enter", 72, 228), null);
  assert.equal(seekFromKey("ArrowRight", 72, 0), null);
  assert.equal(seekFromKey("Home", 72, NaN), null);
});

// ── flags and playhead ──────────────────────────────────────────────────────

test("flagPercents: where the IN and OUT flags go, null when there is no window", () => {
  assert.deepEqual(flagPercents({ start: 72, end: 112 }, 240), { start: 30, end: 46.666666666666664 });
  assert.deepEqual(flagPercents({ start: -5, end: 999 }, 240), { start: 0, end: 100 });
  assert.equal(flagPercents(null, 240), null);
  assert.equal(flagPercents({ start: 72, end: 112 }, 0), null);
  assert.equal(flagPercents({ start: 112, end: 72 }, 240), null);
});

test("playheadPercent is clamped and never NaN", () => {
  assert.equal(playheadPercent(60, 240), 25);
  assert.equal(playheadPercent(-4, 240), 0);
  assert.equal(playheadPercent(500, 240), 100);
  assert.equal(playheadPercent(5, 0), 0);
  assert.equal(playheadPercent(NaN, 240), 0);
});
