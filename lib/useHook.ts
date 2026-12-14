"use client";

import { useSyncExternalStore } from "react";

/** The "hooks on" switch, kept in localStorage and read the way
 *  `savedPlaylists.ts` reads its list: an external store, so there is no
 *  render-then-correct flash and two open tabs agree. On by default — the
 *  whole point of a hook is that you hear it unless you ask for the full song.
 *  The snapshot is a boolean, so it is stable by construction. */
const KEY = "lokey:hooks";
const listeners = new Set<() => void>();

// Where the choice lives when storage is blocked (private mode), so the switch
// still flips for the rest of the visit.
let fallback = true;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getSnapshot(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return fallback;
  }
}

// The server has no localStorage, so it renders the default and the client
// agrees on first paint.
const getServerSnapshot = () => true;

export function setHook(on: boolean) {
  fallback = on;
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* storage blocked: `fallback` carries it */
  }
  // `storage` only fires in *other* tabs, so this tab is told directly.
  for (const listener of listeners) listener();
}

/** The switch right now, read from storage. For effects: `useHook()` answers
 *  `true` during hydration whatever is stored, and an effect that runs on that
 *  first commit would act on it. */
export const readHook = getSnapshot;

export function useHook(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
