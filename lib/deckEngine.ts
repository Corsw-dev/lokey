// No React in here, no `window`, no import that needs a bundler: the player
// factory, the clock (global timers, which node:test can mock) and the "is the
// tab hidden" check are all injected, so lib/deckEngine.test.ts drives the whole
// thing with fake players. `node --test` runs this file as it is, so type-only
// imports and nothing else.
import type { Cue } from "./player";

/** Two YouTube players, one audible, one warming up behind it.
 *
 *  Modelled on how naux.party does it (research/reports/naux-reverse-engineering.md):
 *  while A plays, B loads the next track muted at its start second and parks
 *  there. When A reaches its leave point B is unmuted at volume 0, played, and
 *  once it is really PLAYING the two cross over for 1.5 s with an equal-power
 *  curve; then A is paused and muted and becomes the next preload.
 *
 *  The one rule NAUX breaks and this does not: both players are on screen the
 *  whole time. That is the component's job, not the engine's; the engine only
 *  ever asks a player to do something, it never hides one.
 *
 *  `single` mode is for iPhone and iPad, where the IFrame API ignores
 *  setVolume, so a crossfade cannot happen. One player, hard cuts, and the
 *  hook's end is handed to YouTube as `endSeconds` (with a poll as a backstop,
 *  because seekTo() cancels it). */

export type DeckId = 0 | 1;
export type Mode = "fade" | "single";
/** empty: nothing on it. loading: preload under way. ready: parked at its start
 *  second, waiting. live: the one the listener is hearing. */
export type Status = "empty" | "loading" | "ready" | "live";

export type LoadArgs = { videoId: string; startSeconds?: number; endSeconds?: number };

/** The members of a YT.Player the engine touches. A real `YT.Player` already
 *  satisfies this, and so does a fake. */
export type DeckPlayer = {
  loadVideoById(args: LoadArgs): void;
  cueVideoById(args: LoadArgs): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  getVolume(): number;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
};

export type DeckEvents = {
  onReady(): void;
  onState(state: number): void;
  onError(code: number): void;
};

export type PlayerFactory = (id: DeckId, events: DeckEvents) => DeckPlayer;

/** What the engine needs of a track. `Track` passes as one. */
export type EngineTrack = { yt: string } & Cue;
export type QueueState = { tracks: EngineTrack[]; index: number; hook: boolean };

export type EngineView = { live: DeckId; next: number | null; status: [Status, Status] };

export type EngineEvents = {
  /** The engine moved to this track on its own (a handoff, or the end of one). */
  advance(index: number): void;
  playing(playing: boolean): void;
  /** Live deck's playhead, absolute video seconds. */
  tick(elapsed: number, duration: number): void;
  notice(message: string): void;
  ready(): void;
  view(view: EngineView): void;
};

export type EngineOptions = {
  mode: Mode;
  factory: PlayerFactory;
  on: Partial<EngineEvents>;
  isHidden?: () => boolean;
};

export const FADE_MS = 1500;
export const FADE_STEP_MS = 40;
export const TICK_MS = 250;
export const LOAD_TIMEOUT_MS = 20_000;
export const START_TIMEOUT_MS = 6_000;
/** Leave this long before the end of a video, so the crossfade finishes as it does. */
export const LEAVE_EARLY_S = 1.5;
/** How long after a deck goes live the engine keeps un-muting it. */
const AUDIBLE_TICKS = 20;
const NOTICE = "That one won't embed. Skipping.";

const ENDED = 0;
const PLAYING = 1;
const CUED = 5;

/** Equal power: the two gains' squares sum to one, so the mix does not dip in
 *  the middle the way a straight linear fade does. */
export function fadeVolumes(progress: number): { in: number; out: number } {
  const p = progress >= 0 ? Math.min(progress, 1) : 0; // NaN and negatives read as the start
  return {
    in: Math.round(100 * Math.sin((p * Math.PI) / 2)),
    out: Math.round(100 * Math.cos((p * Math.PI) / 2)),
  };
}

type NavLike = { userAgent?: string; platform?: string; maxTouchPoints?: number };

/** iPhone, iPad, iPod, and iPadOS, which calls itself a Mac: the platform says
 *  MacIntel and only the touch screen gives it away. These are the browsers
 *  where the IFrame API ignores setVolume. */
export function isIosLike(nav: NavLike = globalThis.navigator ?? {}): boolean {
  if (/iPhone|iPad|iPod/.test(nav.userAgent ?? "")) return true;
  return nav.platform === "MacIntel" && (nav.maxTouchPoints ?? 0) > 1;
}

type Timer = ReturnType<typeof setTimeout>;
type Target = { index: number; videoId: string; start: number; end?: number };
type Deck = {
  id: DeckId;
  player: DeckPlayer | null;
  apiReady: boolean;
  status: Status;
  target: Target | null;
  /** The last thing asked of this deck, kept so a retry can ask again. */
  want: { autoplay: boolean; muted: boolean } | null;
  playing: boolean;
  retries: number;
  nudged: boolean;
  loadTimer: Timer | null;
  startTimer: Timer | null;
};

const newDeck = (id: DeckId): Deck => ({
  id,
  player: null,
  apiReady: false,
  status: "empty",
  target: null,
  want: null,
  playing: false,
  retries: 0,
  nudged: false,
  loadTimer: null,
  startTimer: null,
});

const sameVideo = (a: Target, b: Target) => a.videoId === b.videoId && a.start === b.start;

const defaultHidden = () => typeof document !== "undefined" && document.hidden;

export class DeckEngine {
  private mode: Mode;
  private factory: PlayerFactory;
  private on: Partial<EngineEvents>;
  private isHidden: () => boolean;

  private decks: Deck[];
  private live: Deck;
  /** Null in single mode: there is no second deck. */
  private idle: Deck | null;

  private state: QueueState = { tracks: [], index: 0, hook: true };
  private key = "";
  /** Indices that would not load. Skipped over until the list changes. */
  private bad = new Set<number>();

  private tickTimer: Timer | null = null;
  private handing: { inn: Deck; fade: boolean } | null = null;
  private fade: { out: Deck; inn: Deck; step: number; timer: Timer | null } | null = null;

  // Per live track.
  private armed = false;
  private ended = false;
  private liveStarted = false;
  private audibleTicks = 0;
  /** The engine is waiting for the next deck (past the leave point, or the live
   *  one ended or died) and will go the moment it is ready. */
  private holding = false;
  /** The listener asked for the next track and it is not ready yet. Theirs to
   *  take back: see `sync`. */
  private swapNow = false;
  /** An advance has gone to the page and its sync has not come back yet. */
  private pendingAdvance = false;
  private lastView = "";

  constructor(opts: EngineOptions) {
    this.mode = opts.mode;
    this.factory = opts.factory;
    this.on = opts.on;
    this.isHidden = opts.isHidden ?? defaultHidden;
    this.decks = opts.mode === "single" ? [newDeck(0)] : [newDeck(0), newDeck(1)];
    this.live = this.decks[0];
    this.idle = this.decks[1] ?? null;
  }

  // ─── Public ───────────────────────────────────────────────────────────────

  start() {
    for (const deck of this.decks) {
      deck.player = this.factory(deck.id, {
        onReady: () => this.ready(deck),
        onState: (s) => this.onState(deck, s),
        onError: () => this.onError(deck),
      });
      if (deck.apiReady) this.ready(deck); // a factory that is ready before it returns
    }
    this.tickTimer = setInterval(() => this.tick(), TICK_MS);
  }

  /** Tell the engine what the page wants playing. Safe to call as often as you
   *  like: if nothing it cares about changed, nothing happens. `autoplay` is
   *  whether a hard cut should start playing or just cue. */
  sync(state: QueueState, autoplay: boolean) {
    this.pendingAdvance = false;
    const key = state.tracks.map((t) => t.yt).join();
    if (key !== this.key) {
      this.key = key;
      this.bad.clear();
    }
    this.state = state;
    const len = state.tracks.length;
    if (len === 0) return;

    const want = this.targetFor(Math.min(Math.max(state.index, 0), len - 1));
    const cur = this.live.target;
    if (!cur) return this.cut(want, autoplay);

    // "Next, as soon as it is ready" is only still wanted while the page is still
    // headed for that track. Next then Prev inside a second must end where Prev
    // says, not swap when the preload parks.
    const waiting = this.idle?.target;
    if (this.swapNow && !(waiting && waiting.index === want.index && sameVideo(waiting, want))) {
      this.swapNow = false;
    }

    // Nothing the listener would notice. This is also how the page's echo of an
    // advance the engine made itself lands: it finds the engine already there.
    // In fade mode the end is the engine's to watch, so moving it needs no reload.
    if (cur.index === want.index && sameVideo(cur, want) && (this.mode === "fade" || cur.end === want.end)) {
      this.live.target = want;
      this.ensurePreload();
      this.emitView();
      return;
    }

    if (this.handing && this.handing.inn.target?.index === want.index) return; // already on its way

    // The next track, wanted now: that is the fade, early.
    const idle = this.idle;
    if (idle?.target && idle.target.index === want.index && sameVideo(idle.target, want)) {
      if (idle.status === "ready") {
        this.interrupt(false);
        this.handoff(true);
        return;
      }
      if (idle.status === "loading") {
        this.swapNow = true;
        return;
      }
    }

    this.cut(want, autoplay);
  }

  play() {
    this.live.player?.playVideo();
  }

  pause() {
    this.interrupt(true);
    this.live.player?.pauseVideo();
  }

  /** `seconds` is absolute, in the video's own time. */
  seek(seconds: number) {
    this.interrupt(true);
    this.live.player?.seekTo(seconds, true);
    // A seek is fresh data, not the last video's leftovers: let the leave point apply.
    this.armed = true;
    this.on.tick?.(seconds, this.live.player?.getDuration() ?? 0);
  }

  /** The live deck's playhead, absolute. Until the deck has really started on
   *  this track, `getCurrentTime()` can still be the previous video's, so the
   *  track is reported at its start, which is where it is. */
  now(): number {
    const live = this.live;
    if (!live.apiReady || !live.player || !live.target) return 0;
    return this.liveStarted ? live.player.getCurrentTime() : live.target.start;
  }

  /** Test and debug aid. */
  statuses(): [Status, Status] {
    return [this.decks[0].status, this.decks[1]?.status ?? "empty"];
  }

  destroy() {
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.fade?.timer) clearInterval(this.fade.timer);
    this.fade = null;
    this.handing = null;
    for (const deck of this.decks) {
      this.clearTimer(deck, "loadTimer");
      this.clearTimer(deck, "startTimer");
      deck.player?.destroy();
      deck.player = null;
    }
  }

  // ─── Targets ──────────────────────────────────────────────────────────────

  private targetFor(index: number): Target {
    const t = this.state.tracks[index];
    const { hook } = this.state;
    return { index, videoId: t.yt, start: hook ? (t.start ?? 0) : 0, end: hook ? t.end : undefined };
  }

  /** The track after the live one, skipping any that would not load. Null when
   *  there is none: a one-track list, or every other track dead. */
  private nextIndex(): number | null {
    const len = this.state.tracks.length;
    const cur = this.live.target?.index;
    if (cur === undefined || len < 2) return null;
    for (let n = 1; n < len; n++) {
      const i = (cur + n) % len;
      if (!this.bad.has(i)) return i;
    }
    return null;
  }

  /** Where the live track should be left, in video seconds.
   *
   *  `getDuration()` is not always the true length. Seen in a real player: a
   *  video that ends at 213.06 reported 213.061 and then, once the media was
   *  loaded, a whole 214, and ENDED fired at 213.1. Leaving at `duration - 1.5`
   *  on that is 0.6 s before the end, so most of the fade would have been spent
   *  on a deck that had already stopped. A whole number of seconds is nearly
   *  always a rounded one (real media is almost never exact), so it is trusted
   *  one second less. */
  private leavePoint(target: Target, duration: number): number {
    const end = target.end ?? Infinity;
    if (this.mode === "single") return end;
    if (!(duration > 0)) return end;
    const length = Number.isInteger(duration) ? duration - 1 : duration;
    return Math.min(end, length - LEAVE_EARLY_S);
  }

  // ─── Loading ──────────────────────────────────────────────────────────────

  private ready(deck: Deck) {
    deck.apiReady = true;
    if (deck.id === 0) this.on.ready?.();
    this.issue(deck);
  }

  /** Do what `deck.want` says to `deck.target`, if the player can hear it yet. */
  private issue(deck: Deck) {
    const { player: p, target: t, want } = deck;
    if (!p || !deck.apiReady || !t || !want) return;
    if (want.muted) {
      p.mute();
      p.setVolume(0);
    }
    const args: LoadArgs = {
      videoId: t.videoId,
      ...(t.start > 0 && { startSeconds: t.start }),
      // Fade mode ends the track itself; only the single deck leans on YouTube.
      ...(this.mode === "single" && t.end !== undefined && { endSeconds: t.end }),
    };
    if (want.autoplay) p.loadVideoById(args);
    else p.cueVideoById(args);
    this.armLoad(deck);
  }

  /** Hard cut on the live deck. */
  private cut(target: Target, autoplay: boolean) {
    this.interrupt(false);
    this.holding = false;
    this.swapNow = false;
    this.ended = false;
    this.armed = false;
    this.liveStarted = false;
    this.audibleTicks = AUDIBLE_TICKS;
    const live = this.live;
    live.target = target;
    live.status = "live";
    live.want = { autoplay, muted: false };
    live.retries = 0;
    live.playing = false;
    this.issue(live);
    this.emitView();
  }

  /** Keep the idle deck holding the next track, muted, parked at its start.
   *  Waits until the live deck has really started, so a page that has not been
   *  played yet loads one video, not two. */
  private ensurePreload() {
    const idle = this.idle;
    if (!idle || this.fade || this.handing || !this.liveStarted) return;
    const next = this.nextIndex();
    if (next === null) {
      if (idle.target) this.clearIdle(idle);
      return;
    }
    const want = this.targetFor(next);
    if (idle.target && sameVideo(idle.target, want)) {
      idle.target = want; // same video, maybe a new end or index: no reload
      return;
    }
    idle.target = want;
    idle.status = "loading";
    idle.want = { autoplay: true, muted: true };
    idle.retries = 0;
    idle.playing = false;
    this.issue(idle);
    this.emitView();
  }

  private clearIdle(deck: Deck) {
    this.clearTimer(deck, "loadTimer");
    this.clearTimer(deck, "startTimer");
    if (deck.player && deck.apiReady) {
      deck.player.pauseVideo();
      deck.player.mute();
      deck.player.setVolume(0);
    }
    deck.status = "empty";
    deck.target = null;
    deck.want = null;
    deck.playing = false;
    this.emitView();
  }

  // ─── Player events ────────────────────────────────────────────────────────

  private onState(deck: Deck, s: number) {
    if (deck === this.live) {
      deck.playing = s === PLAYING;
      this.on.playing?.(deck.playing);
      if (s === PLAYING) {
        this.clearTimer(deck, "loadTimer");
        deck.retries = 0;
        if (!this.liveStarted) {
          this.liveStarted = true;
          this.ensurePreload();
        }
      } else if (s === CUED) {
        this.clearTimer(deck, "loadTimer");
      } else if (s === ENDED) {
        this.fireEnd();
      }
      return;
    }

    if (deck === this.idle) {
      if (this.handing?.inn === deck) {
        if (s === PLAYING) this.beginFade();
        return;
      }
      if (deck.status === "loading" && s === PLAYING && deck.target) {
        // First frame of the preload: park it on its start second.
        this.clearTimer(deck, "loadTimer");
        deck.retries = 0;
        deck.player?.pauseVideo();
        deck.player?.seekTo(deck.target.start, true);
        deck.status = "ready";
        this.emitView();
        if (this.holding || this.swapNow) this.handoff(!this.ended);
      }
    }
  }

  private onError(deck: Deck) {
    if (!deck.target) return;
    if (deck === this.live) this.failLive(deck);
    else if (deck === this.idle) this.dropIdle(deck);
  }

  // ─── The 250 ms watch ─────────────────────────────────────────────────────

  private tick() {
    const live = this.live;
    const p = live.player;
    if (!p || !live.apiReady || !live.target) return;

    const t = p.getCurrentTime();
    const d = p.getDuration();
    this.on.tick?.(t, d);

    // YouTube or the browser can leave a promoted deck muted. Un-mute it for a
    // few seconds after it takes over, and then leave it alone: the controls are
    // on, and a listener who mutes it themselves means it.
    if (this.audibleTicks > 0 && !this.fade) {
      this.audibleTicks--;
      this.keepLiveAudible(p);
    }

    if (!live.playing) return;
    const leave = this.leavePoint(live.target, d);
    if (t < leave) {
      this.armed = true;
      if (this.holding) this.holding = false; // sought back: no longer waiting
      return;
    }
    // Not armed yet: this reading may be the previous video's, not this one's.
    if (!this.armed) return;
    this.reachedLeave();
  }

  private keepLiveAudible(p: DeckPlayer) {
    if (p.isMuted()) p.unMute();
    if (p.getVolume() < 100) p.setVolume(100);
  }

  private reachedLeave() {
    if (this.mode === "single") {
      this.fireEnd();
      return;
    }
    if (this.handing || this.fade) return;
    if (this.nextIndex() === null) return; // nothing to go to: play out and stop
    this.holding = true;
    const idle = this.idle;
    if (idle?.status === "ready") this.handoff(true);
    else this.ensurePreload(); // not started at all, e.g. after an error: start it
  }

  /** The live track is over: it ran out, or single mode reached its end. */
  private fireEnd() {
    if (this.ended) return;
    this.ended = true;
    const next = this.nextIndex();
    if (next === null) return;
    const idle = this.idle;
    if (idle?.target?.index === next) {
      if (idle.status === "ready") return this.handoff(false);
      if (idle.status === "loading") {
        this.holding = true; // the engine's own wait, not the listener's: a later sync must not cancel it
        return;
      }
    }
    this.advance(next);
  }

  private advance(index: number) {
    if (this.pendingAdvance) return;
    this.pendingAdvance = true;
    this.on.advance?.(index);
  }

  // ─── The handoff ──────────────────────────────────────────────────────────

  private handoff(fade: boolean) {
    const inn = this.idle;
    if (!inn || !inn.player || !inn.target || inn.status !== "ready" || this.handing || this.fade) return;
    this.holding = false;
    this.swapNow = false;
    this.handing = { inn, fade };
    inn.nudged = false;
    inn.player.unMute();
    inn.player.setVolume(0);
    inn.player.playVideo();
    this.armStart(inn);
  }

  /** The incoming deck is really playing: it is the live one from here. */
  private beginFade() {
    const h = this.handing;
    if (!h) return;
    this.handing = null;
    const { inn } = h;
    const out = this.live;
    this.clearTimer(inn, "startTimer");
    inn.status = "live";
    inn.playing = true;
    inn.retries = 0;
    out.status = "empty";
    out.playing = false;
    this.live = inn;
    this.idle = out;
    this.ended = false;
    this.armed = false;
    this.liveStarted = true;
    this.audibleTicks = AUDIBLE_TICKS;
    this.fade = { out, inn, step: 0, timer: null };
    if (h.fade) this.fade.timer = setInterval(() => this.fadeStep(), FADE_STEP_MS);
    this.on.playing?.(true);
    this.emitView();
    // Not through advance(): an earlier one still waiting on its echo must not
    // swallow the one that says the page is now on a different track.
    this.pendingAdvance = true;
    this.on.advance?.(inn.target!.index);
    if (!h.fade) this.finishFade(true);
  }

  private fadeStep() {
    const f = this.fade;
    if (!f || !f.inn.player || !f.out.player) return;
    f.step++;
    const progress = Math.min(1, (f.step * FADE_STEP_MS) / FADE_MS);
    const v = fadeVolumes(progress);
    f.inn.player.setVolume(v.in);
    f.out.player.setVolume(v.out);
    if (progress >= 1) this.finishFade(true);
  }

  /** The old deck goes quiet and parks; the new one is at full volume; the old
   *  one starts loading whatever comes next. Also what an interrupted fade does. */
  private finishFade(preload: boolean) {
    const f = this.fade;
    if (!f) return;
    this.fade = null;
    if (f.timer) clearInterval(f.timer);
    f.inn.player?.setVolume(100);
    const o = f.out.player;
    if (o) {
      o.pauseVideo();
      o.mute();
      o.setVolume(0);
    }
    f.out.status = "empty";
    f.out.target = null;
    f.out.want = null;
    this.clearTimer(f.out, "loadTimer");
    if (preload) this.ensurePreload();
    this.emitView();
  }

  /** Whatever is half-done stops being: a fade jumps to its end, a deck that was
   *  told to start but has not is told to go back to sleep. */
  private interrupt(preload: boolean) {
    const h = this.handing;
    if (h) {
      this.handing = null;
      this.clearTimer(h.inn, "startTimer");
      const p = h.inn.player;
      if (p && h.inn.target) {
        p.mute();
        p.setVolume(0);
        p.pauseVideo();
        p.seekTo(h.inn.target.start, true);
      }
    }
    this.finishFade(preload);
  }

  // ─── Failure ──────────────────────────────────────────────────────────────

  private armLoad(deck: Deck) {
    this.clearTimer(deck, "loadTimer");
    deck.loadTimer = setTimeout(() => this.loadTimeout(deck), LOAD_TIMEOUT_MS);
  }

  /** A load that has not produced a picture in 20 s: ask once more, then give
   *  the track up. A hidden tab throttles YouTube as well as timers, so there it
   *  is not a verdict: wait. */
  private loadTimeout(deck: Deck) {
    deck.loadTimer = null;
    if (!deck.target) return;
    if (this.isHidden()) return this.armLoad(deck);
    if (deck.retries < 1) {
      deck.retries++;
      this.issue(deck);
      return;
    }
    if (deck === this.live) this.failLive(deck);
    else this.dropIdle(deck);
  }

  private armStart(deck: Deck) {
    this.clearTimer(deck, "startTimer");
    deck.startTimer = setTimeout(() => this.startTimeout(deck), START_TIMEOUT_MS);
  }

  /** Told to play 6 s ago and not playing: nudge once, then give up on it. */
  private startTimeout(deck: Deck) {
    deck.startTimer = null;
    if (this.handing?.inn !== deck) return;
    if (this.isHidden()) return this.armStart(deck);
    if (!deck.nudged) {
      deck.nudged = true;
      deck.player?.playVideo();
      this.armStart(deck);
      return;
    }
    this.handing = null;
    this.dropIdle(deck);
  }

  /** The live deck cannot play this. Say so, and go on to the next. */
  private failLive(deck: Deck) {
    this.clearTimer(deck, "loadTimer");
    deck.playing = false;
    this.on.playing?.(false);
    if (deck.target) this.bad.add(deck.target.index);
    this.on.notice?.(NOTICE);
    if (this.fade) this.finishFade(false);
    if (this.handing) return; // the next one is already starting
    const next = this.nextIndex();
    if (next === null) return;
    const idle = this.idle;
    if (idle?.target?.index === next) {
      this.ended = true; // the old one is silent: no fade
      if (idle.status === "ready") return this.handoff(false);
      if (idle.status === "loading") {
        this.holding = true;
        return;
      }
    }
    this.advance(next);
  }

  /** The idle deck's track will not load. Mark it, and load the one after. */
  private dropIdle(deck: Deck) {
    if (deck.target) this.bad.add(deck.target.index);
    if (this.handing?.inn === deck) this.handing = null;
    this.clearIdle(deck);
    this.on.notice?.(NOTICE);
    this.ensurePreload();
  }

  // ─── Small things ─────────────────────────────────────────────────────────

  private clearTimer(deck: Deck, which: "loadTimer" | "startTimer") {
    const t = deck[which];
    if (t) clearTimeout(t);
    deck[which] = null;
  }

  private emitView() {
    const view: EngineView = {
      live: this.live.id,
      next: this.nextIndex(),
      status: [this.decks[0].status, this.decks[1]?.status ?? "empty"],
    };
    const s = JSON.stringify(view);
    if (s === this.lastView) return;
    this.lastView = s;
    this.on.view?.(view);
  }
}
