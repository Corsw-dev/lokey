// No React, no window, no runtime imports: `node --test` loads this file as it
// is, and lib/autoCues.test.ts drives it with a fake `ask` and a fake playhead.
import type { Track } from "./queue";
import type { AutoCue } from "./autoCue";

/** The auto-picked hooks of the tracks in one queue, and the rules for using them.
 *
 *  - A hand-set cue (`start` or `end` on the track) always wins, and such a
 *    track is never asked about.
 *  - It asks about the current track and the two after it, once each.
 *  - An answer for an upcoming track is used at once, so the engine's preload
 *    parks the next deck at the hook.
 *  - An answer for the track that is playing is used only if the playhead is
 *    still short of 3 s, which makes it a clean restart at the hook; later than
 *    that it is kept for the next time that track comes round, and the song in
 *    your ears is left alone.
 *  - Nothing is asked unless `enabled` (the page opted in and hooks are on).
 *
 *  Answers are keyed by video id, so they stay good when the list changes.
 *
 *  The same book also keeps each song's replay heat (the strip's bars), which
 *  comes from the same request but follows different rules: it is asked for
 *  whenever the page opted in (hooks on or off), and for hand-set songs too,
 *  because a hand-set cue wins the window but the bars still draw. */

export const LATE_AFTER_S = 3;
/** The current track and the next two. */
export const LOOKAHEAD = 3;

const handSet = (t: Track) => t.start !== undefined || t.end !== undefined;

export class AutoCueBook {
  private ask: (videoId: string) => Promise<AutoCue | null>;
  private askHeat: ((videoId: string) => Promise<number[] | null>) | null;
  private autos = new Map<string, AutoCue>();
  private asked = new Set<string>();
  private heats = new Map<string, number[]>();
  private askedHeat = new Set<string>();
  /** The track whose answer came too late to use while it plays. */
  private lateFor: string | null = null;
  private current = "";
  private playhead: () => number = () => 0;
  private alive = true;
  private version = 0;
  private listeners = new Set<() => void>();

  constructor(
    ask: (videoId: string) => Promise<AutoCue | null>,
    askHeat?: (videoId: string) => Promise<number[] | null>,
  ) {
    this.ask = ask;
    this.askHeat = askHeat ?? null;
  }

  /** For useSyncExternalStore: the number changes whenever an answer lands. */
  subscribe = (onChange: () => void) => {
    this.listeners.add(onChange);
    return () => {
      this.listeners.delete(onChange);
    };
  };
  snapshot = () => this.version;

  start() {
    this.alive = true;
  }
  /** Answers that land after this are dropped. */
  stop() {
    this.alive = false;
  }

  /** Ask about the current track and the next two. Cheap and safe to call on
   *  every render of the page: each video is asked about once. `playhead` reads
   *  the live deck, for the 3 s rule. */
  prefetch(tracks: Track[], index: number, enabled: boolean, playhead: () => number) {
    const len = tracks.length;
    if (len === 0) return;
    const at = Math.min(Math.max(index, 0), len - 1);
    this.playhead = playhead;
    this.current = tracks[at].yt;
    // A track that was late has been left behind: next time it comes round, use it.
    if (this.lateFor !== null && this.lateFor !== this.current) this.lateFor = null;
    if (!enabled) return;

    for (let n = 0; n < Math.min(LOOKAHEAD, len); n++) {
      const t = tracks[(at + n) % len];
      if (handSet(t) || this.autos.has(t.yt) || this.asked.has(t.yt)) continue;
      this.asked.add(t.yt);
      this.ask(t.yt).then(
        (cue) => this.arrived(t.yt, cue),
        () => {}, // fetchAutoCue never rejects; a fake might
      );
    }
  }

  /** Ask for the replay heat of the current track and the next two, once each.
   *  Safe to call on every render. Hand-set songs are asked about too. */
  prefetchHeat(tracks: Track[], index: number, enabled: boolean) {
    const len = tracks.length;
    if (len === 0 || !enabled || !this.askHeat) return;
    const at = Math.min(Math.max(index, 0), len - 1);
    for (let n = 0; n < Math.min(LOOKAHEAD, len); n++) {
      const id = tracks[(at + n) % len].yt;
      if (this.heats.has(id) || this.askedHeat.has(id)) continue;
      this.askedHeat.add(id);
      this.askHeat(id).then(
        (heat) => this.heatArrived(id, heat),
        () => {}, // fetchHeat never rejects; a fake might
      );
    }
  }

  /** The heat of one song, or null when there is none (yet). */
  heatFor(id: string): number[] | null {
    return this.heats.get(id) ?? null;
  }

  private heatArrived(id: string, heat: number[] | null) {
    if (!heat || !this.alive) return;
    this.heats.set(id, heat);
    this.version++;
    for (const listener of this.listeners) listener();
  }

  private arrived(id: string, cue: AutoCue | null) {
    if (!cue || !this.alive) return;
    if (id === this.current && this.playhead() >= LATE_AFTER_S) this.lateFor = id;
    this.autos.set(id, cue);
    this.version++;
    for (const listener of this.listeners) listener();
  }

  /** What the player should be given. The same array when nothing applies, so a
   *  page that never auto-picks sees no change at all. */
  effective(tracks: Track[], current: string, enabled: boolean): Track[] {
    if (!enabled) return tracks;
    let changed = false;
    const out = tracks.map((t) => {
      const cue = this.autos.get(t.yt);
      if (!cue || handSet(t)) return t;
      if (this.lateFor === t.yt && t.yt === current) return t;
      changed = true;
      return { ...t, start: cue.start, end: cue.end };
    });
    return changed ? out : tracks;
  }
}
