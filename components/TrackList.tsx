"use client";

import { useEffect, useRef } from "react";
import type { Track } from "@/lib/queue";
import { displayArtist, displayTitle } from "@/lib/player";
import { Eq } from "./Eq";

type Props = {
  tracks: Track[];
  /** Index of the track the player has loaded. */
  index: number;
  playing: boolean;
  /** Click = play that row (the current row toggles play and pause). */
  onPick: (index: number) => void;
};

/** The queue as dense rows: hairline separators, a mono track number, the title
 *  (Geist 500) over the artist (Steel). The current row is a Cue Wash with the
 *  EQ glyph in place of its number. Shared by the home page and a playlist.
 *
 *  Where the list scrolls on its own (the desktop rail), the current row is
 *  kept in view by moving this list only: `scrollIntoView` would drag the whole
 *  page along. */
export function TrackList({ tracks, index, playing, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = box.current;
    const row = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !row || list.scrollHeight <= list.clientHeight) return;
    const top = row.offsetTop;
    if (top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: top - list.clientHeight / 2 + row.offsetHeight / 2 });
    }
  }, [index]);

  return (
    <div ref={box} className="relative min-h-0 flex-1 xl:overflow-y-auto">
      <ol aria-label="Queue">
        {tracks.map((t, i) => (
          <li key={`${t.yt}-${i}`} className="border-t border-hairline">
            <button
              type="button"
              onClick={() => onPick(i)}
              aria-current={i === index ? "true" : undefined}
              className={`flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors ${
                i === index ? "bg-accent-wash" : "hover:bg-well"
              }`}
            >
              <span className="num flex w-6 shrink-0 justify-center text-caption text-ink-3">
                {i === index ? (
                  <span className="text-accent-strong">
                    <Eq on={playing} />
                  </span>
                ) : (
                  String(i + 1).padStart(2, "0")
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body-sm font-medium text-ink-1">{displayTitle(t)}</span>
                <span className="block truncate text-caption text-ink-2">{displayArtist(t)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
