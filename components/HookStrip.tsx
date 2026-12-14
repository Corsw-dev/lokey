import { fmt } from "@/lib/player";

type Props = {
  /** Hook window, in seconds. */
  start: number;
  end: number;
  /** Track length, in seconds. Renders nothing until it is known. */
  duration: number;
  /** The window was found by the auto-pick, not set by hand: a small "auto" tag. */
  auto?: boolean;
};

/** The hook strip: a track timeline with the hook window in accent and mono
 *  timecodes under it. It is a picture of data, so it carries a text
 *  alternative ("Hook 1:12 to 1:52 of 3:48"). No waveform: we have no audio
 *  data, and a drawn one would be invented. */
export function HookStrip({ start, end, duration, auto = false }: Props) {
  if (!Number.isFinite(duration) || duration <= 0) return null;

  const from = Math.min(Math.max(start, 0), duration);
  const to = Math.min(Math.max(end, from), duration);
  const left = (from / duration) * 100;
  const width = ((to - from) / duration) * 100;

  return (
    <figure className="m-0">
      <div
        role="img"
        aria-label={`${auto ? "Auto hook" : "Hook"} ${fmt(from)} to ${fmt(to)} of ${fmt(duration)}`}
        className="h-1.5 overflow-hidden rounded-full bg-hairline"
      >
        <span
          className="block h-full rounded-full bg-secondary-strong"
          style={{ marginLeft: `${left}%`, width: `${width}%`, minWidth: 4 }}
        />
      </div>
      <figcaption aria-hidden="true" className="num mt-1 flex justify-between text-caption">
        <span className="text-secondary-strong">
          {fmt(from)}–{fmt(to)}
          {auto && <span className="ml-1.5 text-ink-3">auto</span>}
        </span>
        <span className="text-ink-3">{fmt(duration)}</span>
      </figcaption>
    </figure>
  );
}
