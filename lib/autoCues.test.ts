// node --test
import test, { mock } from "node:test";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import { AutoCueBook, LATE_AFTER_S, LOOKAHEAD } from "./autoCues.ts";
import { DeckEngine, TICK_MS } from "./deckEngine.ts";
import type { DeckEvents, DeckPlayer, EngineTrack } from "./deckEngine.ts";
import type { AutoCue } from "./autoCue.ts";
import type { Track } from "./queue.ts";

const tr = (n: number, cue: { start?: number; end?: number } = {}): Track => ({
  yt: `t${n}`,
  title: `Title ${n}`,
  artist: "A",
  ...cue,
});
const FOUR = [tr(0), tr(1), tr(2), tr(3)];
const PICK: AutoCue = { start: 37, end: 84 };

/** A fetch whose answers the test hands out one at a time. */
function fakeAsk() {
  const asked: string[] = [];
  const waiting = new Map<string, (c: AutoCue | null) => void>();
  return {
    asked,
    ask: (id: string) => {
      asked.push(id);
      return new Promise<AutoCue | null>((resolve) => waiting.set(id, resolve));
    },
    answer(id: string, cue: AutoCue | null) {
      waiting.get(id)?.(cue);
    },
  };
}

/** Let promise callbacks run. */
const settle = () => new Promise<void>((r) => setImmediate(r));

function book(playhead = { t: 0 }) {
  const f = fakeAsk();
  const b = new AutoCueBook(f.ask);
  return { b, f, playhead, run: (tracks: Track[], index: number, enabled = true) => b.prefetch(tracks, index, enabled, () => playhead.t) };
}

// ─── What is asked ──────────────────────────────────────────────────────────

test("asks about the current track and the next two, once each", () => {
  const { f, run } = book();
  run(FOUR, 0);
  assert.deepEqual(f.asked, ["t0", "t1", "t2"]);
  assert.equal(LOOKAHEAD, 3);
  run(FOUR, 0); // every render calls this
  assert.deepEqual(f.asked, ["t0", "t1", "t2"]);
  run(FOUR, 1);
  assert.deepEqual(f.asked, ["t0", "t1", "t2", "t3"], "moving on asks only about what is new");
});

test("the look-ahead wraps, like the queue does", () => {
  const { f, run } = book();
  run(FOUR, 3);
  assert.deepEqual(f.asked, ["t3", "t0", "t1"]);
});

test("a short list is asked about once per track", () => {
  const { f, run } = book();
  run([tr(0), tr(1)], 0);
  assert.deepEqual(f.asked, ["t0", "t1"]);
});

test("a hand-set cue is never asked about", () => {
  const { f, run } = book();
  run([tr(0, { start: 10, end: 50 }), tr(1, { end: 60 }), tr(2), tr(3)], 0);
  assert.deepEqual(f.asked, ["t2"], "t0 and t1 carry a cue of their own");
});

test("nothing is asked when it is not enabled: hooks off, or a page that did not opt in", () => {
  const { f, b, run } = book();
  run(FOUR, 0, false);
  assert.deepEqual(f.asked, []);
  assert.equal(b.effective(FOUR, "t0", false), FOUR);
  // switching hooks on afterwards starts the look-ahead from where the queue is
  run(FOUR, 2, true);
  assert.deepEqual(f.asked, ["t2", "t3", "t0"]);
});

test("an out-of-range index and an empty list do not throw", () => {
  const { f, run } = book();
  run(FOUR, 99);
  assert.deepEqual(f.asked, ["t3", "t0", "t1"]);
  run([], 0);
});

// ─── What is used ───────────────────────────────────────────────────────────

test("a hand-set cue wins over a known auto cue", async () => {
  const { b, f, run } = book();
  run(FOUR, 0);
  f.answer("t0", PICK);
  f.answer("t1", PICK);
  await settle();
  // the owner then sets a cue on t0 by hand
  const edited = [tr(0, { start: 5, end: 20 }), ...FOUR.slice(1)];
  const eff = b.effective(edited, "t0", true);
  assert.equal(eff[0].start, 5);
  assert.equal(eff[0].end, 20);
  assert.equal(eff[1].start, 37, "an auto cue on a track that has none");
});

test("an answer that arrives early is applied to the track that is playing", async () => {
  const { b, f, run, playhead } = book();
  run(FOUR, 0);
  playhead.t = 1.2;
  f.answer("t0", PICK);
  await settle();
  const eff = b.effective(FOUR, "t0", true);
  assert.deepEqual([eff[0].start, eff[0].end], [37, 84]);
  assert.equal(eff[0].title, "Title 0", "the rest of the track is kept");
  assert.equal(FOUR[0].start, undefined, "the caller's list is not edited");
});

test("the boundary: under 3 s is early, 3 s on is late", async () => {
  assert.equal(LATE_AFTER_S, 3);
  for (const [t, applied] of [[2.99, true], [3, false], [40, false]] as const) {
    const { b, f, run, playhead } = book();
    run(FOUR, 0);
    playhead.t = t;
    f.answer("t0", PICK);
    await settle();
    assert.equal(b.effective(FOUR, "t0", true)[0].start !== undefined, applied, `at ${t}s`);
  }
});

test("an answer that arrives late leaves the playing track alone, and is used when it comes round", async () => {
  const { b, f, run, playhead } = book();
  run(FOUR, 0);
  playhead.t = 40;
  f.answer("t0", PICK);
  f.answer("t1", PICK);
  await settle();

  // t0 is mid-song: untouched. t1 is upcoming: applied at once.
  let eff = b.effective(FOUR, "t0", true);
  assert.equal(eff[0].start, undefined);
  assert.equal(eff[1].start, 37);

  // on to t1: t0 is no longer playing, so it takes its hook
  run(FOUR, 1);
  eff = b.effective(FOUR, "t1", true);
  assert.deepEqual([eff[0].start, eff[0].end], [37, 84]);

  // and when t0 comes round again it stays applied (it is not "late" any more)
  run(FOUR, 0);
  eff = b.effective(FOUR, "t0", true);
  assert.deepEqual([eff[0].start, eff[0].end], [37, 84]);
});

test("a late answer holds for every entry of that video while it is the one playing", async () => {
  const { b, f, run, playhead } = book();
  const list = [tr(0), tr(1), tr(0)]; // the same video twice
  run(list, 0);
  playhead.t = 40;
  f.answer("t0", PICK);
  await settle();
  const eff = b.effective(list, "t0", true);
  assert.equal(eff[0].start, undefined, "the playing one is left alone");
  assert.equal(eff[2].start, undefined, "same video id, so the same hold applies until it is current");
});

test("a failed or empty answer changes nothing, and is not asked again", async () => {
  const { b, f, run } = book();
  run(FOUR, 0);
  f.answer("t0", null);
  f.answer("t1", null);
  await settle();
  assert.equal(b.effective(FOUR, "t0", true), FOUR, "same array: nothing applies");
  run(FOUR, 0);
  assert.deepEqual(f.asked, ["t0", "t1", "t2"]);
});

test("a rejecting fetch is swallowed", async () => {
  const b = new AutoCueBook(() => Promise.reject(new Error("offline")));
  b.prefetch(FOUR, 0, true, () => 0);
  await settle();
  assert.equal(b.effective(FOUR, "t0", true), FOUR);
});

test("answers that land after stop() are dropped; start() brings it back", async () => {
  const { b, f, run } = book();
  run(FOUR, 0);
  b.stop();
  f.answer("t0", PICK);
  await settle();
  assert.equal(b.effective(FOUR, "t0", true), FOUR);

  b.start();
  run(FOUR, 1); // t3 is new
  f.answer("t1", PICK);
  await settle();
  assert.equal(b.effective(FOUR, "t1", true)[1].start, 37);
});

test("answers survive a new list: they are keyed by video, not by position", async () => {
  const { b, f, run } = book();
  run(FOUR, 0);
  f.answer("t1", PICK);
  await settle();
  const reordered = [FOUR[2], FOUR[1], FOUR[0]];
  run(reordered, 0);
  assert.equal(b.effective(reordered, "t2", true)[1].start, 37);
});

test("subscribers hear about each answer, and snapshot changes with it", async () => {
  const { b, f, run } = book();
  let heard = 0;
  const off = b.subscribe(() => heard++);
  const before = b.snapshot();
  run(FOUR, 0);
  f.answer("t1", PICK);
  await settle();
  assert.equal(heard, 1);
  assert.notEqual(b.snapshot(), before);
  off();
  f.answer("t2", PICK);
  await settle();
  assert.equal(heard, 1);
});

test("effective returns the very same array when nothing applies", () => {
  const { b } = book();
  assert.equal(b.effective(FOUR, "t0", true), FOUR);
});

// ─── With the engine: what actually reaches the players ─────────────────────

class Fake implements DeckPlayer {
  calls: [string, ...unknown[]][] = [];
  volume = 100;
  muted = false;
  time = 0;
  duration = 180;
  loadVideoById(a: unknown) { this.calls.push(["load", a]); }
  cueVideoById(a: unknown) { this.calls.push(["cue", a]); }
  playVideo() { this.calls.push(["play"]); }
  pauseVideo() { this.calls.push(["pause"]); }
  seekTo(s: number, ahead: boolean) { this.calls.push(["seek", s, ahead]); }
  setVolume(v: number) { this.volume = v; }
  mute() { this.muted = true; }
  unMute() { this.muted = false; }
  isMuted() { return this.muted; }
  getVolume() { return this.volume; }
  getCurrentTime() { return this.time; }
  getDuration() { return this.duration; }
  destroy() {}
  loads() { return this.calls.filter((c) => c[0] === "load").map((c) => c[1]); }
  seeks() { return this.calls.filter((c) => c[0] === "seek"); }
}

/** useQueue's wiring, minus React: ask, then feed the engine the effective list. */
function wired(ctx: TestContext, tracks: Track[] = FOUR, o: { autoPick?: boolean; hook?: boolean } = {}) {
  mock.timers.reset();
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const autoPick = o.autoPick ?? true;
  const players: Fake[] = [];
  const events: DeckEvents[] = [];
  let index = 0;
  let hook = o.hook ?? true;
  const f = fakeAsk();
  const b = new AutoCueBook(f.ask);

  const engine = new DeckEngine({
    mode: "fade",
    factory: (id, ev) => {
      const p = new Fake();
      players[id] = p;
      events[id] = ev;
      return p;
    },
    on: {
      advance: (i) => {
        index = i;
        push();
      },
    },
  });
  ctx.after(() => {
    engine.destroy();
    mock.timers.reset();
  });

  function push() {
    const enabled = autoPick && hook;
    b.prefetch(tracks, index, enabled, () => engine.now());
    engine.sync({ tracks: b.effective(tracks, tracks[index].yt, enabled) as EngineTrack[], index, hook }, true);
  }
  b.subscribe(push);

  engine.start();
  for (const ev of events) ev.onReady();
  push();
  return {
    engine, players, events, f, b, push,
    setHook(on: boolean) { hook = on; push(); },
    play() { events[0].onState(1); mock.timers.tick(TICK_MS); },
    steady() { events[0].onState(1); events[1].onState(1); mock.timers.tick(TICK_MS); },
    tick: (ms: number) => mock.timers.tick(ms),
  };
}

test("engine: asks nothing and loads whole songs when the page did not opt in (Stage)", async (ctx) => {
  const w = wired(ctx, FOUR, { autoPick: false });
  w.play();
  await settle();
  assert.deepEqual(w.f.asked, []);
  assert.deepEqual(w.players[0].loads(), [{ videoId: "t0" }]);
  assert.deepEqual(w.players[1].loads(), [{ videoId: "t1" }]);
});

test("engine: asks nothing with hooks off, and picks up when they come on", async (ctx) => {
  const w = wired(ctx, FOUR, { hook: false });
  w.play();
  assert.deepEqual(w.f.asked, []);
  w.setHook(true);
  assert.deepEqual(w.f.asked, ["t0", "t1", "t2"]);
});

test("engine: an early answer restarts the track at its hook; a hand cue is never replaced", async (ctx) => {
  const list = [tr(0), tr(1, { start: 10, end: 50 }), tr(2), tr(3)];
  const w = wired(ctx, list);
  assert.deepEqual(w.f.asked, ["t0", "t2"], "t1 is hand-set; the window is still the next two positions");
  w.f.answer("t0", PICK); // nothing is playing yet: playhead reads the track's start
  await settle();
  assert.deepEqual(w.players[0].loads().at(-1), { videoId: "t0", startSeconds: 37 });
  assert.equal(w.players[0].loads().length, 2, "loaded whole, then once more at the hook");
});

test("engine: a second after play, an answer still restarts the track at its hook", async (ctx) => {
  const w = wired(ctx);
  w.play();
  w.players[0].time = 1.4;
  w.f.answer("t0", PICK);
  await settle();
  assert.deepEqual(w.players[0].loads().at(-1), { videoId: "t0", startSeconds: 37 });
  assert.equal(w.players[0].loads().length, 2);
});

test("engine: a late answer does not touch the song that is playing, and the next deck is parked at the hook", async (ctx) => {
  const w = wired(ctx);
  w.steady(); // deck 1 parked on t1 at 0
  w.players[0].time = 41;
  w.f.answer("t0", PICK); // late for t0
  w.f.answer("t1", PICK); // upcoming
  await settle();

  assert.equal(w.players[0].loads().length, 1, "the live deck was not reloaded");
  assert.deepEqual(w.players[1].loads().at(-1), { videoId: "t1", startSeconds: 37 }, "next deck re-parked");
  w.events[1].onState(1);
  assert.deepEqual(w.players[1].seeks().at(-1), ["seek", 37, true]);
});

test("engine: a late answer for a track is used when that track comes round", async (ctx) => {
  const w = wired(ctx, [tr(0), tr(1)]);
  w.steady();
  w.players[0].time = 41;
  w.f.answer("t0", PICK);
  await settle();
  assert.equal(w.players[0].loads().length, 1);

  // t0 ends; deck 1 (t1) takes over, then deck 0 preloads t0 again, now at its hook
  w.players[0].time = 178.5;
  w.tick(TICK_MS);
  w.events[1].onState(1);
  w.tick(1600);
  assert.deepEqual(w.players[0].loads().at(-1), { videoId: "t0", startSeconds: 37 });
});

test("engine: a null answer leaves everything exactly as it was", async (ctx) => {
  const w = wired(ctx);
  w.steady();
  const a = w.players[0].calls.length;
  const b2 = w.players[1].calls.length;
  for (const id of ["t0", "t1", "t2"]) w.f.answer(id, null);
  await settle();
  assert.equal(w.players[0].calls.length, a);
  assert.equal(w.players[1].calls.length, b2);
});

// ─── The heat (the strip's bars) ────────────────────────────────────────────

const HEAT = [1, 0.4, 0.9, 0.2];

/** A heat source whose answers the test hands out one at a time. */
function fakeHeat() {
  const asked: string[] = [];
  const waiting = new Map<string, (h: number[] | null) => void>();
  return {
    asked,
    askHeat: (id: string) => {
      asked.push(id);
      return new Promise<number[] | null>((resolve) => waiting.set(id, resolve));
    },
    answer(id: string, heat: number[] | null) {
      waiting.get(id)?.(heat);
    },
  };
}

function heatBook() {
  const f = fakeAsk();
  const h = fakeHeat();
  const b = new AutoCueBook(f.ask, h.askHeat);
  return { b, f, h };
}

test("heat: the current track and the next two are asked about, once each", () => {
  const { b, h } = heatBook();
  b.prefetchHeat(FOUR, 0, true);
  assert.deepEqual(h.asked, ["t0", "t1", "t2"]);
  b.prefetchHeat(FOUR, 0, true);
  assert.deepEqual(h.asked, ["t0", "t1", "t2"], "every render calls this");
  b.prefetchHeat(FOUR, 1, true);
  assert.deepEqual(h.asked, ["t0", "t1", "t2", "t3"]);
});

test("heat: a hand-set cue wins the window but its song is still asked about, for the bars", () => {
  const { b, h } = heatBook();
  b.prefetchHeat([tr(0, { start: 10, end: 50 }), tr(1), tr(2), tr(3)], 0, true);
  assert.deepEqual(h.asked, ["t0", "t1", "t2"]);
});

test("heat: nothing is asked when it is off, or when there is no heat source, or no tracks", () => {
  const { b, h } = heatBook();
  b.prefetchHeat(FOUR, 0, false);
  b.prefetchHeat([], 0, true);
  assert.deepEqual(h.asked, []);
  const plain = new AutoCueBook(fakeAsk().ask);
  plain.prefetchHeat(FOUR, 0, true); // the old constructor: no heat, no throw
  assert.equal(plain.heatFor("t0"), null);
});

test("heat: an answer is kept by video id, and tells the page it landed", async () => {
  const { b, h } = heatBook();
  let told = 0;
  b.subscribe(() => told++);
  const before = b.snapshot();
  b.prefetchHeat(FOUR, 0, true);
  assert.equal(b.heatFor("t0"), null);
  h.answer("t0", HEAT);
  await settle();
  assert.deepEqual(b.heatFor("t0"), HEAT);
  assert.equal(b.heatFor("t1"), null);
  assert.equal(told, 1);
  assert.equal(b.snapshot(), before + 1);
});

test("heat: a null answer, a failed ask and an answer after stop() leave nothing behind", async () => {
  const { b, h } = heatBook();
  b.prefetchHeat(FOUR, 0, true);
  h.answer("t0", null);
  await settle();
  assert.equal(b.heatFor("t0"), null);
  b.stop();
  h.answer("t1", HEAT);
  await settle();
  assert.equal(b.heatFor("t1"), null, "dropped: the page is gone");

  const bad = new AutoCueBook(fakeAsk().ask, () => Promise.reject(new Error("offline")));
  bad.prefetchHeat(FOUR, 0, true);
  await settle(); // must not throw an unhandled rejection
  assert.equal(bad.heatFor("t0"), null);
});

test("heat does not disturb the hooks: asks and answers are separate", async () => {
  const { b, f, h } = heatBook();
  b.prefetch(FOUR, 0, true, () => 0);
  b.prefetchHeat(FOUR, 0, true);
  assert.deepEqual(f.asked, ["t0", "t1", "t2"]);
  assert.deepEqual(h.asked, ["t0", "t1", "t2"]);
  f.answer("t0", PICK);
  h.answer("t0", HEAT);
  await settle();
  assert.deepEqual([b.effective(FOUR, "t0", true)[0].start, b.heatFor("t0")], [37, HEAT]);
});
