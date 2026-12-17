// node --test
import test from "node:test";
import assert from "node:assert/strict";
import { activeFull, applyPlayFull, startPlayFull } from "./playFull.ts";
import { offersPlayFull, stopPlayFull } from "./playFull.ts";
import type { Track } from "./queue.ts";
import type { PlayFull } from "./playFull.ts";

const tr = (n: number, cue: { start?: number; end?: number } = {}): Track => ({
  yt: `t${n}`,
  title: `Title ${n}`,
  artist: "A",
  ...cue,
});
const LIST = [tr(0, { start: 72, end: 112 }), tr(1, { start: 10, end: 50 }), tr(2)];

test("startPlayFull: fade mode keeps the start, single mode resumes at the playhead", () => {
  assert.deepEqual(startPlayFull(LIST, 0, "fade", 95.7), { index: 0, yt: "t0", resumeAt: null });
  assert.deepEqual(startPlayFull(LIST, 0, "single", 95.7), { index: 0, yt: "t0", resumeAt: 95 });
  assert.deepEqual(startPlayFull(LIST, 1, "single", -3), { index: 1, yt: "t1", resumeAt: 0 });
  assert.equal(startPlayFull([], 0, "fade", 0), null);
});

test("applyPlayFull removes the end of that track's cue and nothing else", () => {
  const out = applyPlayFull(LIST, 0, { index: 0, yt: "t0", resumeAt: null });
  assert.equal(out[0].start, 72, "the start stays, so the playing track is not restarted");
  assert.equal(out[0].end, undefined);
  assert.equal(out[1], LIST[1], "other tracks are the very same objects");
  assert.equal(out[2], LIST[2]);
  assert.equal(LIST[0].end, 112, "the input is not touched");
});

test("applyPlayFull in single mode also moves the start to where the listener is", () => {
  const out = applyPlayFull(LIST, 0, { index: 0, yt: "t0", resumeAt: 95 });
  assert.equal(out[0].start, 95);
  assert.equal(out[0].end, undefined);
});

test("applyPlayFull is the same array when it does not apply", () => {
  assert.equal(applyPlayFull(LIST, 0, null), LIST);
  // another track is current now: the old request no longer applies
  assert.equal(applyPlayFull(LIST, 1, { index: 0, yt: "t0", resumeAt: null }), LIST);
  // the list changed under the index: another song sits at 0 now
  const changed = [tr(9), tr(1)];
  assert.equal(applyPlayFull(changed, 0, { index: 0, yt: "t0", resumeAt: null }), changed);
});

test("applyPlayFull on a track with no cue changes nothing that matters", () => {
  const out = applyPlayFull(LIST, 2, { index: 2, yt: "t2", resumeAt: null });
  assert.equal(out[2].start, undefined);
  assert.equal(out[2].end, undefined);
});

test("activeFull only returns the request for the track that is current", () => {
  const full = { index: 1, yt: "t1", resumeAt: null };
  assert.equal(activeFull(full, 1, LIST), full);
  assert.equal(activeFull(full, 0, LIST), null, "moved on: reset");
  assert.equal(activeFull(full, 1, [tr(5), tr(6)]), null, "same index, other song");
  assert.equal(activeFull(null, 1, LIST), null);
});

// ── Play full OFF (review I-2) ───────────────────────────────────────────────
// `LIST` is the list WITHOUT the Play full change: t0's hook is 72..112, t1's 10..50.

test("stopPlayFull in fade mode just drops the request: the engine watches the end itself", () => {
  assert.equal(stopPlayFull(LIST, 0, "fade", true, 95.7), null);
  assert.equal(stopPlayFull(LIST, 0, "fade", true, 130), null, "past OUT too: the engine moves on by itself");
});

test("stopPlayFull in single mode resumes at the playhead with the hook's end back, not at IN", () => {
  assert.deepEqual(stopPlayFull(LIST, 0, "single", true, 95.7), { index: 0, yt: "t0", resumeAt: 95, keepEnd: true });
  const out = applyPlayFull(LIST, 0, stopPlayFull(LIST, 0, "single", true, 95.7) as PlayFull);
  assert.equal(out[0].start, 95, "reloads where the listener is");
  assert.equal(out[0].end, 112, "the hook's end is back");
  assert.equal(out[1], LIST[1], "other tracks are the very same objects");
  assert.equal(LIST[0].start, 72, "the input is not touched");
});

test("stopPlayFull in single mode at or past the hook's end: the hook is over, go to the next song", () => {
  assert.equal(stopPlayFull(LIST, 0, "single", true, 112), "next");
  assert.equal(stopPlayFull(LIST, 0, "single", true, 150.2), "next");
  assert.notEqual(stopPlayFull(LIST, 0, "single", true, 111.9), "next");
});

test("stopPlayFull has nothing to restore with hooks off, without an end, or without a track", () => {
  assert.equal(stopPlayFull(LIST, 0, "single", false, 150), null, "hooks off: no skip, the song plays on");
  assert.equal(stopPlayFull([tr(0, { start: 30 })], 0, "single", true, 150), null, "start-only cue");
  assert.equal(stopPlayFull(LIST, 2, "single", true, 150), null, "no cue at all");
  assert.equal(stopPlayFull([], 0, "single", true, 0), null);
  assert.deepEqual(stopPlayFull(LIST, 1, "single", true, NaN), { index: 1, yt: "t1", resumeAt: 0, keepEnd: true });
});

test("Play full on, then off, in single mode: the loads go IN, playhead, playhead (never back to IN)", () => {
  const on = startPlayFull(LIST, 1, "single", 15.4);
  assert.deepEqual(applyPlayFull(LIST, 1, on)[1], { ...LIST[1], start: 15, end: undefined });
  const off = stopPlayFull(LIST, 1, "single", true, 30.8) as PlayFull;
  assert.deepEqual(applyPlayFull(LIST, 1, off)[1], { ...LIST[1], start: 30, end: 50 });
  assert.equal(activeFull(off, 2, LIST), null, "it dies with the track, like Play full itself");
});

test("offersPlayFull: only for a hook that has an end to lift", () => {
  assert.equal(offersPlayFull(LIST[0], true), true);
  assert.equal(offersPlayFull(tr(0, { start: 30 }), true), false, "a start-only cue already plays to the end");
  assert.equal(offersPlayFull(LIST[0], false), false, "no hook playing (hooks off, end unknown)");
  assert.equal(offersPlayFull(undefined, true), false);
});
