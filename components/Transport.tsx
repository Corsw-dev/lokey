"use client";

import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { fmt } from "@/lib/player";
import { Pill } from "./Pill";

type SeekProps = {
  elapsed: number;
  duration: number;
  onSeek: (seconds: number) => void;
  /** Unique per instance — two seek bars on one page would collide. */
  id: string;
};

/** A native range input over a drawn 4px track with an accent fill. The input
 *  supplies the 44px hit area, the thumb and the keyboard; the drawn track is
 *  inset by the thumb radius so the fill ends exactly under the thumb. A
 *  3-minute single and a 4-hour set both land here, so the max comes from the
 *  player rather than anything hard-coded. Forecast uses it; the set screen has
 *  the bar strip instead. */
export function Seek({ elapsed, duration, onSeek, id }: SeekProps) {
  const value = Math.min(elapsed, duration || 0);
  const pct = duration > 0 ? (value / duration) * 100 : 0;

  return (
    <div className="w-full">
      <label className="sr-only" htmlFor={id}>
        Seek within track
      </label>
      <div className="grid min-w-0 items-center">
        <div aria-hidden="true" className="col-start-1 row-start-1 mx-2 h-1 overflow-hidden rounded-full bg-bar-off">
          <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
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

/** Previous, play/pause, next, as pills: play is the solid one. Every one has an
 *  accessible name, because an icon alone is not one. */
export function Controls({ playing, ready, onPrev, onNext, onToggle }: ControlsProps) {
  return (
    <div className="flex items-center gap-2">
      <Pill variant="outline" onClick={onPrev} aria-label="Previous track" title="Previous track">
        <SkipBack size={18} strokeWidth={2} aria-hidden="true" />
      </Pill>
      <Pill
        variant="solid"
        onClick={onToggle}
        disabled={!ready}
        aria-label={playing ? "Pause" : "Play"}
        title={playing ? "Pause" : "Play"}
      >
        {playing ? (
          <Pause size={18} strokeWidth={2} fill="currentColor" aria-hidden="true" />
        ) : (
          <Play size={18} strokeWidth={2} fill="currentColor" aria-hidden="true" />
        )}
      </Pill>
      <Pill variant="outline" onClick={onNext} aria-label="Next track" title="Next track">
        <SkipForward size={18} strokeWidth={2} aria-hidden="true" />
      </Pill>
    </div>
  );
}
