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
  /** Sits in the dock: from `lg` it tightens to fit 80px and drops the
   *  timecode, because the seek bar beside it already shows both. */
  dock?: boolean;
};

/** The now-playing bug: an accent-wash row with the EQ glyph and the tag, the
 *  title (Geist 500), the artist (Steel) and a tabular timecode. Not a card —
 *  it is one row of the listening room. */
export function NowPlaying({ title, artist, elapsed, duration, playing, notice, dock = false }: Props) {
  const tag = playing ? "Now playing" : elapsed > 0 ? "Paused" : "Up next";

  return (
    <div className={`rounded-control bg-accent-wash px-3 py-3 ${dock ? "lg:py-2" : ""}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-accent-strong">
          <Eq on={playing} />
          <span className="bc-tag">{tag}</span>
        </span>
        <span className={`num shrink-0 text-caption text-ink-3 ${dock ? "lg:hidden" : ""}`}>
          {fmt(elapsed)} / {duration ? fmt(duration) : "–:––"}
        </span>
      </div>
      <p className={`mt-2 truncate text-body font-medium text-ink-1 ${dock ? "lg:mt-1 lg:text-body-sm" : ""}`}>
        {title}
      </p>
      {notice ? (
        <p
          aria-hidden="true"
          className={`flex items-center gap-1.5 truncate text-body-sm text-ink-2 ${dock ? "lg:text-caption" : ""}`}
        >
          <CircleAlert size={14} strokeWidth={1.75} className="shrink-0" />
          {notice}
        </p>
      ) : (
        <p className={`truncate text-body-sm text-ink-2 ${dock ? "lg:text-caption" : ""}`}>{artist}</p>
      )}
      {/* The visible notice above is for eyes; this is the announcement. */}
      <p role="status" aria-live="polite" className="sr-only">
        {notice}
      </p>
    </div>
  );
}
