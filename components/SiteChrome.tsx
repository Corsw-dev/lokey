import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { Mark } from "./Mark";
import { ThemeSwitch } from "./ThemeSwitch";

export type NavLink = {
  href: string;
  label: string;
  /** Opens in a new tab and shows the external glyph. */
  external?: boolean;
  /** Dropped below the `sm` breakpoint, where the header runs out of room. */
  hideOnMobile?: boolean;
};

/** `wide` for the listening room, `narrow` for the reading-width pages. */
type Size = "wide" | "narrow";

const frame = (size: Size) =>
  `mx-auto w-full px-4 sm:px-6 ${size === "wide" ? "max-w-5xl" : "max-w-2xl"}`;

export const pageFrame = frame;

/** Mark, wordmark and the page's few links. The wordmark is Geist 600 in
 *  sentence case, never capitals and never serif. */
export function SiteHeader({ links = [], size = "wide" }: { links?: NavLink[]; size?: Size }) {
  return (
    <header className="border-b border-hairline">
      <div className={`${frame(size)} flex min-h-16 items-center justify-between gap-4`}>
        <Link href="/" className="flex min-h-11 items-center gap-2 text-ink-1">
          <Mark className="h-5 w-auto" />
          <span className="text-heading">Lokey</span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-6">
          {links.map((l) =>
            l.external ? (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noreferrer"
                className={`navlink ${l.hideOnMobile ? "max-sm:hidden" : ""}`}
              >
                {l.label}
                <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : (
              <Link
                key={l.href}
                href={l.href}
                className={`navlink ${l.hideOnMobile ? "max-sm:hidden" : ""}`}
              >
                {l.label}
              </Link>
            ),
          )}
        </nav>
      </div>
    </header>
  );
}

/** The footer carries the theme control, so it is one place on every page that
 *  has a footer. `children` is the page's own line or links. */
export function SiteFooter({ children, size = "wide" }: { children?: ReactNode; size?: Size }) {
  return (
    <footer className="mt-auto border-t border-hairline">
      <div
        className={`${frame(size)} flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4`}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-5 text-body-sm text-ink-2">
          {children}
        </div>
        <ThemeSwitch />
      </div>
    </footer>
  );
}
