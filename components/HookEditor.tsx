"use client";

import { useState } from "react";
import { ChevronDown, CircleAlert } from "lucide-react";
import { cueProblem, type StoredTrack } from "@/lib/playlists";
import { fmt, fmtWindow, parseClock } from "@/lib/player";
import { usePlayhead } from "@/lib/playhead";
import { Pill } from "./Pill";

type Cue = { s?: number; e?: number };

const show = (n: number | undefined) => (n === undefined ? "" : fmt(n));

/** One track's hook, edited by hand: a start and an end as m:ss.
 *
 *  Collapsed it is one line that says what the window is: "Hook 1:12 to 1:52"
 *  in accent when one is set, a quiet "Full song" when not. "Set … to now"
 *  appears only when this track is the one the player has loaded; for any other
 *  row there is no playhead to take, so it is typed entry only.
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
    <details className="group w-full">
      <summary
        className={`inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm [&::-webkit-details-marker]:hidden ${
          range ? "text-accent" : "text-fg-3 hover:text-fg"
        }`}
      >
        <span>Hook</span>
        <span className="display text-time">{range ?? "Full song"}</span>
        <ChevronDown size={14} strokeWidth={2} aria-hidden="true" className="transition-transform group-open:rotate-180" />
      </summary>

      <div className="flex flex-wrap items-end gap-2 pb-1 pt-2">
        <label className="flex w-28 flex-col gap-1 text-xs text-fg-2">
          Start
          <input
            value={start}
            onChange={(ev) => edit(ev.target.value, end)}
            autoComplete="off"
            placeholder="0:00"
            aria-invalid={problem !== null}
            className="input"
          />
        </label>
        <label className="flex w-28 flex-col gap-1 text-xs text-fg-2">
          End
          <input
            value={end}
            onChange={(ev) => edit(start, ev.target.value)}
            autoComplete="off"
            placeholder="to the end"
            aria-invalid={problem !== null}
            className="input"
          />
        </label>
        {live && (
          <>
            <Pill variant="outline" onClick={() => edit(now(), end)}>
              Set start to now
            </Pill>
            <Pill variant="outline" onClick={() => edit(start, now())}>
              Set end to now
            </Pill>
          </>
        )}
        {(start !== "" || end !== "") && (
          <Pill variant="outline" onClick={() => edit("", "")}>
            Clear
          </Pill>
        )}
      </div>

      <p role="status" aria-live="polite" className="flex min-h-5 items-start gap-1.5 pb-1 pt-1.5 text-xs text-fg">
        {problem && (
          <>
            <CircleAlert size={14} strokeWidth={1.75} aria-hidden="true" className="mt-px shrink-0" />
            {problem}
          </>
        )}
      </p>
    </details>
  );
}
