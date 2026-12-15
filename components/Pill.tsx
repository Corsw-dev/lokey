import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

/** The Lokey button: Anton caps, 12px radius, 44px tall (`.pill` in globals.css).
 *  solid = accent fill (the one primary action of a screen), outline = white
 *  edge, accent = accent edge. A toggle sets `aria-pressed`, which the CSS
 *  turns into the accent edge and wash. */
export type PillVariant = "solid" | "outline" | "accent";

// Whole class names on purpose: Tailwind finds classes by scanning for literal
// strings, so `pill-${variant}` would never make it into the stylesheet.
const LOOK: Record<PillVariant, string> = {
  solid: "pill pill-solid",
  outline: "pill pill-outline",
  accent: "pill pill-accent",
};

/** The class list of a pill, for the rare element that cannot be a Pill. */
export function pillClass(variant: PillVariant = "outline", extra = ""): string {
  return extra ? `${LOOK[variant]} ${extra}` : LOOK[variant];
}

export function Pill({
  variant = "outline",
  className = "",
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: PillVariant }) {
  return <button type={type} className={pillClass(variant, className)} {...rest} />;
}

/** A pill that navigates (next/link). */
export function PillLink({
  variant = "outline",
  className = "",
  ...rest
}: ComponentProps<typeof Link> & { variant?: PillVariant }) {
  return <Link className={pillClass(variant, className)} {...rest} />;
}
