import { CircleAlert } from "lucide-react";
import { fmt } from "@/lib/player";
import { Eq } from "./Eq";

type Props = {
  title: string;
  artist: string;
  elapsed: number;
  duration: number;
  playing: boolean;
  /** A short message from the queue ("That one won't embed. Skipping."). Shown
   *  in place of the artist line while it lasts. */
  notice?: string | null;
  /** Sits in the dock: from `lg` the timecode goes, because the seek bar beside
   *  it already shows both. */
  dock?: boolean;
  /** The current track's hook window, in seconds, as a mono chip. `end` is absent
   *  when the hook plays to the end; `auto` when it was found, not set by hand.
   *  Real data only. */
  hook?: { start: number; end?: number; auto?: boolean };
};

/** The now-playing bug, after Oraiv's scorebug: a 3px bar at the start of the
 *  row, the tag over the title, the artist in Steel and a tabular timecode.
 *  Green while playing, neutral while paused or waiting. A row of the room, not
 *  a card: no fill, no box. */
export function NowPlaying({ title, artist, elapsed, duration, playing, notice, dock = false, hook }: Props) {
  const tag = playing ? "Now playing" : elapsed > 0 ? "Paused" : "Up next";

  return (
    <div
      className={`min-w-0 border-l-[3px] pl-3 ${playing ? "border-secondary-strong" : "border-control"}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className={`flex min-w-0 items-center gap-1.5 ${playing ? "text-secondary-strong" : "text-ink-2"}`}>
          <Eq on={playing} />
          <span className="bc-tag">{tag}</span>
        </span>
        <span className={`num shrink-0 text-caption text-ink-3 ${dock ? "lg:hidden" : ""}`}>
          {fmt(elapsed)} / {duration ? fmt(duration) : "–:––"}
        </span>
        {hook && dock && (
          <span className="badge badge-green num shrink-0 max-lg:hidden">
            Hook {fmt(hook.start)}–{hook.end === undefined ? "end" : fmt(hook.end)}
            {hook.auto && <span className="text-ink-3">auto</span>}
          </span>
        )}
      </div>
      <p className="mt-1 truncate text-body-sm font-medium text-ink-1">{title}</p>
      {notice ? (
        <p aria-hidden="true" className="flex items-center gap-1.5 truncate text-caption text-accent-strong">
          <CircleAlert size={12} strokeWidth={1.75} className="shrink-0" />
          {notice}
        </p>
      ) : (
        <p className="truncate text-caption text-ink-2">{artist}</p>
      )}
      {/* The visible notice above is for eyes; this is the announcement. */}
      <p role="status" aria-live="polite" className="sr-only">
        {notice}
      </p>
    </div>
  );
}
