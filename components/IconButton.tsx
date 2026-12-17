import type { ButtonHTMLAttributes } from "react";

/** A square 44px button that holds one icon (remove, copy). The label is both
 *  the accessible name and the tooltip, because an icon alone is not a name. */
export function IconButton({
  label,
  className = "",
  type = "button",
  children,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-fg-2 transition-colors hover:bg-line-soft hover:text-fg ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
