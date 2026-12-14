/** The centre wave. DECORATIVE.
 *
 *  The YouTube player is a cross-origin iframe: the page cannot read the song's
 *  audio, so nothing here reacts to the sound. The wave is driven only by
 *  play/pause and by a per-track seed that makes every song look different.
 *  Never describe it as a visualiser, and never label it as data.
 *
 *  Pure and deterministic: the same (x, t, seed, amp) always gives the same
 *  number, so it can be tested without a canvas. */

const TAU = Math.PI * 2;

const fract = (v: number) => v - Math.floor(v);

/** Stable pseudo-random in [0, 1) from a seed and a slot number. */
const rand = (seed: number, slot: number) => fract(Math.sin(seed * 78.233 + slot * 37.719) * 43758.5453);

/** A track id becomes a number in [0, 1000). Same id, same number. */
export function seedFrom(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1000;
}

/** Height of the wave at horizontal position `x` (0 to 1 across the width) and
 *  time `t` (seconds), in [-1, 1].
 *
 *  Three sines with slowly drifting phases, shaped by a seeded envelope and
 *  tapered to nothing at both ends so the line is anchored. `amp` scales the
 *  height; at 0 the line is exactly flat. */
export function waveAt(x: number, t: number, seed: number, amp: number): number {
  if (!(amp > 0)) return 0;

  const f1 = 1.2 + rand(seed, 1) * 0.8;
  const f2 = 2.6 + rand(seed, 2) * 1.4;
  const f3 = 5 + rand(seed, 3) * 2.5;

  const a = 0.55 * Math.sin(TAU * (f1 * x + 0.05 * t * (0.6 + rand(seed, 7))) + rand(seed, 4) * TAU);
  const b = 0.3 * Math.sin(TAU * (f2 * x - 0.08 * t * (0.6 + rand(seed, 8))) + rand(seed, 5) * TAU);
  const c = 0.15 * Math.sin(TAU * (f3 * x + 0.12 * t * (0.6 + rand(seed, 9))) + rand(seed, 6) * TAU);

  // Seeded envelope in [0.35, 1], itself drifting, so the swell moves along the line.
  const env = 0.675 + 0.325 * Math.sin(TAU * ((0.6 + rand(seed, 10) * 0.8) * x + 0.03 * t) + rand(seed, 11) * TAU);
  const taper = Math.sin(Math.PI * Math.min(Math.max(x, 0), 1)) ** 0.8;

  const y = (a + b + c) * env * taper * amp;
  return Math.max(-1, Math.min(1, y));
}
