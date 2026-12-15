// node --test
import test from "node:test";
import assert from "node:assert/strict";
import { hookMinutes, inTag, songCount } from "./setlist.ts";

test("inTag: IN with the hook's start while hooks are on, FULL otherwise", () => {
  assert.equal(inTag({ start: 72, end: 112 }, true), "IN 1:12");
  assert.equal(inTag({ start: 72 }, true), "IN 1:12");
  assert.equal(inTag({ end: 90 }, true), "IN 0:00", "an end with no start plays from 0 and is still cut");
  assert.equal(inTag({}, true), "FULL");
  assert.equal(inTag({ start: 72, end: 112 }, false), "FULL", "hooks off plays whole songs");
});

test("hookMinutes adds up the set when every song has a whole hook", () => {
  assert.equal(hookMinutes([{ start: 0, end: 60 }, { start: 100, end: 190 }]), 3); // 150 s, rounded
  assert.equal(hookMinutes([{ start: 72, end: 112 }]), 1); // 40 s still reads as 1, never 0
});

test("hookMinutes is null unless every song has one: a partial sum would pass for the whole set", () => {
  assert.equal(hookMinutes([{ start: 72, end: 112 }, {}]), null);
  assert.equal(hookMinutes([{ start: 72, end: 112 }, { start: 5 }]), null);
  assert.equal(hookMinutes([{ start: 72, end: 112 }, { end: 50 }]), null);
  assert.equal(hookMinutes([{}, { start: 5 }]), null);
  assert.equal(hookMinutes([]), null);
  assert.equal(hookMinutes([{ start: 50, end: 50 }]), null, "no length, no minutes");
  assert.equal(hookMinutes([{ start: 90, end: 20 }]), null);
});

test("songCount keeps the singular", () => {
  assert.equal(songCount(0), "0 songs");
  assert.equal(songCount(1), "1 song");
  assert.equal(songCount(32), "32 songs");
});
