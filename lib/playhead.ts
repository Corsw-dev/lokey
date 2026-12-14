"use client";

import { useSyncExternalStore } from "react";

/** What the hook editor needs to know about the player: which video is loaded,
 *  and a way to read the playhead on demand. A function, not a number, so the
 *  editor does not re-render four times a second to carry a value it only reads
 *  when a button is pressed. Absolute video seconds, never the hook-relative
 *  ones the seek bar shows.
 *
 *  A module store rather than context, like `savedPlaylists.ts`: the editor is
 *  handed to `Room` as a prop by a server page, and a store lets it find the
 *  player without `Room` having to wrap it. There is one player per page. */
export type Playhead = { videoId: string; now: () => number };

let current: Playhead | null = null;
const listeners = new Set<() => void>();

export function setPlayhead(next: Playhead | null) {
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** Null when no player is mounted (the create flow, the server). */
export function usePlayhead(): Playhead | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
