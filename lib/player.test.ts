// node --test
import test from "node:test";
import assert from "node:assert/strict";
import {
  fmt,
  step,
  cleanTitle,
  cleanArtist,
  displayArtist,
  displayTitle,
  hasCue,
  playWindow,
  activeCue,
  parseClock,
  fmtWindow,
} from "./player.ts";

test("fmt pads and survives garbage", () => {
  assert.equal(fmt(0), "0:00");
  assert.equal(fmt(9), "0:09");
  assert.equal(fmt(61.9), "1:01");
  assert.equal(fmt(3600), "60:00");
  assert.equal(fmt(NaN), "–:––");
  assert.equal(fmt(-1), "–:––");
});

test("step wraps both ways", () => {
  assert.equal(step(0, 5, 1), 1);
  assert.equal(step(4, 5, 1), 0);
  assert.equal(step(0, 5, -1), 4);
  assert.equal(step(0, 0, 1), 0);
});

test("cleanTitle strips YouTube dressing, keeps the song", () => {
  assert.equal(cleanTitle("SZA - Good Days (Official Video)"), "SZA - Good Days");
  assert.equal(cleanTitle("Sade - No Ordinary Love [Official Music Video]"), "Sade - No Ordinary Love");
  assert.equal(cleanTitle("Giveon - Heartbreak Anniversary (Official Audio)"), "Giveon - Heartbreak Anniversary");
  assert.equal(cleanTitle("Frank Ocean - Pink + White"), "Frank Ocean - Pink + White");
  // a bracket that is part of the title survives
  assert.equal(cleanTitle("dvsn - Too Deep (feat. Ty Dolla)"), "dvsn - Too Deep (feat. Ty Dolla)");
  assert.equal(
    cleanTitle("Maxwell - Ascension (Don't Ever Wonder) (Official 4K Video)"),
    "Maxwell - Ascension (Don't Ever Wonder)",
  );
});

test("cleanTitle peels the lofi mix tail", () => {
  assert.equal(
    cleanTitle("Rainy Days In Tokyo [Lofi Hip Hop / Jazzhop / Chillhop Mix] - Beats to chill/study/relax"),
    "Rainy Days In Tokyo",
  );
  assert.equal(cleanTitle("Rainy day • lofi ambient music | chill beats to relax/study to"), "Rainy day");
  assert.equal(cleanTitle("Sunny (no copyright) - lo-fi hip-hop/jazzhop beat"), "Sunny");
  assert.equal(cleanTitle("1 A.M Study Session 📚 [lofi hip hop]"), "1 A.M Study Session 📚");
  assert.equal(cleanTitle("midnight studying. [lofi / jazzhop / chill mix]"), "midnight studying.");
  assert.equal(
    cleanTitle("Whispers in the Fog - Relaxing Ambient Lofi Chillhop | Free Background Music"),
    "Whispers in the Fog",
  );
  assert.equal(cleanTitle("Sunny  Morning  [lo-fi hip hop mix]"), "Sunny Morning");
});

test("cleanTitle does not eat one-word song titles", () => {
  // "Free" and "Focus" are songs; the tail list must stay narrower than the
  // bracket list or these lose everything after the dash.
  assert.equal(cleanTitle("6LACK - Free [Lyric Video]"), "6LACK - Free");
  assert.equal(cleanTitle("H.E.R. - Focus (Official Video)"), "H.E.R. - Focus");
  // an unspaced hyphen is part of a word, not a separator
  assert.equal(cleanTitle('[FREE] Lo-Fi x Piano Type Beat "Midnight"'), 'Lo-Fi x Piano Type Beat "Midnight"');
  assert.equal(cleanTitle("Rain"), "Rain");
});

test("display* prefer the hand-written override", () => {
  // a DJ set title is written for search, so the label wins
  assert.equal(
    displayTitle({ title: "4 HOUR R&B MIX 2026 | Modern R&B Playlist", label: "4 Hour R&B Mix" }),
    "4 Hour R&B Mix",
  );
  // no label, so it falls through to the cleaner
  assert.equal(displayTitle({ title: "SZA - Good Days (Official Video)" }), "SZA - Good Days");
  // channel names lose punctuation the real name has
  assert.equal(displayArtist({ artist: "DAngeloVEVO", by: "D'Angelo" }), "D'Angelo");
  assert.equal(displayArtist({ artist: "SZAVEVO" }), "SZA");
});

test("cleanArtist drops channel suffixes", () => {
  assert.equal(cleanArtist("SZAVEVO"), "SZA");
  assert.equal(cleanArtist("Daniel Caesar - Topic"), "Daniel Caesar");
  assert.equal(cleanArtist("Cleo Sol"), "Cleo Sol");
});

test("playWindow is the whole video when hooks are off or there is no cue", () => {
  assert.deepEqual(playWindow({ start: 72, end: 112 }, false, 240), { start: 0, end: 240, cued: false });
  assert.deepEqual(playWindow({}, true, 240), { start: 0, end: 240, cued: false });
  // duration not known yet
  assert.deepEqual(playWindow({}, true, 0), { start: 0, end: 0, cued: false });
  assert.deepEqual(playWindow({}, true, NaN), { start: 0, end: 0, cued: false });
});

test("playWindow uses the cue and clamps it to the video", () => {
  assert.deepEqual(playWindow({ start: 72, end: 112 }, true, 240), { start: 72, end: 112, cued: true });
  // start only: plays to the end of the video
  assert.deepEqual(playWindow({ start: 72 }, true, 240), { start: 72, end: 240, cued: true });
  // end only: starts at the top
  assert.deepEqual(playWindow({ end: 40 }, true, 240), { start: 0, end: 40, cued: true });
  // end past the video is the end of the video
  assert.deepEqual(playWindow({ start: 72, end: 999 }, true, 240), { start: 72, end: 240, cued: true });
  // start past the video stays a second inside it
  assert.deepEqual(playWindow({ start: 500 }, true, 240), { start: 239, end: 240, cued: true });
  assert.deepEqual(playWindow({ start: 500, end: 600 }, true, 240), { start: 239, end: 240, cued: true });
  // never negative, even on a one-second video
  assert.deepEqual(playWindow({ start: 5 }, true, 1), { start: 0, end: 1, cued: true });
});

test("playWindow before the duration is known trusts the cue", () => {
  assert.deepEqual(playWindow({ start: 72, end: 112 }, true, 0), { start: 72, end: 112, cued: true });
  assert.deepEqual(playWindow({ end: 40 }, true, 0), { start: 0, end: 40, cued: true });
  // open-ended: length unknown, so end stays 0 and callers read that as unknown
  assert.deepEqual(playWindow({ start: 72 }, true, 0), { start: 72, end: 0, cued: true });
});

test("hasCue is true for either half", () => {
  assert.equal(hasCue({}), false);
  assert.equal(hasCue({ start: 0 }), true);
  assert.equal(hasCue({ end: 30 }), true);
});

test("parseClock reads m:ss and plain seconds", () => {
  assert.equal(parseClock("1:12"), 72);
  assert.equal(parseClock("0:05"), 5);
  assert.equal(parseClock("72"), 72);
  assert.equal(parseClock("  1:12  "), 72);
  assert.equal(parseClock("0"), 0);
  // a long set: minutes just keep counting, and fmt prints them back the same way
  assert.equal(parseClock("83:45"), 5025);
  assert.equal(parseClock(fmt(5025)), 5025);
});

test("parseClock rejects junk", () => {
  for (const bad of ["", " ", "abc", "1:2", "1:60", "1:72", "-5", "1.5", "1:12.5", "1:12:30", ":30", "1:", "1e3", "٣", "9".repeat(400)]) {
    assert.equal(parseClock(bad), null, JSON.stringify(bad));
  }
});

test("fmtWindow reads as a range", () => {
  assert.equal(fmtWindow({ start: 72, end: 112 }), "1:12 to 1:52");
  assert.equal(fmtWindow({ start: 72 }), "1:12 to end");
  assert.equal(fmtWindow({ end: 112 }), "0:00 to 1:52");
  assert.equal(fmtWindow({}), null);
});

test("activeCue is the playing window, tagged hand-set or auto", () => {
  assert.deepEqual(activeCue({ start: 72, end: 112 }, true, 240, false), { start: 72, end: 112, auto: false });
  assert.deepEqual(activeCue({ start: 37, end: 84 }, true, 240, true), { start: 37, end: 84, auto: true });
  // clamped to the video, like the seek bar
  assert.deepEqual(activeCue({ start: 72, end: 999 }, true, 240, false), { start: 72, end: 240, auto: false });
  assert.deepEqual(activeCue({ end: 40 }, true, 240, false), { start: 0, end: 40, auto: false });
});

test("activeCue is null with hooks off, no cue, or an end that is not known yet", () => {
  assert.equal(activeCue({ start: 72, end: 112 }, false, 240, false), null);
  assert.equal(activeCue({}, true, 240, false), null);
  assert.equal(activeCue({}, true, 240, true), null);
  assert.equal(activeCue({ start: 72 }, true, 0, false), null, "open-ended cue before the duration loads");
  assert.deepEqual(activeCue({ start: 72 }, true, 240, false), { start: 72, end: 240, auto: false });
});
