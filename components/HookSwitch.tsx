"use client";

import { useId } from "react";
import { setHook, useHook } from "@/lib/useHook";
import { pillClass } from "./Pill";

/** The Hooks switch: on, songs start at their best part; off, whole songs.
 *  The state lives in `lib/useHook.ts` (localStorage), so every instance on a
 *  page agrees and nothing is passed down.
 *
 *  `pill` is the button for the top bar: an outline pill, accent edge and wash
 *  while on (`aria-pressed`). `toggle` is the picker footer's version: the
 *  switch plus its one line, named "Hooks" with the line as its description.
 *  Both are 44px to the finger. */
export function HookSwitch({
  variant = "pill",
  className = "",
}: {
  variant?: "pill" | "toggle";
  className?: string;
}) {
  const on = useHook();
  const lineId = useId();

  if (variant === "toggle") {
    // The name stays "Hooks" and the line stays the same: the state is only in
    // `aria-checked` (and the knob), so a screen reader says it once.
    return (
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Hooks"
        aria-describedby={lineId}
        onClick={() => setHook(!on)}
        className={`flex min-h-11 items-center gap-3 text-left text-sm text-fg-2 ${className}`}
      >
        <span className="toggle" data-on={on} aria-hidden="true" />
        <span>
          Hooks: <span id={lineId}>songs start at their best part</span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => setHook(!on)}
      title="Start each song at its best part"
      className={pillClass("outline", `px-4 ${className}`)}
    >
      Hooks
    </button>
  );
}
