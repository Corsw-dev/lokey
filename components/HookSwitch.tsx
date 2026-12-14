"use client";

import { hasCue, type Cue } from "@/lib/player";
import { setHook, useHook } from "@/lib/useHook";

/** Hooks on: tracks with a cue play only their hook. Off: whole songs.
 *  Renders nothing when no track in the list has a cue, so rooms without hooks
 *  (all of the curated ones) never see it.
 *
 *  Neutral on purpose: it borrows the page's text colour, so it follows
 *  whatever the theme does around it. 44px tall, the touch minimum. */
export function HookSwitch({ tracks }: { tracks: Cue[] }) {
  const on = useHook();
  if (!tracks.some(hasCue)) return null;
  return (
    <div className="mt-2 flex justify-center">
      <button
        type="button"
        aria-pressed={on}
        onClick={() => setHook(!on)}
        className={`min-h-11 min-w-11 rounded-full border px-4 font-mono text-[10px] uppercase tracking-[0.2em] transition-opacity ${
          on ? "border-current" : "border-current/30 opacity-60 hover:opacity-100"
        }`}
      >
        Hooks <span aria-hidden="true">{on ? "on" : "off"}</span>
      </button>
    </div>
  );
}
