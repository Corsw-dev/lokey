import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";

export type NavLink = {
  href: string;
  label: string;
  /** Opens in a new tab and shows the external glyph. */
  external?: boolean;
  /** Dropped below the `sm` breakpoint, where the bar runs out of room. */
  hideOnMobile?: boolean;
};

/** The bar at the top of every page: LOKEY in accent Anton (always a link home),
 *  then on the right the page's links, a slot for the Hooks pill (`children`),
 *  and the step label ("1 / 2") in quiet Anton. Server-renderable: no state. */
export function TopBar({
  step,
  links = [],
  children,
}: {
  /** "1 / 2" on the picker and the set; omitted elsewhere. */
  step?: string;
  links?: NavLink[];
  /** The Hooks pill, placed between the links and the step. */
  children?: ReactNode;
}) {
  return (
    <header className="frame flex min-h-16 items-center justify-between gap-4 pt-3">
      <Link href="/" className="display inline-flex min-h-11 items-center text-2xl leading-none text-accent">
        Lokey
      </Link>
      <div className="flex min-w-0 items-center gap-3 sm:gap-5">
        {links.length > 0 && (
          <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-5">
            {links.map((l) => {
              const cls = `inline-flex min-h-11 items-center gap-1 text-sm font-medium text-fg-2 transition-colors hover:text-fg ${l.hideOnMobile ? "max-sm:hidden" : ""}`;
              return l.external ? (
                <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className={cls}>
                  {l.label}
                  <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ) : (
                <Link key={l.href} href={l.href} className={cls}>
                  {l.label}
                </Link>
              );
            })}
          </nav>
        )}
        {children}
        {step && <span className="display text-btn text-fg-3">{step}</span>}
      </div>
    </header>
  );
}
