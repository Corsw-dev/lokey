"use client";

import type { RefObject } from "react";
import type { Track } from "@/lib/queue";
import type { DeckId, Mode } from "@/lib/deckEngine";
import { displayTitle } from "@/lib/player";
import { YouTubePlayer } from "./YouTubePlayer";

export type DecksView = {
  hosts: [RefObject<HTMLDivElement | null>, RefObject<HTMLDivElement | null>];
  mode: Mode;
  live: DeckId;
  next: Track | null;
};

/** Both players, on screen, the whole time.
 *
 *  The one on the air is the big tile; the one warming up behind it is a small
 *  "Up next" tile under it. When they swap, only classes change: the iframes are
 *  never moved in the DOM, because moving an iframe reloads it. Tile A is always
 *  first in the markup and tile B second; `order-*` does the rest.
 *
 *  Compliance, same as YouTubePlayer: neither tile is hidden, neither is under
 *  200x200 (the idle tile is 240 wide and YouTubePlayer's own min-h keeps it
 *  200 tall), nothing is drawn over either, and both keep their controls.
 *  In single mode (iPhone, iPad) there is one tile and it looks like it always did. */
export function Decks({ decks, className = "" }: { decks: DecksView; className?: string }) {
  const { hosts, mode, live, next } = decks;
  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {([0, 1] as const).map((id) => {
        if (id === 1 && mode === "single") return null;
        const onAir = id === live;
        return (
          <div key={id} className={onAir ? "order-1 w-full" : "order-2 w-60 max-w-full"}>
            <YouTubePlayer hostRef={hosts[id]} />
            {!onAir && (
              <p className="mt-1.5 truncate font-mono text-[10px] uppercase tracking-[0.2em] opacity-60">
                Up next{next ? ` · ${displayTitle(next)}` : ""}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
