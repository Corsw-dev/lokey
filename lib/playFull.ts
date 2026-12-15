// No React, no window, no runtime imports: `node --test` loads this file as it
// is, and lib/playFull.test.ts drives it.
import type { Track } from "./queue.ts";

/** "Play full" for the song that is playing: let it run to its natural end
 *  instead of cutting at the hook's end. For this play only, nothing is stored.
 *
 *  It is keyed on the queue position AND the video, so it dies the moment
 *  another track is current, and never leaks onto a different song that lands on
 *  the same index after the list changed.
 *
 *  `resumeAt` is only for single mode (iPhone, iPad). There the engine hands
 *  the hook's end to YouTube at load time, so lifting it means reloading, and
 *  the reload has to start where the listener is, not back at the hook's start.
 *  In fade mode the engine watches the end itself and needs no reload: null. */
export type PlayFull = { index: number; yt: string; resumeAt: number | null };

/** The request for the track at `index`, or null when there is no such track. */
export function startPlayFull(
  tracks: Track[],
  index: number,
  mode: "fade" | "single",
  nowSeconds: number,
): PlayFull | null {
  const track = tracks[index];
  if (!track) return null;
  const resumeAt = mode === "single" ? Math.floor(Math.max(0, Number.isFinite(nowSeconds) ? nowSeconds : 0)) : null;
  return { index, yt: track.yt, resumeAt };
}

/** The request, if it still applies to the track that is current; else null. */
export function activeFull(full: PlayFull | null, index: number, tracks: Track[]): PlayFull | null {
  return full && full.index === index && tracks[index]?.yt === full.yt ? full : null;
}

/** The list the engine is given: the current track without the end of its cue.
 *  The very same array when no request applies, so nothing downstream churns. */
export function applyPlayFull(tracks: Track[], index: number, full: PlayFull | null): Track[] {
  const live = activeFull(full, index, tracks);
  if (!live) return tracks;
  return tracks.map((t, i) =>
    i === index ? { ...t, end: undefined, ...(live.resumeAt !== null && { start: live.resumeAt }) } : t,
  );
}
