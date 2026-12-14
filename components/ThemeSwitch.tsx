"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { THEME_KEY, type ThemeChoice } from "@/lib/theme";

const OPTIONS = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "dark", label: "Night", Icon: Moon },
  { value: "light", label: "Day", Icon: Sun },
] as const satisfies readonly { value: ThemeChoice; label: string; Icon: typeof Sun }[];

function read(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "dark" || v === "light" ? v : "system";
  } catch {
    return "system"; // storage blocked: the system setting still applies
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("lokey-theme", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("lokey-theme", onChange);
  };
}

/** System / Night / Day. Three options, so a segmented control: a well track
 *  with a surface thumb, 32px to the eye and 44px to the finger. It stores the
 *  choice and fires `lokey-theme`; the inline script in layout.tsx owns the
 *  actual class on <html>, so the first paint and this control cannot disagree.
 *  Native radios give the group its arrow-key behaviour for free. */
export function ThemeSwitch({ name = "theme" }: { name?: string }) {
  const choice = useSyncExternalStore(subscribe, read, () => "system" as ThemeChoice);

  function pick(next: ThemeChoice) {
    try {
      if (next === "system") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, next);
    } catch {
      /* storage blocked: nothing to remember it with */
    }
    window.dispatchEvent(new Event("lokey-theme"));
  }

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="sr-only">Theme</legend>
      <div className="inline-flex rounded-control border border-hairline bg-well p-0.5">
        {OPTIONS.map(({ value, label, Icon }) => (
          <label key={value} className="relative cursor-pointer">
            <input
              type="radio"
              name={name}
              value={value}
              checked={choice === value}
              onChange={() => pick(value)}
              className="peer sr-only"
            />
            <span className="flex h-7 items-center gap-1.5 rounded-control px-2.5 text-label text-ink-2 transition-colors before:absolute before:-inset-y-2 before:inset-x-0 before:content-[''] peer-checked:bg-surface peer-checked:text-ink-1 peer-checked:shadow-1 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-focus">
              <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
