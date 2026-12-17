"use client";

/** A real switch for a setting that takes effect at once ("Show in Global").
 *  The whole row is the label and the target (44px). A native checkbox with
 *  `role="switch"` underneath, so Space toggles it and screen readers say "on"
 *  or "off"; the drawn track is the `toggle` of globals.css. The focus ring is
 *  drawn round the row, because the checkbox itself is invisible. */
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
    <label className="flex min-h-11 cursor-pointer items-start justify-between gap-4 rounded-sm py-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-fg">{label}</span>
        {help && <span className="block text-xs text-fg-3">{help}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only"
        />
        <span aria-hidden="true" className="toggle" data-on={checked} />
      </span>
    </label>
  );
}
