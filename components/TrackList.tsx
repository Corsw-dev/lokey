"use client";

import { useEffect, useRef } from "react";
import type { Track } from "@/lib/queue";
import { displayArtist, displayTitle } from "@/lib/player";
import { Cover } from "./Cover";
import { Eq } from "./Eq";

type Props = {
  tracks: Track[];
  /** Index of the track the player has loaded. */
  index: number;
  playing: boolean;
  /** Click = play that row (the current row toggles play and pause). */
  onPick: (index: number) => void;
};

/** The queue as rows, after Oraiv's standings: a hairline on top of each, the
 *  index in a fixed mono column, the title (Geist 500) over the artist (Steel),
 *  and the whole row is the button, with nothing inside it. The current row is
 *  green wash with a 3px green bar and the EQ glyph in place of its number.
 *
 *  Each row carries a 40px cover (lazy: a long queue does not fetch them all).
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
      <ol aria-label="Queue" className="border-b border-hairline">
        {tracks.map((t, i) => {
          const current = i === index;
          return (
            <li key={`${t.yt}-${i}`} className="border-t border-hairline">
              <button
                type="button"
                onClick={() => onPick(i)}
                aria-current={current ? "true" : undefined}
                className={`grid min-h-14 w-full grid-cols-[1.25rem_2.5rem_minmax(0,1fr)] items-center gap-3 border-l-[3px] py-2 pl-3 pr-4 text-left transition-colors ${
                  current ? "border-secondary-strong bg-secondary-wash" : "border-transparent hover:bg-well"
                }`}
              >
                <span className="num flex justify-end text-caption text-ink-3">
                  {current ? (
                    <span className="text-secondary-strong">
                      <Eq on={playing} />
                    </span>
                  ) : (
                    String(i + 1).padStart(2, "0")
                  )}
                </span>
                <Cover id={t.yt} className="size-10" />
                <span className="min-w-0">
                  <span className="block truncate text-body-sm font-medium text-ink-1">{displayTitle(t)}</span>
                  <span className="block truncate text-caption text-ink-2">{displayArtist(t)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
