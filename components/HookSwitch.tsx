"use client";

import { Check } from "lucide-react";
import { hasCue, type Cue } from "@/lib/player";
import { setHook, useHook } from "@/lib/useHook";

/** Hooks on: tracks with a cue play only their hook. Off: whole songs.
 *  Renders nothing when no track in the list has a cue, so rooms without hooks
 *  (all of the curated ones) never see it.
 *
 *  A filter chip: pill, 28px to the eye and 44px to the finger, `aria-pressed`.
 *  On is green (a check, green wash and text), because it is playback state;
 *  off is the plain neutral chip. It sits in the dock beside the theme control. */
export function HookSwitch({ tracks }: { tracks: Cue[] }) {
  const on = useHook();
  if (!tracks.some(hasCue)) return null;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => setHook(!on)}
      title="Play only each track's hook"
      className="chip"
    >
      {on && <Check size={14} strokeWidth={2} aria-hidden="true" />}
      Hooks
    </button>
  );
}
