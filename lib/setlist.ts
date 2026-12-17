// No React, no window: `node --test` loads this file as it is.
import { fmt, hasCue } from "./player.ts";
import type { Cue } from "./player.ts";

/** The tag at the right of a setlist row: "IN 1:12" when hooks are on and the
 *  song has a hook (where it starts), else "FULL" (the whole song plays). */
export function inTag(cue: Cue, hooks: boolean): string {
  return hooks && hasCue(cue) ? `IN ${fmt(cue.start ?? 0)}` : "FULL";
}

/** Minutes the whole set adds up to with hooks on, rounded, never 0: the sum of
 *  every song's hook (start to end). null unless EVERY song has a whole hook.
 *  The lists carry no durations, so a song without a hook has no known length;
 *  summing only the songs that happen to have one would print a figure that
 *  looks like the set's and is not. The UI leaves the figure out instead. */
export function hookMinutes(tracks: Cue[]): number | null {
  if (tracks.length === 0) return null;
  let seconds = 0;
  for (const t of tracks) {
    if (t.start === undefined || t.end === undefined || !(t.end > t.start)) return null;
    seconds += t.end - t.start;
  }
  return Math.max(1, Math.round(seconds / 60));
}

/** "32 songs", "1 song". */
export function songCount(n: number): string {
  return `${n} ${n === 1 ? "song" : "songs"}`;
}
