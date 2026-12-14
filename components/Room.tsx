"use client";

import type { ReactNode } from "react";
import type { Track } from "@/lib/queue";
import { useQueue } from "@/lib/useQueue";
import { PlayerShell } from "./PlayerShell";

type Props = {
  title: string;
  tracks: Track[];
  /** Shown under the title — a share code, or a curator's note. */
  note?: string;
  back: { href: string; label: string };
  /** Edit controls, rendered only when the viewer owns the playlist. */
  editor?: ReactNode;
};

/** One player for anything that is just a list of tracks: curated rooms and
 *  shared playlists both land here, in the same shell as the home page. The
 *  playlist's name is the page's h1, in the header; its tracklist is the rail.
 *  The owner's editor sits below the player (below the fold on desktop, after
 *  the queue on a phone), so the stage stays the screen. */
export function Room({ title, tracks, note, back, editor }: Props) {
  const queue = useQueue(tracks);

  return (
    <PlayerShell
      queue={queue}
      tracks={tracks}
      links={[{ href: back.href, label: back.label }]}
      title={title}
      railTitle={
        <>
          {/* The header truncates a long name on a phone; here it is in full. */}
          <span className="mb-0.5 block font-sans text-body-sm font-medium text-ink-1 lg:hidden">{title}</span>
          {note && <span>{note} · </span>}
          {tracks.length} tracks
        </>
      }
      below={editor}
    />
  );
}
