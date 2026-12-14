import { CircleAlert, Pause } from "lucide-react";
import { fmt } from "@/lib/player";
import { Cover } from "./Cover";
import { Eq } from "./Eq";

type Props = {
  title: string;
  artist: string;
  elapsed: number;
  duration: number;
  playing: boolean;
  /** The current video's id: its thumbnail is the cover. */
  videoId?: string;
  /** A short message from the queue ("That one won't embed. Skipping."). Shown
   *  in place of the artist line while it lasts. */
  notice?: string | null;
  /** Sits in the dock: from `lg` the timecode goes, because the seek bar beside
   *  it already shows both, and the cover grows from 40px to 48px. */
  dock?: boolean;
  /** The current track's hook window, in seconds, as a mono chip beside the
   *  artist. `end` is absent when the hook plays to the end; `auto` when it was
   *  found, not set by hand. Real data only. */
  hook?: { start: number; end?: number; auto?: boolean };
};

/** The now-playing block: the cover, then two lines. The title (Geist 500, one
 *  line) with a state glyph before it, and under it the artist (Steel) with the
 *  hook chip inline. The glyph is the whole state: the EQ in green while
 *  playing, a pause mark in Ash when stopped. The words ("Now playing",
 *  "Paused", "Ready") live in its label, for screen readers: a visible tag said
 *  "Up next" about a track that was already loaded. No fill, no box. */
export function NowPlaying({ title, artist, elapsed, duration, playing, videoId, notice, dock = false, hook }: Props) {
  const state = playing ? "Now playing" : elapsed > 0 ? "Paused" : "Ready to play";

  return (
    <div className="flex min-w-0 items-center gap-3">
      {videoId && <Cover id={videoId} eager className={dock ? "size-10 lg:size-12" : "size-10"} />}

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 text-body font-medium text-ink-1">
            <span role="img" aria-label={state} className={`flex shrink-0 ${playing ? "text-secondary-strong" : "text-ink-3"}`}>
              {playing ? <Eq on /> : <Pause size={12} strokeWidth={0} fill="currentColor" aria-hidden="true" />}
            </span>
            <span className="truncate">{title}</span>
          </p>
          <span className={`num shrink-0 text-caption text-ink-3 ${dock ? "lg:hidden" : ""}`}>
            {fmt(elapsed)} / {duration ? fmt(duration) : "–:––"}
          </span>
        </div>

        {notice ? (
          <p aria-hidden="true" className="mt-0.5 flex items-center gap-1.5 truncate text-label text-accent-strong">
            <CircleAlert size={12} strokeWidth={1.75} className="shrink-0" />
            {notice}
          </p>
        ) : (
          <p className="mt-0.5 flex min-w-0 items-center gap-2 text-label text-ink-2">
            <span className="truncate">{artist}</span>
            {hook && (
              <span className="badge badge-green num shrink-0">
                Hook {fmt(hook.start)}–{hook.end === undefined ? "end" : fmt(hook.end)}
                {hook.auto && <span className="text-ink-3">auto</span>}
              </span>
            )}
          </p>
        )}
        {/* The visible notice above is for eyes; this is the announcement. */}
        <p role="status" aria-live="polite" className="sr-only">
          {notice}
        </p>
      </div>
    </div>
  );
}
