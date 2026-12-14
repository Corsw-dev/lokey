// node --test
import test from "node:test";
import assert from "node:assert/strict";
import { seedFrom, waveAt } from "./wave.ts";

const xs = Array.from({ length: 101 }, (_, i) => i / 100);
const ts = [0, 0.4, 1.7, 12, 300, 86400];

test("waveAt stays inside [-1, 1] for any seed, time and amplitude", () => {
  for (const seed of [0, 1, 17, 433, 999.5]) {
    for (const t of ts) {
      for (const x of xs) {
        for (const amp of [0.25, 1, 3]) {
          const y = waveAt(x, t, seed, amp);
          assert.ok(y >= -1 && y <= 1, `out of range: ${y}`);
        }
      }
    }
  }
});

test("amp 0 is exactly flat, and so is a negative or NaN amp", () => {
  for (const x of xs) {
    assert.equal(waveAt(x, 3.3, 42, 0), 0);
    assert.equal(waveAt(x, 3.3, 42, -1), 0);
    assert.equal(waveAt(x, 3.3, 42, NaN), 0);
  }
});

test("same seed gives the same line", () => {
  for (const x of xs) {
    assert.equal(waveAt(x, 2.5, 7, 1), waveAt(x, 2.5, 7, 1));
  }
});

test("a different seed gives a different line", () => {
  const diff = xs.filter((x) => waveAt(x, 2.5, 7, 1) !== waveAt(x, 2.5, 8, 1));
  assert.ok(diff.length > 50, `only ${diff.length} points differ`);
});

test("the line moves over time while playing", () => {
  const diff = xs.filter((x) => waveAt(x, 0, 7, 1) !== waveAt(x, 5, 7, 1));
  assert.ok(diff.length > 50);
});

test("both ends are anchored", () => {
  assert.equal(waveAt(0, 1, 5, 1), 0);
  assert.ok(Math.abs(waveAt(1, 1, 5, 1)) < 1e-9);
});

test("seedFrom is stable and spreads ids", () => {
  assert.equal(seedFrom("dHU8B76kR_s"), seedFrom("dHU8B76kR_s"));
  assert.notEqual(seedFrom("dHU8B76kR_s"), seedFrom("WALhMdVuCYE"));
  const s = seedFrom("anything");
  assert.ok(s >= 0 && s < 1000);
});
