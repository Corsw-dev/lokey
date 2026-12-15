// node --test
import test from "node:test";
import assert from "node:assert/strict";
import { QUEUE } from "./queue.ts";
import { FORECAST } from "./forecast.ts";
import { ROOMS, pasteTarget, playTarget, previewFor, roomViews, summarizeLists } from "./rooms.ts";
import type { Facts, ListRoomData } from "./rooms.ts";

const stored = (v: string, extra: { s?: number; e?: number } = {}) => ({ v, t: `Song ${v}`, a: `Artist ${v}`, ...extra });
const LISTS = [
  { title: "Sunday Slow", tracks: [stored("aaaaaaaaaaa", { s: 40, e: 90 }), stored("bbbbbbbbbbb"), stored("ccccccccccc"), stored("ddddddddddd")] },
  { title: "Rainy", tracks: [stored("eeeeeeeeeee")] },
  { title: "Empty one", tracks: [] },
  { title: "Fourth", tracks: [stored("fffffffffff")] },
];

const NONE: Facts = { curated: null, global: null, yours: { count: 0, status: "empty", data: null }, hydrated: true };
const withFacts = (patch: Partial<Facts>): Facts => ({ ...NONE, ...patch });

// ── the table ──────────────────────────────────────────────────────────────

test("the rooms, in order, and where Play goes for each", () => {
  assert.deepEqual(ROOMS.map((r) => r.id), ["slow-rnb", "curated", "global", "forecast", "yours"]);
  assert.equal(ROOMS[0].name, "Slow R&B");
  assert.deepEqual(ROOMS.map((r) => playTarget(r.id)), ["/room/slow-rnb", "/curated", "/global", "/forecast", "/playlists"]);
});

// ── summarizeLists ─────────────────────────────────────────────────────────

test("summarizeLists: the count, the first track of the first three lists, the first list's first three songs", () => {
  const d = summarizeLists(LISTS);
  assert.equal(d.count, 4);
  assert.deepEqual(d.covers, ["aaaaaaaaaaa", "eeeeeeeeeee", "fffffffffff"], "an empty list has no cover and takes no slot");
  assert.equal(d.first?.title, "Sunday Slow");
  assert.deepEqual(d.first?.songs, [
    { id: "aaaaaaaaaaa", title: "Song aaaaaaaaaaa", artist: "Artist aaaaaaaaaaa", start: 40, end: 90 },
    { id: "bbbbbbbbbbb", title: "Song bbbbbbbbbbb", artist: "Artist bbbbbbbbbbb" },
    { id: "ccccccccccc", title: "Song ccccccccccc", artist: "Artist ccccccccccc" },
  ]);
});

test("summarizeLists: no lists is a zero, not a crash", () => {
  assert.deepEqual(summarizeLists([]), { count: 0, covers: [], first: null });
});

// ── the card lines ─────────────────────────────────────────────────────────

test("room lines: counts when known, a plain description when not", () => {
  const lines = (f: Facts) => Object.fromEntries(roomViews(f).map((r) => [r.id, r.line]));
  assert.deepEqual(lines(NONE), {
    "slow-rnb": "32 songs ready",
    curated: "Lists we made by hand",
    global: "Playlists people shared",
    forecast: "4 rooms that follow the weather",
    yours: "Nothing saved yet",
  });
  const six: ListRoomData = { count: 6, covers: [], first: null };
  const one: ListRoomData = { count: 1, covers: [], first: null };
  const zero: ListRoomData = { count: 0, covers: [], first: null };
  assert.equal(lines(withFacts({ curated: six })).curated, "6 lists");
  assert.equal(lines(withFacts({ curated: one })).curated, "1 list");
  assert.equal(lines(withFacts({ curated: zero })).curated, "No lists yet");
  assert.equal(lines(withFacts({ global: six })).global, "6 public playlists");
  assert.equal(lines(withFacts({ global: one })).global, "1 public playlist");
  assert.equal(lines(withFacts({ global: zero })).global, "None listed yet");
  assert.equal(lines(withFacts({ yours: { count: 2, status: "ready", data: null } })).yours, "2 saved playlists");
  assert.equal(lines(withFacts({ yours: { count: 1, status: "loading", data: null } })).yours, "1 saved playlist");
});

test("Yours says its description until the page has hydrated: no flash of 'Nothing saved yet'", () => {
  const f = withFacts({ hydrated: false });
  assert.equal(roomViews(f).find((r) => r.id === "yours")?.line, "Playlists you made or saved");
});

test("room covers: thumbnails from the first songs, scenery swatches for Forecast", () => {
  const rooms = roomViews(NONE);
  const by = (id: string) => rooms.find((r) => r.id === id)!;
  assert.deepEqual(by("slow-rnb").covers, QUEUE.slice(0, 3).map((t) => ({ kind: "thumb", id: t.yt })));
  assert.deepEqual(by("forecast").covers, FORECAST.slice(0, 3).map((r) => ({ kind: "swatch", scenery: r.id })));
  assert.deepEqual(by("curated").covers, [], "no database: no covers, the card still shows");
  const d = summarizeLists(LISTS);
  assert.deepEqual(roomViews(withFacts({ global: d })).find((r) => r.id === "global")?.covers, d.covers.map((id) => ({ kind: "thumb", id })));
  assert.deepEqual(roomViews(withFacts({ yours: { count: 4, status: "ready", data: d } })).find((r) => r.id === "yours")?.covers.length, 3);
});

// ── the preview ────────────────────────────────────────────────────────────

test("preview, Slow R&B: real data from the built-in queue, no minutes figure because no song has a hook", () => {
  const p = previewFor("slow-rnb", NONE);
  assert.equal(p.name, "Slow R&B");
  assert.equal(p.description, "Sessions, sets and slow ones · 32 songs");
  assert.equal(p.songs.length, 3);
  assert.equal(p.songs[0].id, QUEUE[0].yt);
  assert.equal(p.loading, false);
});

test("preview, a list room: the first list's first songs, or just its name and count with no database", () => {
  const d = summarizeLists(LISTS);
  const p = previewFor("curated", withFacts({ curated: d }));
  assert.equal(p.description, "4 lists · Starts with Sunday Slow");
  assert.equal(p.songs.length, 3);
  assert.equal(p.wash, "aaaaaaaaaaa");

  const none = previewFor("curated", NONE);
  assert.equal(none.description, "Lists we made by hand");
  assert.deepEqual(none.songs, []);
  assert.equal(none.loading, false);
});

test("preview, Forecast: the weather rooms with their taglines", () => {
  const p = previewFor("forecast", NONE);
  assert.equal(p.songs.length, FORECAST.length);
  assert.equal(p.songs[0].title, "Downpour");
  assert.equal(p.songs[0].tag, "");
  assert.match(p.description, /4 rooms/);
});

test("preview, Yours: loading while the first songs are fetched, then content, then name and count only on failure", () => {
  const d = summarizeLists(LISTS);
  assert.equal(previewFor("yours", withFacts({ yours: { count: 4, status: "loading", data: null } })).loading, true);
  const ready = previewFor("yours", withFacts({ yours: { count: 4, status: "ready", data: d } }));
  assert.equal(ready.loading, false);
  assert.equal(ready.songs.length, 3);
  const failed = previewFor("yours", withFacts({ yours: { count: 4, status: "failed", data: null } }));
  assert.equal(failed.loading, false);
  assert.deepEqual(failed.songs, []);
  assert.equal(previewFor("yours", NONE).description, "Playlists you make or import show up here.");
});

// ── paste a link ───────────────────────────────────────────────────────────

test("pasteTarget: a YouTube video, a YouTube playlist and a Spotify song go to the create flow; anything else says why", () => {
  const video = "https://youtu.be/dHU8B76kR_s";
  assert.deepEqual(pasteTarget(`  ${video} `), { href: `/playlists?link=${encodeURIComponent(video)}` });
  const list = "https://www.youtube.com/playlist?list=PLabcdefghijklmnopqrstuv";
  assert.deepEqual(pasteTarget(list), { href: `/playlists?link=${encodeURIComponent(list)}` });
  const spotify = "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC";
  assert.deepEqual(pasteTarget(spotify), { href: `/playlists?link=${encodeURIComponent(spotify)}` });
  for (const bad of ["", "hello", "https://example.com/x", "https://open.spotify.com/playlist/37i9dQZF1DX2UgsUIg75Vg"]) {
    assert.deepEqual(pasteTarget(bad), { error: "That is not a YouTube or Spotify song link." }, bad);
  }
});
