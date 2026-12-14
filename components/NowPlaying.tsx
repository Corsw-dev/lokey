import { fmt } from "@/lib/player";
import { Eq } from "./Eq";

type Props = {
  title: string;
  artist: string;
  elapsed: number;
  duration: number;
  playing: boolean;
};

/** The now-playing bug: an accent-wash row with the EQ glyph and the tag, the
 *  title (Geist 500), the artist (Steel) and a tabular timecode. Not a card —
 *  it is one row of the listening room. */
export function NowPlaying({ title, artist, elapsed, duration, playing }: Props) {
  const tag = playing ? "Now playing" : elapsed > 0 ? "Paused" : "Up next";

  return (
    <div className="rounded-control bg-accent-wash px-3 py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-accent-strong">
          <Eq on={playing} />
          <span className="bc-tag">{tag}</span>
        </span>
        <span className="num shrink-0 text-caption text-ink-3">
          {fmt(elapsed)} / {duration ? fmt(duration) : "–:––"}
        </span>
      </div>
      <p className="mt-2 truncate text-body font-medium text-ink-1">{title}</p>
      <p className="truncate text-body-sm text-ink-2">{artist}</p>
    </div>
  );
}
