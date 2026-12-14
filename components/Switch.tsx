"use client";

/** A real switch for a setting that takes effect at once ("Show in Global").
 *  The whole row is the label and the target (44px). A native checkbox with
 *  `role="switch"` underneath, so Space toggles it and screen readers say "on"
 *  or "off". On is the secondary green (the "on" side of a switch), with an
 *  edge in the strong green so it holds on a light surface. */
export function Switch({
  checked,
  onChange,
  label,
  help,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  /** One line under the label saying what it does. */
  help?: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start justify-between gap-4 py-2">
      <span className="min-w-0">
        <span className="block text-body-sm font-medium text-ink-1">{label}</span>
        {help && <span className="block text-caption text-ink-2">{help}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="h-5 w-9 rounded-full border border-control bg-well transition-colors peer-checked:border-secondary-strong peer-checked:bg-secondary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-focus"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0.5 top-0.5 size-4 rounded-full bg-ink-2 transition-transform peer-checked:translate-x-4 peer-checked:bg-on-secondary"
        />
      </span>
    </label>
  );
}
