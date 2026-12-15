// node --test
import test, { mock } from "node:test";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import {
  DeckEngine,
  FADE_MS,
  FADE_STEP_MS,
  LOAD_TIMEOUT_MS,
  START_TIMEOUT_MS,
  TICK_MS,
  fadeVolumes,
  isIosLike,
} from "./deckEngine.ts";
import type { DeckEvents, DeckPlayer, EngineTrack, Mode, QueueState } from "./deckEngine.ts";

// ─── Pure pieces ────────────────────────────────────────────────────────────

test("fadeVolumes is equal power: round(100 sin), round(100 cos)", () => {
  assert.deepEqual(fadeVolumes(0), { in: 0, out: 100 });
  assert.deepEqual(fadeVolumes(1), { in: 100, out: 0 });
  assert.deepEqual(fadeVolumes(0.5), { in: 71, out: 71 });
  assert.deepEqual(fadeVolumes(0.25), {
    in: Math.round(100 * Math.sin(Math.PI / 8)),
    out: Math.round(100 * Math.cos(Math.PI / 8)),
  });
});

test("fadeVolumes keeps power constant, rises one way and falls the other", () => {
  let prev = fadeVolumes(0);
  for (let i = 1; i <= 100; i++) {
    const v = fadeVolumes(i / 100);
    assert.ok(v.in >= prev.in && v.out <= prev.out, `monotonic at ${i}`);
    // gains squared sum to one (10000), give or take the rounding to integers
    assert.ok(Math.abs(v.in ** 2 + v.out ** 2 - 10000) < 150, `power at ${i}: ${v.in}/${v.out}`);
    prev = v;
  }
});

test("fadeVolumes clamps, and reads nonsense as the start", () => {
  assert.deepEqual(fadeVolumes(-3), { in: 0, out: 100 });
  assert.deepEqual(fadeVolumes(7), { in: 100, out: 0 });
  assert.deepEqual(fadeVolumes(NaN), { in: 0, out: 100 });
});

test("isIosLike: phones, iPads, and iPadOS pretending to be a Mac", () => {
  const phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15";
  assert.equal(isIosLike({ userAgent: phone, platform: "iPhone", maxTouchPoints: 5 }), true);
  assert.equal(isIosLike({ userAgent: "Mozilla/5.0 (iPad; CPU OS 12_0 like Mac OS X)" }), true);
  assert.equal(isIosLike({ userAgent: "Mozilla/5.0 (iPod touch; CPU iPhone OS 12_0 like Mac OS X)" }), true);
  // iPadOS 13+ sends a desktop Safari UA; only the touch screen gives it away
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15";
  assert.equal(isIosLike({ userAgent: mac, platform: "MacIntel", maxTouchPoints: 5 }), true);
});

test("isIosLike: everything else can fade", () => {
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15";
  assert.equal(isIosLike({ userAgent: mac, platform: "MacIntel", maxTouchPoints: 0 }), false);
  assert.equal(isIosLike({ userAgent: mac, platform: "MacIntel" }), false);
  assert.equal(isIosLike({ userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126", platform: "Linux armv8l", maxTouchPoints: 5 }), false);
  assert.equal(isIosLike({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", platform: "Win32", maxTouchPoints: 10 }), false);
  assert.equal(isIosLike({}), false);
});

// ─── A rig: fake players, mock timers, and a page that echoes `advance` ─────

type Call = [name: string, ...args: unknown[]];

class Fake implements DeckPlayer {
  calls: Call[] = [];
  volume = 100;
  muted = false;
  time = 0;
  duration = 180;
  destroyed = false;
  loadVideoById(a: unknown) {
    this.calls.push(["load", a]);
  }
  cueVideoById(a: unknown) {
    this.calls.push(["cue", a]);
  }
  playVideo() {
    this.calls.push(["play"]);
  }
  pauseVideo() {
    this.calls.push(["pause"]);
  }
  seekTo(s: number, ahead: boolean) {
    this.calls.push(["seek", s, ahead]);
  }
  setVolume(v: number) {
    this.volume = v;
    this.calls.push(["vol", v]);
  }
  mute() {
    this.muted = true;
    this.calls.push(["mute"]);
  }
  unMute() {
    this.muted = false;
    this.calls.push(["unmute"]);
  }
  isMuted() {
    return this.muted;
  }
  getVolume() {
    return this.volume;
  }
  getCurrentTime() {
    return this.time;
  }
  getDuration() {
    return this.duration;
  }
  destroy() {
    this.destroyed = true;
  }
  named(name: string) {
    return this.calls.filter((c) => c[0] === name);
  }
  /** Arguments of every load, in order. */
  loads() {
    return this.named("load").map((c) => c[1]);
  }
}

const t = (n: number, cue: { start?: number; end?: number } = {}): EngineTrack => ({ yt: `t${n}`, ...cue });
const THREE = [t(0), t(1), t(2)];

function setup(
  ctx: TestContext,
  o: { mode?: Mode; tracks?: EngineTrack[]; hook?: boolean; index?: number; hidden?: { v: boolean } } = {},
) {
  // A test may want two rigs (fade, then single): the second starts a fresh clock.
  mock.timers.reset();
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const players: Fake[] = [];
  const events: DeckEvents[] = [];
  const log = {
    advance: [] as number[],
    notices: [] as string[],
    playing: [] as boolean[],
    ticks: [] as [number, number][],
  };
  let state: QueueState = { tracks: o.tracks ?? THREE, index: o.index ?? 0, hook: o.hook ?? true };

  const engine = new DeckEngine({
    mode: o.mode ?? "fade",
    isHidden: () => o.hidden?.v ?? false,
    factory: (id, ev) => {
      const p = new Fake();
      players[id] = p;
      events[id] = ev;
      return p;
    },
    on: {
      // What the page does: take the index, and sync back.
      advance: (i) => {
        log.advance.push(i);
        state = { ...state, index: i };
        engine.sync(state, true);
      },
      notice: (m) => log.notices.push(m),
      playing: (b) => log.playing.push(b),
      tick: (e, d) => log.ticks.push([e, d]),
    },
  });
  ctx.after(() => {
    engine.destroy();
    mock.timers.reset();
  });

  engine.start();
  for (const ev of events) ev.onReady();
  engine.sync(state, true);

  return {
    engine,
    players,
    events,
    log,
    sync(patch: Partial<QueueState> = {}) {
      state = { ...state, ...patch };
      engine.sync(state, true);
    },
    /** The live deck starts playing, and one 250 ms watch sees it still short of
     *  its leave point: that is what "armed" means, and real playback always does. */
    play(id = 0) {
      events[id].onState(1);
      mock.timers.tick(TICK_MS);
    },
    /** The live deck is playing and the idle deck has parked on the next track. */
    steady() {
      events[0].onState(1);
      events[1].onState(1);
      mock.timers.tick(TICK_MS);
    },
    tick: (ms: number) => mock.timers.tick(ms),
  };
}

// ─── Preload ────────────────────────────────────────────────────────────────

test("preload: the idle deck loads the next track muted, at volume 0, at its start second", (ctx) => {
  const r = setup(ctx, { tracks: [t(0), t(1, { start: 72, end: 112 }), t(2)] });
  assert.deepEqual(r.players[0].loads(), [{ videoId: "t0" }]);
  assert.deepEqual(r.engine.statuses(), ["live", "empty"]);
  // nothing is preloaded until the live deck has really started
  assert.equal(r.players[1].calls.length, 0);

  r.play();
  assert.deepEqual(r.players[1].calls, [
    ["mute"],
    ["vol", 0],
    ["load", { videoId: "t1", startSeconds: 72 }], // and no endSeconds: the engine ends it
  ]);
  assert.deepEqual(r.engine.statuses(), ["live", "loading"]);

  // first PLAYING: park it on its start second
  r.events[1].onState(1);
  assert.deepEqual(r.players[1].calls.slice(3), [["pause"], ["seek", 72, true]]);
  assert.deepEqual(r.engine.statuses(), ["live", "ready"]);
});

test("preload with hooks off parks on 0 and passes no start", (ctx) => {
  const r = setup(ctx, { tracks: [t(0), t(1, { start: 72, end: 112 }), t(2)], hook: false });
  r.play();
  assert.deepEqual(r.players[1].loads(), [{ videoId: "t1" }]);
  r.events[1].onState(1);
  assert.deepEqual(r.players[1].named("seek"), [["seek", 0, true]]);
});

test("a deck that has not been played never triggers a preload (cued page)", (ctx) => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  ctx.after(() => mock.timers.reset());
  const players: Fake[] = [];
  const events: DeckEvents[] = [];
  const engine = new DeckEngine({
    mode: "fade",
    factory: (id, ev) => ((events[id] = ev), (players[id] = new Fake())),
    on: {},
  });
  ctx.after(() => engine.destroy());
  engine.start();
  for (const ev of events) ev.onReady();
  engine.sync({ tracks: THREE, index: 0, hook: true }, false);
  assert.deepEqual(players[0].named("cue"), [["cue", { videoId: "t0" }]]);
  assert.equal(players[0].named("load").length, 0);
  assert.equal(players[1].calls.length, 0);
});

test("fade mode never gives the live deck endSeconds; single mode does", (ctx) => {
  const cue = [t(0, { start: 10, end: 50 }), t(1), t(2)];
  const fade = setup(ctx, { tracks: cue });
  assert.deepEqual(fade.players[0].loads(), [{ videoId: "t0", startSeconds: 10 }]);

  const single = setup(ctx, { tracks: cue, mode: "single" });
  assert.deepEqual(single.players[0].loads(), [{ videoId: "t0", startSeconds: 10, endSeconds: 50 }]);
});

test("single mode never creates a second deck, and never preloads", (ctx) => {
  let made = 0;
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  ctx.after(() => mock.timers.reset());
  const events: DeckEvents[] = [];
  const engine = new DeckEngine({
    mode: "single",
    factory: (id, ev) => {
      made++;
      events[id] = ev;
      return new Fake();
    },
    on: {},
  });
  ctx.after(() => engine.destroy());
  engine.start();
  events[0].onReady();
  engine.sync({ tracks: THREE, index: 0, hook: true }, true);
  events[0].onState(1);
  engine.sync({ tracks: THREE, index: 1, hook: true }, true);
  assert.equal(made, 1);
  assert.deepEqual(engine.statuses(), ["live", "empty"]);
});

// ─── Leave point and handoff ────────────────────────────────────────────────

test("leave point is the hook's end", (ctx) => {
  const r = setup(ctx, { tracks: [t(0, { end: 100 }), t(1), t(2)] });
  r.steady();
  r.players[0].time = 99.9;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 0);
  r.players[0].time = 100;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 1);
});

test("leave point is duration - 1.5 with no cue, or with hooks off", (ctx) => {
  const r = setup(ctx);
  r.players[0].duration = 180.4; // a real, fractional length
  r.steady();
  r.players[0].time = 178.8;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 0);
  r.players[0].time = 178.9;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 1);

  const off = setup(ctx, { tracks: [t(0, { end: 20 }), t(1), t(2)], hook: false });
  off.players[0].duration = 180.4;
  off.steady();
  off.players[0].time = 19;
  off.tick(TICK_MS);
  assert.equal(off.players[1].named("play").length, 0, "the end is ignored with hooks off");
  off.players[0].time = 178.9;
  off.tick(TICK_MS);
  assert.equal(off.players[1].named("play").length, 1);
});

test("a whole-number duration is taken as rounded up: leave one second earlier", (ctx) => {
  // A real player said 214 for a video that ended at 213.06.
  const r = setup(ctx);
  r.players[0].duration = 214;
  r.steady();
  r.players[0].time = 211.4;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 0);
  r.players[0].time = 211.5; // 214 - 1 - 1.5
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 1);
});

test("leave point is min(end, duration - 1.5): an end past the video does not wait for it", (ctx) => {
  const r = setup(ctx, { tracks: [t(0, { end: 199 }), t(1), t(2)] });
  r.players[0].duration = 199.9; // 199.9 - 1.5 = 198.4, before the hook's 199
  r.steady();
  r.players[0].time = 198.3;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 0);
  r.players[0].time = 198.4;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 1);
});

test("leave point is the hook's end when that comes first", (ctx) => {
  const r = setup(ctx, { tracks: [t(0, { end: 100 }), t(1), t(2)] });
  r.players[0].duration = 200.5;
  r.steady();
  r.players[0].time = 99.9;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 0);
  r.players[0].time = 100;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 1);
});

test("a stale playhead from the previous video cannot trigger the leave point", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  r.events[1].onState(1);
  r.tick(FADE_MS + FADE_STEP_MS * 2); // deck 1 is live on t1; deck 0 is preloading t2

  r.sync({ index: 0 }); // hard cut on deck 1, back to t0
  r.players[1].time = 179; // the old video's time, still being reported
  r.play(1); // PLAYING, and the 250 ms watch reads 179: past t0's leave point
  r.events[0].onState(1); // deck 0 has parked on t1 by now
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t1" });
  const plays = r.players[0].named("play").length;
  r.tick(TICK_MS * 3);
  assert.equal(r.players[0].named("play").length, plays, "not on a reading it cannot trust");

  r.players[1].time = 5; // a real reading, short of the leave point: now it counts
  r.tick(TICK_MS);
  r.players[1].time = 178.5;
  r.tick(TICK_MS);
  assert.equal(r.players[0].named("play").length, plays + 1);
});

test("handoff: unmute at 0, play, fade on PLAYING, equal power, old deck parked, next preloaded", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.players[0].time = 178.5;
  r.tick(TICK_MS);

  // told to play, silently, and not live yet
  assert.deepEqual(r.players[1].calls.slice(-3), [["unmute"], ["vol", 0], ["play"]]);
  assert.deepEqual(r.log.advance, []);
  assert.deepEqual(r.engine.statuses(), ["live", "ready"]);

  // really playing now: the page moves to track 1 and the fade starts
  r.events[1].onState(1);
  const base = r.players[1].named("vol").length;
  assert.deepEqual(r.log.advance, [1]);
  assert.deepEqual(r.engine.statuses(), ["empty", "live"]);
  assert.equal(r.players[0].named("pause").length, 0, "old deck keeps playing through the fade");

  const inVols = () => r.players[1].named("vol").map((c) => c[1] as number);
  const outVols = () => r.players[0].named("vol").map((c) => c[1] as number);
  r.tick(FADE_STEP_MS);
  assert.equal(inVols().at(-1), fadeVolumes(FADE_STEP_MS / FADE_MS).in);
  assert.equal(outVols().at(-1), fadeVolumes(FADE_STEP_MS / FADE_MS).out);
  r.tick(FADE_STEP_MS * 18); // 760 ms in
  assert.equal(inVols().at(-1), fadeVolumes(760 / FADE_MS).in);
  assert.equal(outVols().at(-1), fadeVolumes(760 / FADE_MS).out);

  r.tick(FADE_MS); // well past the end
  // 38 steps of 40 ms, then the exact 100
  const steps = inVols().slice(base);
  assert.equal(steps.length, 38 + 1);
  for (let k = 1; k <= 38; k++) assert.equal(steps[k - 1], fadeVolumes(Math.min(1, (k * FADE_STEP_MS) / FADE_MS)).in);
  assert.equal(r.players[1].volume, 100);

  // old deck: paused, muted, silent; then it preloads the track after
  assert.equal(r.players[0].named("pause").length, 1);
  assert.equal(r.players[0].muted, true);
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t2" });
  assert.deepEqual(r.engine.statuses(), ["loading", "live"]);
  // the page's echo of the advance did not reload the live deck
  assert.equal(r.players[1].named("load").length, 1);
});

test("the page's echo of an advance does not interrupt the fade", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  r.events[1].onState(1); // advance -> the rig syncs index 1 straight back
  r.tick(FADE_STEP_MS * 5);
  assert.equal(r.players[0].named("pause").length, 0);
  assert.ok(r.players[1].volume > 0 && r.players[1].volume < 100);
});

test("hold: the next deck is still loading, so the current one keeps playing, then hands off at once", (ctx) => {
  const r = setup(ctx);
  r.play(); // idle is loading t1 and has not played yet
  r.players[0].time = 178.5;
  r.tick(TICK_MS * 4);
  assert.equal(r.players[1].named("play").length, 0);
  assert.equal(r.players[0].named("pause").length, 0);
  assert.deepEqual(r.log.advance, []);

  // it parks, and the handoff starts on that very event, not on the next tick
  r.events[1].onState(1);
  assert.deepEqual(r.players[1].calls.slice(-3), [["unmute"], ["vol", 0], ["play"]]);
  r.events[1].onState(1);
  assert.deepEqual(r.log.advance, [1]);
});

test("hold ends if the listener seeks back before the leave point", (ctx) => {
  const r = setup(ctx);
  r.play();
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  r.players[0].time = 60;
  r.tick(TICK_MS);
  r.events[1].onState(1); // parks; nobody is waiting for it any more
  assert.equal(r.players[1].named("play").length, 0);
});

test("no next track: the last one of a one-track list just plays out", (ctx) => {
  const r = setup(ctx, { tracks: [t(0)] });
  r.play();
  assert.equal(r.players[1].calls.length, 0);
  r.players[0].time = 178.5;
  r.tick(TICK_MS * 4);
  r.events[0].onState(0); // ended
  assert.deepEqual(r.log.advance, []);
  assert.equal(r.players[0].named("pause").length, 0);
});

test("the list wraps: the last track preloads the first", (ctx) => {
  const r = setup(ctx, { index: 2 });
  r.play();
  assert.deepEqual(r.players[1].loads(), [{ videoId: "t0" }]);
  r.events[1].onState(1);
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  r.events[1].onState(1);
  assert.deepEqual(r.log.advance, [0]);
});

// ─── Manual navigation ──────────────────────────────────────────────────────

test("next, with the next deck ready, is the same fade, straight away", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.sync({ index: 1 });
  assert.deepEqual(r.players[1].calls.slice(-3), [["unmute"], ["vol", 0], ["play"]]);
  assert.equal(r.players[0].named("load").length, 1, "the live deck was not reloaded");
  r.events[1].onState(1);
  assert.deepEqual(r.log.advance, [1]);
  r.tick(FADE_MS + FADE_STEP_MS * 2);
  assert.equal(r.players[0].muted, true);
  assert.equal(r.players[1].volume, 100);
});

test("next, with the next deck still loading, hands off the moment it parks", (ctx) => {
  const r = setup(ctx);
  r.play();
  r.sync({ index: 1 });
  assert.equal(r.players[0].named("load").length, 1);
  assert.equal(r.players[1].named("play").length, 0);
  r.events[1].onState(1);
  assert.equal(r.players[1].named("play").length, 1);
});

test("next then prev while the next deck is still loading ends where prev says", (ctx) => {
  // Seen in a real browser: Next, then Prev 80 ms later, and the preload parking
  // a moment after still swapped to track 1 and dragged the page back to it.
  const r = setup(ctx);
  r.play(); // deck 1 is loading t1
  r.sync({ index: 1 }); // Next: wait for it
  r.sync({ index: 0 }); // Prev: back where we were
  r.events[1].onState(1); // the preload parks now
  assert.equal(r.players[1].named("play").length, 0, "no handoff nobody asked for");
  assert.deepEqual(r.log.advance, []);
  assert.deepEqual(r.engine.statuses(), ["live", "ready"]);
  assert.equal(r.players[0].named("pause").length, 0);
});

test("next, then next again to a different track, does not swap to the first one", (ctx) => {
  const r = setup(ctx);
  r.play();
  r.sync({ index: 1 }); // wait for t1
  r.sync({ index: 2 }); // no: t2 (a jump, so a hard cut on the live deck)
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t2" });
  r.events[1].onState(1); // t1 parks, which nobody wants any more
  assert.equal(r.players[1].named("play").length, 0);
  assert.deepEqual(r.log.advance, []);
});

test("a wait the engine started itself survives an unrelated sync", (ctx) => {
  const r = setup(ctx);
  r.play(); // idle loading t1
  r.events[0].onState(0); // the live track ran out first
  r.sync(); // something else changed on the page (an auto cue, a re-render)
  r.sync({ tracks: [t(0), t(1), t(2)] });
  r.events[1].onState(1); // parks
  r.events[1].onState(1); // and plays
  assert.deepEqual(r.log.advance, [1], "still handed over");
});

test("the same for a live deck that died", (ctx) => {
  const r = setup(ctx);
  r.play();
  r.events[0].onError(150);
  r.sync();
  r.events[1].onState(1);
  r.events[1].onState(1);
  assert.deepEqual(r.log.advance, [1]);
});

test("prev is a hard cut on the live deck, then the next track is preloaded again", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  r.events[1].onState(1);
  r.tick(FADE_MS + FADE_STEP_MS * 2); // deck 1 is live on t1; deck 0 preloads t2
  r.events[0].onState(1);
  const deck1Plays = r.players[1].named("play").length;

  r.sync({ index: 0 });
  assert.deepEqual(r.players[1].loads().at(-1), { videoId: "t0" }); // loadVideoById on the live deck
  assert.equal(r.players[1].named("load").length, 2);
  assert.equal(r.players[1].named("play").length, deck1Plays, "no fade, no other deck taking over");
  assert.equal(r.players[1].volume, 100);
  assert.deepEqual(r.engine.statuses()[1], "live");

  r.play(1); // the cut starts playing: preload follows, onto the other deck, at track 1
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t1" });
});

test("pick (any jump) is a hard cut", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.sync({ index: 2 }); // idle holds t1, not t2
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t2" });
  assert.equal(r.players[1].named("play").length, 0);
  r.play();
  assert.deepEqual(r.players[1].loads().at(-1), { videoId: "t0" }); // wraps
});

test("hook toggle is a hard cut when the live track has a cue, and re-parks the next one", (ctx) => {
  const r = setup(ctx, { tracks: [t(0, { start: 10, end: 50 }), t(1, { start: 72 }), t(2)] });
  r.steady();
  assert.deepEqual(r.players[1].loads(), [{ videoId: "t1", startSeconds: 72 }]);

  r.sync({ hook: false });
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t0" }); // whole song, from the top
  assert.equal(r.players[0].named("load").length, 2);
  r.play();
  assert.deepEqual(r.players[1].loads().at(-1), { videoId: "t1" }); // next one re-loaded without its start
});

test("a cue edit on the live track restarts it; an end-only edit in fade mode does not", (ctx) => {
  const r = setup(ctx, { tracks: [t(0, { start: 10, end: 50 }), t(1), t(2)] });
  r.steady();
  r.sync({ tracks: [t(0, { start: 20, end: 50 }), t(1), t(2)] });
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t0", startSeconds: 20 });

  const n = r.players[0].named("load").length;
  r.sync({ tracks: [t(0, { start: 20, end: 90 }), t(1), t(2)] });
  assert.equal(r.players[0].named("load").length, n, "the engine watches the end itself");
  r.play();
  r.players[0].time = 89;
  r.tick(TICK_MS);
  r.players[0].time = 90;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 1, "and now leaves at the new end");
});

test("a sync that changes nothing touches nothing", (ctx) => {
  const r = setup(ctx);
  r.steady();
  const a = r.players[0].calls.length;
  const b = r.players[1].calls.length;
  r.sync();
  r.sync({ tracks: [t(0), t(1), t(2)] }); // equal list, new array
  assert.equal(r.players[0].calls.length, a);
  assert.equal(r.players[1].calls.length, b);
});

test("a manual jump mid-fade finishes the fade and cuts", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  r.events[1].onState(1);
  r.tick(FADE_STEP_MS * 10);
  r.sync({ index: 2 });
  assert.equal(r.players[0].named("pause").length >= 1, true, "the fading deck is stopped");
  assert.equal(r.players[0].muted, true);
  assert.equal(r.players[1].volume, 100);
  assert.deepEqual(r.players[1].loads().at(-1), { videoId: "t2" });
});

test("seek goes to the live deck, in the video's own seconds, and can pass the leave point", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.engine.seek(95);
  assert.deepEqual(r.players[0].named("seek"), [["seek", 95, true]]);
  assert.deepEqual(r.log.ticks.at(-1), [95, 180]);
  r.players[0].time = 179;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 1);
});

test("now() reads the live deck once it is playing, and the track's start before that", (ctx) => {
  const r = setup(ctx, { tracks: [t(0, { start: 30, end: 90 }), t(1), t(2)] });
  r.players[0].time = 170; // the last video's time, still being reported
  assert.equal(r.engine.now(), 30, "not started: at its start, not at 170");
  r.play();
  r.players[0].time = 42;
  assert.equal(r.engine.now(), 42);
});

test("a cue that arrives for the next track re-parks its deck at the new start", (ctx) => {
  const r = setup(ctx);
  r.steady(); // deck 1 parked on t1 at 0
  assert.deepEqual(r.engine.statuses(), ["live", "ready"]);

  r.sync({ tracks: [t(0), t(1, { start: 37, end: 84 }), t(2)] });
  assert.deepEqual(r.players[1].loads().at(-1), { videoId: "t1", startSeconds: 37 });
  assert.deepEqual(r.engine.statuses(), ["live", "loading"]);
  assert.equal(r.players[0].named("load").length, 1, "the live deck is not touched");

  r.events[1].onState(1);
  assert.deepEqual(r.players[1].named("seek").at(-1), ["seek", 37, true]);
  assert.deepEqual(r.engine.statuses(), ["live", "ready"]);

  // and the handoff, when it comes, goes to the new start
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  r.events[1].onState(1);
  assert.deepEqual(r.log.advance, [1]);
});

test("a cue that arrives for the next track while it is still loading re-targets the load", (ctx) => {
  const r = setup(ctx);
  r.play(); // deck 1 is loading t1
  r.sync({ tracks: [t(0), t(1, { start: 37, end: 84 }), t(2)] });
  assert.deepEqual(r.players[1].loads(), [{ videoId: "t1" }, { videoId: "t1", startSeconds: 37 }]);
  r.events[1].onState(1);
  assert.deepEqual(r.players[1].named("seek").at(-1), ["seek", 37, true]);
});

test("a cue that arrives for the live track restarts it at the hook", (ctx) => {
  const r = setup(ctx);
  r.play();
  r.sync({ tracks: [t(0, { start: 37, end: 84 }), t(1), t(2)] });
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t0", startSeconds: 37 });
  assert.equal(r.players[0].named("load").length, 2);
});

test("a change to another track's cue leaves the live deck and a matching preload alone", (ctx) => {
  const r = setup(ctx);
  r.steady();
  const a = r.players[0].calls.length;
  const b = r.players[1].calls.length;
  r.sync({ tracks: [t(0), t(1), t(2, { start: 50, end: 90 })] }); // t2 is not next
  assert.equal(r.players[0].calls.length, a);
  assert.equal(r.players[1].calls.length, b);
});

// ─── Resilience ─────────────────────────────────────────────────────────────

test("preload that never plays: retry once, then skip that track and notice it", (ctx) => {
  const r = setup(ctx);
  r.play();
  r.tick(LOAD_TIMEOUT_MS);
  assert.deepEqual(r.players[1].loads(), [{ videoId: "t1" }, { videoId: "t1" }]);
  assert.deepEqual(r.log.notices, []);

  r.tick(LOAD_TIMEOUT_MS);
  assert.deepEqual(r.log.notices, ["That one won't embed. Skipping."]);
  assert.deepEqual(r.players[1].loads().at(-1), { videoId: "t2" });
  assert.deepEqual(r.engine.statuses(), ["live", "loading"]);

  // and the handoff goes to the one after
  r.events[1].onState(1);
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  r.events[1].onState(1);
  assert.deepEqual(r.log.advance, [2]);
});

test("live deck that never loads: retry once, then notice and move on", (ctx) => {
  const r = setup(ctx);
  r.tick(LOAD_TIMEOUT_MS);
  assert.deepEqual(r.players[0].loads(), [{ videoId: "t0" }, { videoId: "t0" }]);
  r.tick(LOAD_TIMEOUT_MS);
  assert.deepEqual(r.log.notices, ["That one won't embed. Skipping."]);
  assert.deepEqual(r.log.advance, [1]);
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t1" });
});

test("a load that does start clears its timeout", (ctx) => {
  const r = setup(ctx);
  r.play();
  r.tick(LOAD_TIMEOUT_MS * 3);
  assert.equal(r.players[0].named("load").length, 1);
});

test("embed error on the idle deck skips that track", (ctx) => {
  const r = setup(ctx);
  r.play();
  r.events[1].onError(150);
  assert.deepEqual(r.log.notices, ["That one won't embed. Skipping."]);
  assert.deepEqual(r.players[1].loads().at(-1), { videoId: "t2" });
  // the dead one is not tried again
  r.tick(LOAD_TIMEOUT_MS * 2);
  assert.equal(r.players[1].loads().filter((l) => (l as { videoId: string }).videoId === "t1").length, 1);
});

test("embed error on the live deck skips to the next, using the parked deck without a fade", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.events[0].onError(101);
  assert.deepEqual(r.log.notices, ["That one won't embed. Skipping."]);
  assert.deepEqual(r.players[1].calls.slice(-3), [["unmute"], ["vol", 0], ["play"]]);
  r.events[1].onState(1);
  assert.deepEqual(r.log.advance, [1]);
  // no 1.5 s crossfade for a dead deck: it is parked on the spot
  assert.equal(r.players[1].volume, 100);
  assert.equal(r.players[0].muted, true);
  assert.ok(r.players[0].named("pause").length >= 1);
});

test("embed error on the live deck with nothing parked loads the next on it", (ctx) => {
  const r = setup(ctx);
  r.events[0].onError(100);
  assert.deepEqual(r.log.advance, [1]);
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t1" });
});

test("a track that failed is skipped on the next lap as well", (ctx) => {
  const r = setup(ctx);
  r.play();
  r.events[1].onError(150); // t1 is dead
  r.events[1].onState(1);
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  r.events[1].onState(1); // t2 live
  r.tick(FADE_MS + FADE_STEP_MS * 2);
  // deck 0 now preloads what follows t2: t0, and t1 is not on the list any more
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t0" });
});

test("the incoming deck that will not start: nudge once, then give that track up", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 1);

  r.tick(START_TIMEOUT_MS);
  assert.equal(r.players[1].named("play").length, 2, "one nudge");
  assert.deepEqual(r.log.notices, []);

  r.tick(START_TIMEOUT_MS);
  assert.deepEqual(r.log.notices, ["That one won't embed. Skipping."]);
  assert.equal(r.players[0].named("pause").length, 0, "the live deck was never stopped");
  assert.deepEqual(r.players[1].loads().at(-1), { videoId: "t2" });
});

test("hidden tab: load and start timeouts wait instead of failing", (ctx) => {
  const hidden = { v: true };
  const r = setup(ctx, { hidden });
  r.play();
  r.tick(LOAD_TIMEOUT_MS * 3);
  assert.equal(r.players[1].named("load").length, 1, "no retry while hidden");
  assert.deepEqual(r.log.notices, []);

  hidden.v = false;
  r.tick(LOAD_TIMEOUT_MS);
  assert.equal(r.players[1].named("load").length, 2, "the timer was re-armed, and fires once visible");

  // same for the start timeout
  r.events[1].onState(1);
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  hidden.v = true;
  r.tick(START_TIMEOUT_MS * 3);
  assert.equal(r.players[1].named("play").length, 1, "no nudge while hidden");
  hidden.v = false;
  r.tick(START_TIMEOUT_MS);
  assert.equal(r.players[1].named("play").length, 2);
});

test("keepLiveAudible: a live deck that got muted or turned down is put back, for a few seconds after it takes over", (ctx) => {
  const r = setup(ctx);
  r.play();
  r.players[0].muted = true;
  r.players[0].volume = 40;
  r.tick(TICK_MS);
  assert.equal(r.players[0].muted, false);
  assert.equal(r.players[0].volume, 100);

  // later, the listener's own mute (the controls are on) is theirs to keep
  r.tick(TICK_MS * 25);
  r.players[0].muted = true;
  r.tick(TICK_MS * 4);
  assert.equal(r.players[0].muted, true);
});

test("keepLiveAudible leaves the fade's volumes alone", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.players[0].time = 178.5;
  r.tick(TICK_MS);
  r.events[1].onState(1);
  r.tick(FADE_STEP_MS * 10);
  const v = r.players[1].volume;
  assert.ok(v > 0 && v < 100);
  r.tick(FADE_STEP_MS); // a tick of the 250 ms watch lands in here too
  assert.ok(r.players[1].volume >= v && r.players[1].volume < 100);
});

// ─── Single mode ────────────────────────────────────────────────────────────

test("single mode: the hook's end advances once, however many things notice it", (ctx) => {
  const r = setup(ctx, { mode: "single", tracks: [t(0, { end: 50 }), t(1), t(2)] });
  assert.equal(r.players.length, 1);
  r.play();
  r.players[0].time = 49;
  r.tick(TICK_MS);
  r.players[0].time = 50;
  r.events[0].onState(0); // YouTube's own ENDED, from endSeconds, lands first
  r.tick(TICK_MS * 4); // and the poll still reads 50 while the next load is starting
  assert.deepEqual(r.log.advance, [1]);
  assert.deepEqual(r.players[0].loads(), [{ videoId: "t0", endSeconds: 50 }, { videoId: "t1" }]);
  assert.equal(r.players.length, 1);
});

test("single mode: the poll cuts when YouTube's ENDED does not come", (ctx) => {
  const r = setup(ctx, { mode: "single", tracks: [t(0, { end: 50 }), t(1), t(2)] });
  r.play();
  r.players[0].time = 50;
  r.tick(TICK_MS * 4);
  assert.deepEqual(r.log.advance, [1]);
});

test("single mode: a seek past the end still cuts (seekTo cancels endSeconds)", (ctx) => {
  const r = setup(ctx, { mode: "single", tracks: [t(0, { end: 50 }), t(1)] });
  r.play();
  r.engine.seek(30);
  r.players[0].time = 30;
  r.tick(TICK_MS);
  r.players[0].time = 51;
  r.tick(TICK_MS);
  assert.deepEqual(r.log.advance, [1]);
});

test("single mode: a stale reading right after a load cannot skip the new track", (ctx) => {
  const r = setup(ctx, { mode: "single", tracks: [t(0), t(1, { end: 60 }), t(2)] });
  r.play();
  r.sync({ index: 1 });
  r.players[0].time = 170; // the previous video's time, still reported
  r.play(); // playing again, and the watch reads 170
  r.tick(TICK_MS * 3);
  assert.deepEqual(r.log.advance, []);
  r.players[0].time = 5;
  r.tick(TICK_MS);
  r.players[0].time = 60;
  r.tick(TICK_MS);
  assert.deepEqual(r.log.advance, [2]);
});

test("single mode: ENDED with no hook moves on, error skips with the notice", (ctx) => {
  const r = setup(ctx, { mode: "single" });
  r.play();
  r.events[0].onState(0);
  assert.deepEqual(r.log.advance, [1]);
  r.events[0].onError(150);
  assert.deepEqual(r.log.notices, ["That one won't embed. Skipping."]);
  assert.deepEqual(r.log.advance, [1, 2]);
});

// ─── Ending ─────────────────────────────────────────────────────────────────

test("a track that runs out before the next deck is ready hands over when it is", (ctx) => {
  const r = setup(ctx);
  r.play(); // idle still loading
  r.events[0].onState(0);
  assert.deepEqual(r.log.advance, []);
  r.events[1].onState(1); // parks and goes
  r.events[1].onState(1);
  assert.deepEqual(r.log.advance, [1]);
  assert.equal(r.players[1].volume, 100, "no fade out of something that has already ended");
});

test("a track that runs out with the next deck parked hands over with no fade", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.events[0].onState(0);
  r.events[1].onState(1);
  assert.deepEqual(r.log.advance, [1]);
  assert.equal(r.players[1].volume, 100);
});

test("destroy stops every timer and destroys both players", (ctx) => {
  const r = setup(ctx);
  r.steady();
  r.engine.destroy();
  const n = r.players[0].calls.length + r.players[1].calls.length;
  r.tick(LOAD_TIMEOUT_MS * 2);
  assert.equal(r.players[0].calls.length + r.players[1].calls.length, n);
  assert.ok(r.players[0].destroyed && r.players[1].destroyed);
});

// ─── Play full (the page drops the end of the live track's cue) ─────────────

test("Play full in fade mode: the live deck is not reloaded, the old end stops cutting, it leaves at the natural end", (ctx) => {
  const r = setup(ctx, { tracks: [t(0, { start: 10, end: 50 }), t(1), t(2)] });
  r.players[0].duration = 180.4;
  r.steady();
  const loads = r.players[0].named("load").length;
  r.sync({ tracks: [t(0, { start: 10, end: undefined }), t(1), t(2)] });
  assert.equal(r.players[0].named("load").length, loads, "no reload: the song in your ears plays on");
  r.players[0].time = 50;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 0, "the old end no longer cuts");
  r.players[0].time = 178.9; // duration - 1.5
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 1, "it leaves at the natural end");
});

test("Play full in single mode: reloads at the playhead with no end", (ctx) => {
  const r = setup(ctx, { mode: "single", tracks: [t(0, { start: 10, end: 50 }), t(1), t(2)] });
  r.sync({ tracks: [t(0, { start: 45, end: undefined }), t(1), t(2)] });
  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t0", startSeconds: 45 });
});

test("Play full off in single mode: reloads at the playhead with the hook's end back, never at IN", (ctx) => {
  const r = setup(ctx, { mode: "single", tracks: [t(0, { start: 10, end: 50 }), t(1), t(2)] });
  r.play();
  r.sync({ tracks: [t(0, { start: 15, end: undefined }), t(1), t(2)] }); // on at 15 s
  r.sync({ tracks: [t(0, { start: 30, end: 50 }), t(1), t(2)] }); // off at 30 s (useQueue's keepEnd request)
  assert.deepEqual(r.players[0].loads(), [
    { videoId: "t0", startSeconds: 10, endSeconds: 50 },
    { videoId: "t0", startSeconds: 15 },
    { videoId: "t0", startSeconds: 30, endSeconds: 50 },
  ]);
  assert.deepEqual(r.log.advance, []);
});

test("Play full on a paused song in single mode cues the reload, it does not play it", (ctx) => {
  const r = setup(ctx, { mode: "single", tracks: [t(0, { start: 10, end: 50 }), t(1), t(2)] });
  r.play();
  r.engine.pause();
  const loads = r.players[0].loads().length;
  // useQueue passes the playing state (false) as `autoplay` for a Play full change.
  r.engine.sync({ tracks: [t(0, { start: 20, end: undefined }), t(1), t(2)], index: 0, hook: true }, false);
  assert.equal(r.players[0].loads().length, loads, "no load, which would start playback");
  assert.deepEqual(r.players[0].named("cue").at(-1), ["cue", { videoId: "t0", startSeconds: 20 }]);
  assert.equal(r.players[0].named("play").length, 0);
});

test("a strip seek clamped one second short of the hook's end does not hand over (fade mode)", (ctx) => {
  const r = setup(ctx, { tracks: [t(0, { start: 10, end: 50 }), t(1), t(2)] });
  r.players[0].duration = 180.4;
  r.steady();
  r.engine.seek(49); // SetScreen's clampSeek(120, {10, 50})
  r.players[0].time = 49;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 0, "still on the hook");
  assert.deepEqual(r.log.advance, []);
  r.engine.seek(120); // what the strip sent before the clamp: the next song at the next tick
  r.players[0].time = 120;
  r.tick(TICK_MS);
  assert.equal(r.players[1].named("play").length, 1);
});
