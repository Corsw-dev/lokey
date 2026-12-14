// node --test
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  shareCodeFrom,
  isShareCode,
  parseVideoId,
  normalizeTitle,
  parseStoredTracks,
  parseListId,
  classifyLink,
  parseSpotifyTrack,
  toTrack,
  fromTrack,
  withCue,
  cueProblem,
  CODE_LENGTH,
  CUE_MAX,
} from "./playlists.ts";

test("share codes are the right shape", () => {
  const code = shareCodeFrom(randomBytes(10));
  assert.equal(code.length, CODE_LENGTH);
  assert.ok(isShareCode(code), `${code} should match the pattern`);
  assert.throws(() => shareCodeFrom(new Uint8Array(4)));
  // ambiguous glyphs are not in the alphabet at all
  assert.ok(!/[ILOU]/.test(shareCodeFrom(new Uint8Array(Array.from({ length: 10 }, (_, i) => i)))));
});

test("share code symbols are uniform — the modulo-bias check", () => {
  // The alphabet is exactly 32 symbols so `byte & 31` cannot skew. If someone
  // swaps in a 30-symbol "unambiguous" alphabet, this test is what catches it.
  const counts = new Map<string, number>();
  const rounds = 20_000;
  for (let i = 0; i < rounds; i++) {
    for (const ch of shareCodeFrom(randomBytes(10))) {
      counts.set(ch, (counts.get(ch) ?? 0) + 1);
    }
  }
  assert.equal(counts.size, 32, "every symbol should appear");
  const expected = (rounds * CODE_LENGTH) / 32;
  for (const [symbol, n] of counts) {
    const drift = Math.abs(n - expected) / expected;
    assert.ok(drift < 0.15, `${symbol} drifted ${(drift * 100).toFixed(1)}% from uniform`);
  }
});

test("parseVideoId accepts the url shapes people actually paste", () => {
  const id = "dHU8B76kR_s";
  assert.equal(parseVideoId(id), id);
  assert.equal(parseVideoId(`  ${id}  `), id);
  assert.equal(parseVideoId(`https://www.youtube.com/watch?v=${id}`), id);
  assert.equal(parseVideoId(`https://youtube.com/watch?v=${id}&t=42s`), id);
  assert.equal(parseVideoId(`https://music.youtube.com/watch?v=${id}`), id);
  assert.equal(parseVideoId(`https://m.youtube.com/watch?v=${id}`), id);
  assert.equal(parseVideoId(`https://youtu.be/${id}`), id);
  assert.equal(parseVideoId(`https://youtu.be/${id}?si=abc`), id);
  assert.equal(parseVideoId(`https://www.youtube.com/embed/${id}`), id);
  assert.equal(parseVideoId(`https://www.youtube.com/shorts/${id}`), id);
});

test("parseVideoId refuses everything else", () => {
  // other hosts — this is the SSRF guard, so it matters more than the rest
  assert.equal(parseVideoId("https://evil.example.com/watch?v=dHU8B76kR_s"), null);
  assert.equal(parseVideoId("https://youtube.com.evil.example/watch?v=dHU8B76kR_s"), null);
  assert.equal(parseVideoId("http://169.254.169.254/latest/meta-data/"), null);
  assert.equal(parseVideoId("file:///etc/passwd"), null);
  assert.equal(parseVideoId("javascript:alert(1)"), null);
  // right host, not a video
  assert.equal(parseVideoId("https://www.youtube.com/@somechannel"), null);
  assert.equal(parseVideoId("https://www.youtube.com/playlist?list=PLabcdefghij"), null);
  assert.equal(parseVideoId("https://www.youtube.com/"), null);
  // wrong id length
  assert.equal(parseVideoId("dHU8B76kR_"), null);
  assert.equal(parseVideoId("dHU8B76kR_sX"), null);
  assert.equal(parseVideoId(""), null);
});

test("normalizeTitle cleans, caps, and refuses links", () => {
  assert.equal(normalizeTitle("  late   night  "), "late night");
  assert.equal(normalizeTitle("a".repeat(80))?.length, 80);
  assert.equal(normalizeTitle("a".repeat(81)), null);
  assert.equal(normalizeTitle(""), null);
  assert.equal(normalizeTitle("   "), null);
  // link spam, which is most of what an anonymous text field attracts
  assert.equal(normalizeTitle("buy now http://spam.example"), null);
  assert.equal(normalizeTitle("www.spam.example"), null);
  assert.equal(normalizeTitle("spam://x"), null);
  // invisible characters stripped, not merely trimmed
  assert.equal(normalizeTitle("cle​an"), "clean");
  assert.equal(normalizeTitle("‮reversed"), "reversed");
  assert.equal(normalizeTitle("​​"), null);
  // NFKC runs first, so a fullwidth url can't sneak past the link check
  assert.equal(normalizeTitle("ｗｗｗ．spam．example"), null);
});

test("parseStoredTracks rejects anything off-shape", () => {
  const ok = [{ v: "dHU8B76kR_s", t: "Title", a: "Artist" }];
  assert.deepEqual(parseStoredTracks(ok), ok);
  assert.equal(parseStoredTracks([]), null);
  assert.equal(parseStoredTracks("nope"), null);
  assert.equal(parseStoredTracks([{ v: "short", t: "T", a: "A" }]), null);
  assert.equal(parseStoredTracks([{ v: "dHU8B76kR_s", t: 5, a: "A" }]), null);
  assert.equal(parseStoredTracks([null]), null);
  // the 100-track cap is enforced here as well as by a CHECK constraint
  const many = Array.from({ length: 101 }, () => ({ v: "dHU8B76kR_s", t: "T", a: "A" }));
  assert.equal(parseStoredTracks(many), null);
  // long strings are truncated rather than rejected
  const long = parseStoredTracks([{ v: "dHU8B76kR_s", t: "x".repeat(500), a: "y".repeat(500) }]);
  assert.equal(long?.[0].t.length, 200);
  assert.equal(long?.[0].a.length, 120);
});

test("parseListId reads YouTube and YouTube Music playlist links", () => {
  const list = "PLFgquLnL59alW3xmYiWRaoz0oM3H17Lth";
  assert.equal(parseListId(`https://www.youtube.com/playlist?list=${list}`), list);
  assert.equal(parseListId(`https://music.youtube.com/playlist?list=${list}`), list);
  assert.equal(parseListId(`https://m.youtube.com/playlist?list=${list}`), list);
  assert.equal(parseListId(`https://www.youtube.com/watch?v=dHU8B76kR_s&list=${list}`), list);
  // YouTube Music album lists use their own prefix
  const album = "OLAK5uy_kBGpHkNPmQm7bBpEXAMPLEIDvalue";
  assert.equal(parseListId(`https://music.youtube.com/playlist?list=${album}`), album);
});

test("parseListId refuses private lists and other hosts", () => {
  // personal lists resolve for their owner and nobody else
  assert.equal(parseListId("https://www.youtube.com/playlist?list=LM"), null);
  assert.equal(parseListId("https://www.youtube.com/playlist?list=WL"), null);
  // same SSRF guard as videos
  assert.equal(parseListId("https://evil.example.com/playlist?list=PLFgquLnL59alW3xm"), null);
  assert.equal(parseListId("https://www.youtube.com/playlist"), null);
  // a bare id is never accepted: an 11-char video id would match the pattern
  assert.equal(parseListId("PLFgquLnL59alW3xmYiWRaoz0oM3H17Lth"), null);
});

test("classifyLink prefers the video in a watch-inside-playlist url", () => {
  const list = "PLFgquLnL59alW3xmYiWRaoz0oM3H17Lth";
  assert.deepEqual(classifyLink(`https://www.youtube.com/watch?v=dHU8B76kR_s&list=${list}`), {
    kind: "video",
    id: "dHU8B76kR_s",
  });
  assert.deepEqual(classifyLink(`https://www.youtube.com/playlist?list=${list}`), {
    kind: "list",
    id: list,
  });
  assert.deepEqual(classifyLink("dHU8B76kR_s"), { kind: "video", id: "dHU8B76kR_s" });
  assert.equal(classifyLink("https://example.com"), null);
});

test("parseSpotifyTrack reads song links and uris", () => {
  const id = "4cOdK2wGLETKBW3PvgPWqT";
  assert.equal(parseSpotifyTrack(`https://open.spotify.com/track/${id}`), id);
  assert.equal(parseSpotifyTrack(`https://open.spotify.com/track/${id}?si=abc123`), id);
  assert.equal(parseSpotifyTrack(`https://open.spotify.com/intl-de/track/${id}`), id);
  assert.equal(parseSpotifyTrack(`  spotify:track:${id} `), id);
  assert.deepEqual(classifyLink(`https://open.spotify.com/track/${id}`), { kind: "spotify", id });
});

test("parseSpotifyTrack refuses playlists, albums, short links and lookalikes", () => {
  const id = "4cOdK2wGLETKBW3PvgPWqT";
  assert.equal(parseSpotifyTrack(`https://open.spotify.com/playlist/${id}`), null);
  assert.equal(parseSpotifyTrack(`https://open.spotify.com/album/${id}`), null);
  assert.equal(parseSpotifyTrack("https://spotify.link/AbCdEf"), null);
  assert.equal(parseSpotifyTrack(`http://open.spotify.com/track/${id}`), null);
  assert.equal(parseSpotifyTrack(`https://open.spotify.com.evil.test/track/${id}`), null);
  assert.equal(parseSpotifyTrack(`https://open.spotify.com/track/${id}/extra`), null);
  assert.equal(parseSpotifyTrack("https://open.spotify.com/track/short"), null);
  assert.equal(classifyLink(`https://open.spotify.com/playlist/${id}`), null);
});

const clip = { v: "dHU8B76kR_s", t: "T", a: "A" };
const cueOf = (extra: Record<string, unknown>) => parseStoredTracks([{ ...clip, ...extra }]);

test("parseStoredTracks keeps a valid hook cue", () => {
  assert.deepEqual(cueOf({ s: 72, e: 112 }), [{ ...clip, s: 72, e: 112 }]);
  assert.deepEqual(cueOf({ s: 0, e: 30 }), [{ ...clip, s: 0, e: 30 }]);
  assert.deepEqual(cueOf({ s: 1, e: CUE_MAX }), [{ ...clip, s: 1, e: CUE_MAX }]);
});

test("parseStoredTracks accepts a start with no end, and an end with no start", () => {
  assert.deepEqual(cueOf({ s: 72 }), [{ ...clip, s: 72 }]);
  assert.deepEqual(cueOf({ e: 40 }), [{ ...clip, e: 40 }]);
  // null is JSON's way of saying absent
  assert.deepEqual(cueOf({ s: null, e: null }), [clip]);
});

test("parseStoredTracks drops a bad cue but keeps the track", () => {
  for (const bad of [
    { s: 112, e: 72 }, // reversed
    { s: 72, e: 72 }, // empty window
    { e: 0 }, // ends where it starts
    { s: -1, e: 30 }, // negative
    { s: 1.5, e: 30 }, // float
    { s: 10, e: 30.5 },
    { s: 10, e: CUE_MAX + 1 }, // huge
    { s: 1e9 },
    { s: "72", e: "112" }, // strings are not seconds
    { s: NaN, e: 30 },
    { s: 10, e: Infinity },
  ]) {
    assert.deepEqual(cueOf(bad), [clip], JSON.stringify(bad));
  }
  // a good first track is not harmed by a bad cue on the second
  const two = parseStoredTracks([
    { ...clip, s: 5, e: 50 },
    { ...clip, s: 50, e: 5 },
  ]);
  assert.deepEqual(two, [{ ...clip, s: 5, e: 50 }, clip]);
});

test("a track with no cue stays exactly as it was", () => {
  assert.deepEqual(cueOf({}), [clip]);
  assert.ok(!("s" in cueOf({})![0]) && !("e" in cueOf({})![0]));
});

test("cues survive the stored <-> playable round trip", () => {
  const stored = { ...clip, s: 72, e: 112 };
  assert.deepEqual(toTrack(stored), { yt: clip.v, title: "T", artist: "A", start: 72, end: 112 });
  assert.deepEqual(fromTrack(toTrack(stored)), stored);
  // no cue, no keys: the curated shape must not grow undefined fields
  assert.deepEqual(toTrack(clip), { yt: clip.v, title: "T", artist: "A" });
  assert.deepEqual(fromTrack(toTrack(clip)), clip);
  assert.deepEqual(toTrack({ ...clip, s: 9 }), { yt: clip.v, title: "T", artist: "A", start: 9 });
});

test("withCue replaces or clears a cue", () => {
  const cued = { ...clip, s: 72, e: 112 };
  assert.deepEqual(withCue(cued, { s: 5 }), { ...clip, s: 5 });
  assert.deepEqual(withCue(cued, {}), clip);
  assert.deepEqual(withCue(clip, { s: 1, e: 2 }), { ...clip, s: 1, e: 2 });
});

test("cueProblem names what is wrong", () => {
  assert.equal(cueProblem(undefined, undefined), null);
  assert.equal(cueProblem(0, 1), null);
  assert.match(cueProblem(-1, 10)!, /Start/);
  assert.match(cueProblem(1, 1.2)!, /End is not/);
  assert.match(cueProblem(10, 5)!, /after start/);
  assert.match(cueProblem(undefined, 0)!, /after start/);
});
