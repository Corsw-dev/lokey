"use client";

import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { fmt } from "@/lib/player";
import { HookStrip } from "./HookStrip";

type SeekProps = {
  elapsed: number;
  duration: number;
  onSeek: (seconds: number) => void;
  /** Unique per instance — two seek bars on one page would collide. */
  id: string;
  /** Elapsed / total under the bar. Off where a now-playing bug already shows them. */
  times?: boolean;
  /** From `lg`, elapsed and total sit either side of the bar (the dock). Below
   *  `lg` they stay hidden. */
  inlineTimes?: boolean;
  /** Hook window in seconds. When set, the hook strip sits under the bar (in the
   *  dock, below `lg` only: from `lg` the now-playing bug carries it as a chip). */
  hook?: { start: number; end: number; auto?: boolean };
};

/** A native range input over a drawn 4px track with an accent fill. The input
 *  supplies the 44px hit area, the thumb and the keyboard; the drawn track is
 *  inset by the thumb radius so the fill ends exactly under the thumb.
 *  A 3-minute single and a 4-hour set both land here, so the max comes from the
 *  player rather than anything hard-coded. */
export function Seek({ elapsed, duration, onSeek, id, times = true, inlineTimes = false, hook }: SeekProps) {
  const value = Math.min(elapsed, duration || 0);
  const pct = duration > 0 ? (value / duration) * 100 : 0;

  return (
    <div className="w-full">
      <label className="sr-only" htmlFor={id}>
        Seek within track
      </label>
      <div className="flex items-center gap-3">
        {inlineTimes && (
          <span className="num w-10 shrink-0 text-right text-caption text-ink-3 max-lg:hidden">{fmt(elapsed)}</span>
        )}
        <div className="grid min-w-0 flex-1 items-center">
          <div
            aria-hidden="true"
            className="col-start-1 row-start-1 mx-2 h-1 overflow-hidden rounded-full bg-hairline"
          >
            <div className="h-full bg-secondary-strong" style={{ width: `${pct}%` }} />
          </div>
          <input
            id={id}
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            step={1}
            value={value}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-valuetext={`${fmt(value)} of ${duration ? fmt(duration) : "unknown length"}`}
            className="seek col-start-1 row-start-1"
          />
        </div>
        {inlineTimes && (
          <span className="num w-10 shrink-0 text-caption text-ink-3 max-lg:hidden">
            {duration ? fmt(duration) : "–:––"}
          </span>
        )}
      </div>
      {times && (
        <div className="num flex justify-between text-caption text-ink-3">
          <span>{fmt(elapsed)}</span>
          <span>{duration ? fmt(duration) : "–:––"}</span>
        </div>
      )}
      {hook && (
        <div className={inlineTimes ? "mt-1 lg:hidden" : "mt-2"}>
          <HookStrip start={hook.start} end={hook.end} duration={duration} auto={hook.auto} />
        </div>
      )}
    </div>
  );
}

type ControlsProps = {
  playing: boolean;
  ready: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToggle: () => void;
};

/** Previous, play/pause, next. Play is the one primary on the page; the other
 *  two are ghost icon buttons. Every one is 40px to the eye, 44px to the finger
 *  (the button pads its hit area), and has an accessible name, because an icon
 *  alone is not one. */
export function Controls({ playing, ready, onPrev, onNext, onToggle }: ControlsProps) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onPrev}
        aria-label="Previous track"
        title="Previous track"
        className="btn btn-ghost btn-icon"
      >
        <SkipBack size={18} strokeWidth={1.5} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onToggle}
        disabled={!ready}
        aria-label={playing ? "Pause" : "Play"}
        title={playing ? "Pause" : "Play"}
        className="btn btn-primary btn-icon"
      >
        {playing ? (
          <Pause size={18} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
        ) : (
          <Play size={18} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        onClick={onNext}
        aria-label="Next track"
        title="Next track"
        className="btn btn-ghost btn-icon"
      >
        <SkipForward size={18} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  );
}
