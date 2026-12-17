"use client";

import { useMemo, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { fmt } from "@/lib/player";
import {
  BAR_COUNT,
  barStates,
  flagPercents,
  playheadPercent,
  seekFromKey,
  seekFromPointer,
  seededBars,
  stripOwnsKey,
  toBars,
} from "@/lib/heat";
import type { BarState, HookWindow } from "@/lib/heat";

const TONE: Record<BarState, string> = {
  off: "bg-bar-off",
  on: "bg-bar-on",
  played: "bg-accent",
};

type Props = {
  /** Seeds the decorative pattern, and keys the bars to the song. */
  videoId: string;
  /** The replay heat of this song (up to 100 numbers 0..1), or null. */
  heat: number[] | null;
  /** The hook window in the video's own seconds. null = the whole song plays
   *  (hooks off, no hook, Play full): every bar counts and there are no flags. */
  hook: HookWindow | null;
  /** The live video's playhead and length, in the video's own seconds. */
  elapsed: number;
  duration: number;
  /** Absolute seconds in the video, anywhere on the whole song. The engine does
   *  NOT keep it inside the hook: the caller does (`clampSeek`). */
  onSeek: (seconds: number) => void;
};

/** The timeline: 88 bars, each as tall as its slice of the song is replayed, IN
 *  and OUT flags at the hook window's edges, a playhead, and the times beneath.
 *
 *  The bars are DECORATIVE whenever `heat` is null (a set over 15 minutes, no
 *  replay data, the request failed): the seeded pattern says nothing about the
 *  song. The bars are aria-hidden either way; what a screen reader gets is the
 *  slider, with its position as text.
 *
 *  Pointer: press, drag, release. The playhead follows the pointer while it is
 *  down and the seek happens once, on release, so a drag does not ask YouTube to
 *  seek 60 times a second. Keyboard (the strip is focusable): Left and Right
 *  move 5 s, Home and End jump. Those keys never reach the page's own handler,
 *  which would otherwise take Left and Right as previous and next track. */
export function BarStrip({ videoId, heat, hook, elapsed, duration, onSeek }: Props) {
  // Seconds under the pointer while it is down; null otherwise.
  const [drag, setDrag] = useState<number | null>(null);

  const heights = useMemo(() => {
    const real = heat ? toBars(heat, BAR_COUNT) : [];
    return real.length === BAR_COUNT ? real : seededBars(videoId, BAR_COUNT);
  }, [heat, videoId]);

  const shown = drag ?? elapsed;
  const states = barStates(BAR_COUNT, hook, shown, duration);
  const flags = flagPercents(hook, duration);
  const ready = Number.isFinite(duration) && duration > 0;

  const secondsAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return seekFromPointer(e.clientX - box.left, box.width, duration);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!stripOwnsKey(e.key)) return;
    // Ours even with nothing to seek yet: the page would take Left and Right as next and previous.
    e.preventDefault();
    e.stopPropagation();
    const next = seekFromKey(e.key, elapsed, duration);
    if (next !== null) onSeek(next);
  };

  return (
    <div className="mt-10">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Seek"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={ready ? Math.round(duration) : 0}
        aria-valuenow={ready ? Math.round(Math.min(elapsed, duration)) : 0}
        aria-valuetext={ready ? `${fmt(elapsed)} of ${fmt(duration)}` : "Not loaded yet"}
        aria-disabled={!ready}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          if (!ready) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag(secondsAt(e));
        }}
        onPointerMove={(e) => {
          if (drag !== null) setDrag(secondsAt(e));
        }}
        onPointerUp={(e) => {
          if (drag === null) return;
          onSeek(secondsAt(e));
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
        className="relative h-24 cursor-pointer touch-pan-y select-none rounded-sm"
      >
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex h-[72px] items-center gap-[2px]">
          {heights.map((h, i) => (
            <i
              key={i}
              className={`block flex-1 rounded-full transition-colors duration-200 ${TONE[states[i]]}`}
              style={{ height: `${Math.round(h * 100)}%` }}
            />
          ))}
        </div>

        {flags && hook && (
          <>
            <Flag pct={flags.start} label={`IN ${fmt(hook.start)}`} side={flags.start < 14 ? "right" : "left"} />
            <Flag pct={flags.end} label={`OUT ${fmt(hook.end)}`} side={flags.end > 86 ? "left" : "right"} />
          </>
        )}

        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-0 top-3.5 w-[3px] -translate-x-px rounded-full bg-fg ${
            drag !== null ? "shadow-glow" : "shadow-playhead"
          }`}
          style={{ left: `${playheadPercent(shown, duration)}%` }}
        />
      </div>

      <div aria-hidden="true" className="display mt-2 flex justify-between text-time text-fg-2">
        <span>{fmt(shown)}</span>
        <span>{ready ? fmt(duration) : "–:––"}</span>
      </div>
    </div>
  );
}

/** A 3px accent line at one edge of the hook window, with its label above it.
 *  `side` is which side of the line the label sits on (it flips near an edge of
 *  the strip so it never runs off). */
function Flag({ pct, label, side }: { pct: number; label: string; side: "left" | "right" }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 top-[22px] border-l-[3px] border-accent"
      style={{ left: `${pct}%` }}
    >
      <span
        className={`display absolute -top-[18px] whitespace-nowrap text-time text-accent ${
          side === "left" ? "right-2" : "left-2"
        }`}
      >
        {label}
      </span>
    </span>
  );
}
