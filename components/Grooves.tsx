/** Groove lines: concentric record-groove arcs, one accent line per drawing.
 *  The accent arc is the hook. Used for empty and error states, never behind
 *  text and never as wallpaper. Strokes stay 1.25px at any size. */
const RADII = [16, 28, 40, 52, 64, 76] as const;
const HOOK = 40;

export function Grooves({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 84" fill="none" aria-hidden="true" className={className}>
      {RADII.map((r) => (
        <path
          key={r}
          d={`M${80 - r} 84A${r} ${r} 0 0 1 ${80 + r} 84`}
          strokeWidth={1.25}
          vectorEffect="non-scaling-stroke"
          className={r === HOOK ? "stroke-accent-strong" : "stroke-control"}
        />
      ))}
    </svg>
  );
}
