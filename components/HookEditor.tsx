"use client";

import { useState } from "react";
import { cueProblem, type StoredTrack } from "@/lib/playlists";
import { fmt, fmtWindow, parseClock } from "@/lib/player";
import { usePlayhead } from "@/lib/playhead";

type Cue = { s?: number; e?: number };

const box = "min-h-11 rounded-lg border border-current/30 bg-transparent px-3 text-base";
const btn =
  "min-h-11 rounded-full border border-current/30 px-4 font-mono text-[10px] uppercase tracking-[0.2em] transition-opacity hover:opacity-70 disabled:opacity-40";

const show = (n: number | undefined) => (n === undefined ? "" : fmt(n));

/** One track's hook, edited by hand: a start and an end as m:ss. Collapsed it
 *  is a single line that says what the window is. "Set … to now" appears only
 *  when this track is the one the player above has loaded; for any other row
 *  there is no playhead to take, so it is typed entry only.
 *
 *  Nothing reaches `onChange` until both boxes parse and pass the same rule the
 *  API applies (`cueProblem`), so the list never holds a cue the server would
 *  throw away. The message says why, and the boxes keep what was typed. */
export function HookEditor({ track, onChange }: { track: StoredTrack; onChange: (cue: Cue) => void }) {
  const head = usePlayhead();
  const live = head?.videoId === track.v ? head : null;

  const [start, setStart] = useState(show(track.s));
  const [end, setEnd] = useState(show(track.e));
  const [problem, setProblem] = useState<string | null>(null);

  function edit(nextStart: string, nextEnd: string) {
    setStart(nextStart);
    setEnd(nextEnd);
    const s = nextStart.trim() === "" ? undefined : parseClock(nextStart);
    const e = nextEnd.trim() === "" ? undefined : parseClock(nextEnd);
    if (s === null) return setProblem("Start: type it as m:ss, like 1:12.");
    if (e === null) return setProblem("End: type it as m:ss, like 1:52.");
    const bad = cueProblem(s, e);
    setProblem(bad);
    if (!bad) onChange({ ...(s !== undefined && { s }), ...(e !== undefined && { e }) });
  }

  const now = () => fmt(Math.floor(live?.now() ?? 0));
  const range = fmtWindow({ start: track.s, end: track.e });

  return (
    <details className="w-full">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 font-mono text-[10px] uppercase tracking-[0.2em] opacity-60 hover:opacity-100 [&::-webkit-details-marker]:hidden">
        Hook
        <span className="tabular-nums normal-case tracking-normal">{range ?? "full song"}</span>
      </summary>

      <div className="flex flex-wrap items-end gap-3 pb-3">
        <label className="flex flex-col gap-1 font-mono text-[10px] uppercase tracking-[0.2em]">
          Start
          <input
            value={start}
            onChange={(ev) => edit(ev.target.value, end)}
            autoComplete="off"
            placeholder="0:00"
            aria-invalid={problem !== null}
            className={`${box} w-24 normal-case tracking-normal tabular-nums`}
          />
        </label>
        <label className="flex flex-col gap-1 font-mono text-[10px] uppercase tracking-[0.2em]">
          End
          <input
            value={end}
            onChange={(ev) => edit(start, ev.target.value)}
            autoComplete="off"
            placeholder="to the end"
            aria-invalid={problem !== null}
            className={`${box} w-24 normal-case tracking-normal tabular-nums`}
          />
        </label>
        {live && (
          <>
            <button type="button" className={btn} onClick={() => edit(now(), end)}>
              Set start to now
            </button>
            <button type="button" className={btn} onClick={() => edit(start, now())}>
              Set end to now
            </button>
          </>
        )}
        {(start !== "" || end !== "") && (
          <button type="button" className={btn} onClick={() => edit("", "")}>
            Clear
          </button>
        )}
      </div>

      <p role="status" aria-live="polite" className="min-h-4 pb-2 text-xs">
        {problem}
      </p>
    </details>
  );
}
