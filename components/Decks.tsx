"use client";

import type { ReactNode, RefObject } from "react";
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

/** One deck: a player, and whatever belongs to it.
 *
 *  This is markup and nothing else. The page decides where the tile sits, and
 *  when the two decks swap roles it changes the *classes* it passes in. It must
 *  never render a deck somewhere else in the tree: moving an iframe to a new
 *  parent reloads it, and a reloaded player is a dropped song. So the structure
 *  here is fixed (outer > inner > player, then the caption) and only
 *  `className`, `innerClassName` and the optional children and caption change.
 *
 *  Compliance, same as YouTubePlayer: never hidden, never under 200 x 200,
 *  nothing drawn over it, controls on. */
export function Deck({
  hostRef,
  className = "",
  innerClassName = "",
  playerClassName = "",
  flush = false,
  header,
  children,
  caption,
}: {
  hostRef: RefObject<HTMLDivElement | null>;
  /** The tile: where it sits in the page. */
  className?: string;
  /** The box around the player: its width and its edge. */
  innerClassName?: string;
  playerClassName?: string;
  flush?: boolean;
  /** A row above the box (the idle deck's "Up next" line). It is inserted
   *  before the box, which stays where it is, so the iframe is not touched. */
  header?: ReactNode;
  /** Inside the box, after the player. Nothing may be drawn over the picture. */
  children?: ReactNode;
  /** Under the box. */
  caption?: ReactNode;
}) {
  return (
    <div className={className}>
      {header}
      <div className={`relative ${innerClassName}`}>
        <YouTubePlayer hostRef={hostRef} flush={flush} className={playerClassName} />
        {children}
      </div>
      {caption}
    </div>
  );
}

/** The idle deck's header row: what is warming up behind the live one. An
 *  "Up next" caption and the title on one line, truncated. */
export function UpNext({ track, className = "" }: { track: Track | null; className?: string }) {
  return (
    <p className={`cap mb-2 flex items-center gap-2 overflow-hidden ${className}`}>
      <span className="shrink-0">Up next</span>
      {track && (
        <span className="min-w-0 truncate font-sans normal-case tracking-normal text-fg-2">{displayTitle(track)}</span>
      )}
    </p>
  );
}

/** Both players in one column, live first: for a page with its own layout
 *  (Forecast). `SetScreen` places each `Deck` itself. Tile 0 is always first in
 *  the markup and tile 1 second, `order-*` does the rest, so the iframes stay
 *  where they are when the decks swap. The live tile has the accent edge. In
 *  single mode (iPhone, iPad) there is one tile. */
export function Decks({ decks, className = "" }: { decks: DecksView; className?: string }) {
  const { hosts, mode, live, next } = decks;
  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {([0, 1] as const).map((id) => {
        if (id === 1 && mode === "single") return null;
        const onAir = id === live;
        return (
          <Deck
            key={id}
            hostRef={hosts[id]}
            className={onAir ? "order-1 w-full" : "order-2 w-60 max-w-full"}
            innerClassName={`overflow-hidden rounded-sm border-2 transition-colors duration-200 ${onAir ? "border-accent" : "border-line"}`}
            flush
            header={onAir ? null : <UpNext track={next} />}
          />
        );
      })}
    </div>
  );
}
