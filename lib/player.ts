/** mm:ss. Anything unknown or nonsense renders as a dash-clock, not NaN. */
export function fmt(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "–:––";
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** A hook: where to start and where to cut, in whole seconds. Either may be
 *  absent. `Track` carries one, so a `Track` passes as a `Cue` as it is. */
export type Cue = { start?: number; end?: number };

export function hasCue(cue: Cue): boolean {
  return cue.start !== undefined || cue.end !== undefined;
}

/** The stretch of the video that plays, in the video's own seconds.
 *
 *  Hooks off or no cue is the whole video. Otherwise `end` is clamped to the
 *  duration and `start` is kept a second below `end`, so a stale cue on a
 *  re-uploaded, shorter video degrades to its last second rather than
 *  breaking. `end` is 0 while the duration is still unknown and the cue has
 *  none of its own — callers treat `end <= start` as "length not known yet". */
export function playWindow(
  cue: Cue,
  hook: boolean,
  duration: number,
): { start: number; end: number; cued: boolean } {
  const known = Number.isFinite(duration) && duration > 0;
  if (!hook || !hasCue(cue)) return { start: 0, end: known ? duration : 0, cued: false };

  const end = Math.min(cue.end ?? Infinity, known ? duration : Infinity);
  if (!Number.isFinite(end)) return { start: cue.start ?? 0, end: 0, cued: true };
  return { start: Math.max(0, Math.min(cue.start ?? 0, end - 1)), end, cued: true };
}

/** The hook as the UI draws it: the window that is really playing, in the
 *  video's own seconds, and whether a person set it (`auto: false`) or auto-pick
 *  did. Null when hooks are off, there is no cue, or the end is not known yet
 *  (a start with no end, before the duration has loaded). */
export function activeCue(
  cue: Cue,
  hook: boolean,
  duration: number,
  auto: boolean,
): { start: number; end: number; auto: boolean } | null {
  const w = playWindow(cue, hook, duration);
  return w.cued && w.end > w.start ? { start: w.start, end: w.end, auto } : null;
}

/** "1:12" or "72" to seconds. Null for anything else: no fractions, no signs,
 *  no "1:5" (is that 1:05 or 1:50?), no seconds field past 59. */
export function parseClock(text: string): number | null {
  const m = /^(?:(\d+):([0-5]\d)|(\d+))$/.exec(text.trim());
  if (!m) return null;
  const n = m[3] !== undefined ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
  return Number.isSafeInteger(n) ? n : null;
}

/** "1:12 to 1:52" for the editor, or null when there is no cue. */
export function fmtWindow(cue: Cue): string | null {
  if (!hasCue(cue)) return null;
  return `${fmt(cue.start ?? 0)} to ${cue.end === undefined ? "end" : fmt(cue.end)}`;
}

/** Wrap an index by `dir` steps. Empty list stays at 0 instead of going NaN. */
export function step(index: number, length: number, dir: number): number {
  if (length <= 0) return 0;
  return (((index + dir) % length) + length) % length;
}

/** Bracketed asides worth deleting: "[Official Video]", "[chill lofi beats]". */
const BRACKET_NOISE =
  /\b(?:lo-?fi|hip.?hop|jazz.?hop|chill.?hop|chill|beats|mix|study|sleep|relax|instrumental|ambient|no copyright|free|type beat|playlist|official|lyric|audio|visuali[sz]er|hd|4k|full)\b/i;

/** Trailing " - …" tails worth deleting. Deliberately narrower than the bracket
 *  list: a bare "Free" or "Focus" is a song title, not noise. */
const TAIL_NOISE =
  /\b(?:lo-?fi|hip.?hop|jazz.?hop|chill.?hop|beats to|chill beats|study|relax|sleep|homework|instrumental|playlist|type beat|ambient|concentration|background music)\b/i;

/** YouTube titles come dressed for YouTube, and lofi mixes come dressed for the
 *  algorithm. Undress them without eating the song. */
export function cleanTitle(title: string): string {
  // Bracketed asides, anywhere — but only the noisy ones. "(Don't Ever Wonder)"
  // and "(feat. …)" are part of the song.
  let out = title.replace(/\s*[([][^)\]]*[)\]]/g, (m) => (BRACKET_NOISE.test(m) ? "" : m));
  out = out.replace(/\s*[|-]\s*(?:official\s+)?(?:music\s+)?video\s*$/i, "");

  // Then peel noisy trailing segments, one at a time: "Rainy day • lofi ambient
  // music | chill beats to relax to" is three of them stacked. The separator has
  // to be surrounded by spaces, or "Lo-Fi" reads as its own segment.
  for (let i = 0; i < 4; i++) {
    const next = out.replace(/\s+[|•·–—-]{1,2}\s+[^|•·–—]*$/, (m) => (TAIL_NOISE.test(m) ? "" : m));
    if (next === out) break;
    out = next;
  }

  return out.replace(/\s{2,}/g, " ").trim();
}

/** What actually goes on screen: the hand-written label if a track has one,
 *  otherwise the cleaned-up YouTube title. */
export function displayTitle(track: { title: string; label?: string }): string {
  return track.label ?? cleanTitle(track.title);
}

/** Who goes under the title: the hand-written name if there is one, otherwise
 *  the channel with its suffix filed off. */
export function displayArtist(track: { artist: string; by?: string }): string {
  return track.by ?? cleanArtist(track.artist);
}

/** "SZAVEVO" is a channel, not an artist. */
export function cleanArtist(artist: string): string {
  return artist.replace(/\s*VEVO$/i, "").replace(/\s*-\s*Topic$/i, "").trim();
}
