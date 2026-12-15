"use client";

import { useEffect, useState } from "react";
import { isShareCode } from "./playlists";
import type { StoredTrack } from "./playlists";
import type { Saved } from "./savedPlaylists";
import { summarizeLists } from "./rooms";
import type { ListRoomData, YoursStatus } from "./rooms";

type Fetched = { key: string; data: ListRoomData | null };

/** The covers and first songs of the picker's "Yours" room: one lazy fetch per
 *  saved playlist, for the first three only (GET /api/playlists/[code], the
 *  route that already exists). Nothing is fetched until there is something
 *  saved, and the picker never shows an error: if every fetch fails (no
 *  database, offline, a code that is gone) the room keeps its name and count.
 *
 *  `count` is how many are saved (localStorage), whatever the fetches do. */
export function useYours(saved: Saved[]): { status: YoursStatus; data: ListRoomData | null } {
  // localStorage is not trusted: only a real share code goes into the fetch path.
  const codes = saved
    .filter((p) => isShareCode(p.code))
    .slice(0, 3)
    .map((p) => p.code)
    .join(",");
  const [done, setDone] = useState<Fetched | null>(null);

  useEffect(() => {
    if (!codes) return;
    let alive = true;
    Promise.all(
      codes.split(",").map((code) =>
        fetch(`/api/playlists/${code}`)
          .then((res) => (res.ok ? (res.json() as Promise<{ title: string; tracks: StoredTrack[] }>) : null))
          .catch(() => null),
      ),
    ).then((lists) => {
      if (!alive) return;
      const got = lists.filter((l): l is NonNullable<typeof l> => l !== null && Array.isArray(l.tracks));
      setDone({ key: codes, data: got.length > 0 ? { ...summarizeLists(got), count: saved.length } : null });
    });
    return () => {
      alive = false;
    };
    // `saved.length` only feeds the count of an answer that is already in flight.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codes]);

  if (!codes) return { status: "empty", data: null };
  if (done?.key !== codes) return { status: "loading", data: null };
  return done.data ? { status: "ready", data: done.data } : { status: "failed", data: null };
}
