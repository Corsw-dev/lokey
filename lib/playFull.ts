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
 *  In fade mode the engine watches the end itself and needs no reload: null.
 *
 *  `keepEnd` is Play full turned back OFF in single mode (`stopPlayFull`): the
 *  hook's end goes back to YouTube, which is a reload as well, so it too starts
 *  at `resumeAt`. Without it the reload would go back to the hook's IN. */
export type PlayFull = { index: number; yt: string; resumeAt: number | null; keepEnd?: boolean };

const floorAt = (s: number) => Math.floor(Math.max(0, Number.isFinite(s) ? s : 0));

/** The request for the track at `index`, or null when there is no such track. */
export function startPlayFull(
  tracks: Track[],
  index: number,
  mode: "fade" | "single",
  nowSeconds: number,
): PlayFull | null {
  const track = tracks[index];
  if (!track) return null;
  const resumeAt = mode === "single" ? floorAt(nowSeconds) : null;
  return { index, yt: track.yt, resumeAt };
}

/** What turning Play full OFF asks for. `tracks` is the list WITHOUT the Play
 *  full change, so `tracks[index].end` is the hook's end.
 *  - null: just drop the request. Fade mode (the engine watches the end itself:
 *    the song plays on, or moves on if it is already past OUT), hooks off, or no
 *    end to put back.
 *  - "next": single mode with the playhead at or past OUT. The hook is over.
 *  - a `keepEnd` request: single mode inside the hook. Reload at the playhead
 *    with the end back, so the hook is not replayed from its IN. */
export function stopPlayFull(
  tracks: Track[],
  index: number,
  mode: "fade" | "single",
  hook: boolean,
  nowSeconds: number,
): PlayFull | "next" | null {
  const track = tracks[index];
  if (mode !== "single" || !hook || track?.end === undefined) return null;
  if (nowSeconds >= track.end) return "next";
  return { index, yt: track.yt, resumeAt: floorAt(nowSeconds), keepEnd: true };
}

/** Play full means something only for a hook that has an end to lift. A hand-set
 *  cue with only a start already plays to the end (in single mode pressing it
 *  would reload for nothing). `cued`: a hook is playing on this track. */
export function offersPlayFull(track: { end?: number } | undefined, cued: boolean): boolean {
  return cued && track?.end !== undefined;
}

/** The request, if it still applies to the track that is current; else null. */
export function activeFull(full: PlayFull | null, index: number, tracks: Track[]): PlayFull | null {
  return full && full.index === index && tracks[index]?.yt === full.yt ? full : null;
}

/** The list the engine is given: the current track without the end of its cue
 *  (or, for `keepEnd`, with it, and only the start moved). The very same array
 *  when no request applies, so nothing downstream churns. */
export function applyPlayFull(tracks: Track[], index: number, full: PlayFull | null): Track[] {
  const live = activeFull(full, index, tracks);
  if (!live) return tracks;
  return tracks.map((t, i) =>
    i === index
      ? { ...t, ...(!live.keepEnd && { end: undefined }), ...(live.resumeAt !== null && { start: live.resumeAt }) }
      : t,
  );
}
