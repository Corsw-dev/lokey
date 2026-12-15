// No React, no window, no server-only imports: `node --test` loads this file as
// it is, and lib/rooms.test.ts drives every function here. The picker (client)
// and app/page.tsx (server) both use it.
import { QUEUE, SLOW_RNB } from "./queue.ts";
import { FORECAST } from "./forecast.ts";
import { classifyLink } from "./playlists.ts";
import type { StoredTrack } from "./playlists.ts";
import { displayArtist, displayTitle } from "./player.ts";
import { hookMinutes, songCount } from "./setlist.ts";

/** The rooms on the picker, in order. "Paste a link" is not one: it is an
 *  action, not a place, and has its own card. */
export type RoomId = "slow-rnb" | "curated" | "global" | "forecast" | "yours";

export const ROOMS: readonly { id: RoomId; name: string; blurb: string; href: string }[] = [
  { id: "slow-rnb", name: SLOW_RNB.name, blurb: "Sessions, sets and slow ones", href: `/room/${SLOW_RNB.id}` },
  { id: "curated", name: "Curated lists", blurb: "Lists we made by hand", href: "/curated" },
  { id: "global", name: "Global", blurb: "Playlists people shared", href: "/global" },
  { id: "forecast", name: "Forecast rooms", blurb: "Pick the weather, we score it in lofi", href: "/forecast" },
  { id: "yours", name: "Yours", blurb: "Playlists you made or saved", href: "/playlists" },
];

/** Where Play goes. Slow R&B starts the set; the others open their own page. */
export function playTarget(id: RoomId): string {
  return ROOMS.find((r) => r.id === id)!.href;
}

// ── list rooms (Curated, Global, Yours) ─────────────────────────────────────

/** One song of a preview. `tag` overrides the "IN 1:12" / "FULL" tag. */
export type PreviewSong = { id: string; title: string; artist: string; start?: number; end?: number; tag?: string };

/** What the picker needs to know about a room made of lists, small enough to
 *  hand from the server page to the client. */
export type ListRoomData = {
  count: number;
  /** Video ids: the first song of each of the first three lists. */
  covers: string[];
  /** The first list, and its first three songs. */
  first: { title: string; songs: PreviewSong[] } | null;
};

/** `Playlist` (lib/store.ts) and the JSON of GET /api/playlists/[code] both fit. */
type ListLike = { title: string; tracks: StoredTrack[] };

export function summarizeLists(lists: ListLike[]): ListRoomData {
  const first = lists[0];
  return {
    count: lists.length,
    covers: lists.flatMap((l) => (l.tracks[0] ? [l.tracks[0].v] : [])).slice(0, 3),
    first: first
      ? {
          title: first.title,
          songs: first.tracks.slice(0, 3).map((t) => ({
            id: t.v,
            title: t.t,
            artist: t.a,
            ...(t.s !== undefined && { start: t.s }),
            ...(t.e !== undefined && { end: t.e }),
          })),
        }
      : null,
  };
}

// ── the cards and the preview ───────────────────────────────────────────────

export type YoursStatus = "empty" | "loading" | "ready" | "failed";

/** Everything the picker knows. `curated` and `global` are null when the server
 *  could not say (no database, or it failed): the cards then show a plain
 *  description instead of a count. `yours` comes from localStorage (the count)
 *  and a few lazy fetches (the songs). */
export type Facts = {
  curated: ListRoomData | null;
  global: ListRoomData | null;
  yours: { count: number; status: YoursStatus; data: ListRoomData | null };
  /** False on the server and the first client render. */
  hydrated: boolean;
};

export type CoverSpec = { kind: "thumb"; id: string } | { kind: "swatch"; scenery: string };
export type RoomView = { id: RoomId; name: string; line: string; covers: CoverSpec[] };

const thumbs = (ids: string[]): CoverSpec[] => ids.map((id) => ({ kind: "thumb", id }));
const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

function line(id: RoomId, f: Facts): string {
  const blurb = ROOMS.find((r) => r.id === id)!.blurb;
  switch (id) {
    case "slow-rnb":
      return `${QUEUE.length} songs ready`;
    case "curated":
      return !f.curated ? blurb : f.curated.count === 0 ? "No lists yet" : plural(f.curated.count, "list", "lists");
    case "global":
      return !f.global
        ? blurb
        : f.global.count === 0
          ? "None listed yet"
          : plural(f.global.count, "public playlist", "public playlists");
    case "forecast":
      return `${FORECAST.length} rooms that follow the weather`;
    case "yours":
      return !f.hydrated ? blurb : f.yours.count === 0 ? "Nothing saved yet" : plural(f.yours.count, "saved playlist", "saved playlists");
  }
}

function covers(id: RoomId, f: Facts): CoverSpec[] {
  switch (id) {
    case "slow-rnb":
      return thumbs(QUEUE.slice(0, 3).map((t) => t.yt));
    case "curated":
      return thumbs(f.curated?.covers ?? []);
    case "global":
      return thumbs(f.global?.covers ?? []);
    case "forecast":
      return FORECAST.slice(0, 3).map((r) => ({ kind: "swatch", scenery: r.id }));
    case "yours":
      return thumbs(f.yours.data?.covers ?? []);
  }
}

/** The five cards. */
export function roomViews(f: Facts): RoomView[] {
  return ROOMS.map((r) => ({ id: r.id, name: r.name, line: line(r.id, f), covers: covers(r.id, f) }));
}

export type Preview = {
  id: RoomId;
  name: string;
  /** One line: what it is, how many, how long with hooks when that is known. */
  description: string;
  /** Seeds the decorative bars. */
  seed: string;
  /** A video id whose thumbnail washes the panel, or null. */
  wash: string | null;
  /** At most three songs; Forecast lists its weather rooms instead. */
  songs: PreviewSong[];
  /** The songs are on their way (Yours, while its fetches run). */
  loading: boolean;
};

const fromTracks = (tracks: typeof QUEUE): PreviewSong[] =>
  tracks.slice(0, 3).map((t) => ({
    id: t.yt,
    title: displayTitle(t),
    artist: displayArtist(t),
    ...(t.start !== undefined && { start: t.start }),
    ...(t.end !== undefined && { end: t.end }),
  }));

function listPreview(
  id: "curated" | "global" | "yours",
  data: ListRoomData | null,
  f: Facts,
): Pick<Preview, "description" | "songs" | "wash" | "seed"> {
  const first = data?.first ?? null;
  const l = line(id, f);
  // Yours always knows its count (localStorage); the others only know theirs
  // when the server could say.
  const known = id === "yours" ? f.yours.count > 0 : data !== null;
  const description = !known
    ? id === "yours"
      ? "Playlists you make or import show up here."
      : ROOMS.find((r) => r.id === id)!.blurb
    : first
      ? `${l} · Starts with ${first.title}`
      : l;
  return { description, songs: first?.songs ?? [], wash: data?.covers[0] ?? null, seed: data?.covers[0] ?? id };
}

/** What the preview panel shows for the highlighted room. Slow R&B is real
 *  (the built-in queue). Curated and Global come from the server page. Yours is
 *  fetched lazily: `loading` until it lands, and only its name and count if the
 *  fetches fail. Forecast lists its weather rooms. */
export function previewFor(id: RoomId, f: Facts): Preview {
  const room = ROOMS.find((r) => r.id === id)!;
  const base = { id, name: room.name, loading: false };
  switch (id) {
    case "slow-rnb": {
      const minutes = hookMinutes(QUEUE);
      return {
        ...base,
        description: `${room.blurb} · ${songCount(QUEUE.length)}${minutes === null ? "" : ` · ${minutes} min with hooks`}`,
        seed: QUEUE[0].yt,
        wash: QUEUE[0].yt,
        songs: fromTracks(QUEUE),
      };
    }
    case "forecast":
      return {
        ...base,
        description: `Pick the weather, we score it in lofi · ${FORECAST.length} rooms`,
        seed: "forecast",
        wash: null,
        songs: FORECAST.map((r) => ({ id: r.tracks[0].yt, title: r.name, artist: r.tagline, tag: "" })),
      };
    case "curated":
      return { ...base, ...listPreview("curated", f.curated, f) };
    case "global":
      return { ...base, ...listPreview("global", f.global, f) };
    case "yours":
      return { ...base, ...listPreview("yours", f.yours.data, f), loading: f.yours.status === "loading" };
  }
}

// ── paste a link ────────────────────────────────────────────────────────────

/** Where a pasted link goes: the create flow on /playlists, which reads `?link=`
 *  and adds it. Anything that is not a YouTube video or playlist or a Spotify
 *  song says so in a sentence. */
export function pasteTarget(text: string): { href: string } | { error: string } {
  if (!classifyLink(text)) return { error: "That is not a YouTube or Spotify song link." };
  return { href: `/playlists?link=${encodeURIComponent(text.trim())}` };
}
