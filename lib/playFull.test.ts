// node --test
import test from "node:test";
import assert from "node:assert/strict";
import { activeFull, applyPlayFull, startPlayFull } from "./playFull.ts";
import type { Track } from "./queue.ts";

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
