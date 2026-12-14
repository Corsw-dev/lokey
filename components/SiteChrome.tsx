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
  /** Dropped below the `lg` breakpoint: the links that live in the footer there. */
  hideBelowLg?: boolean;
};

/** `full` for the listening room shell, `narrow` for the reading-width pages. */
type Size = "full" | "wide" | "narrow";

const WIDTH: Record<Size, string> = {
  full: "",
  wide: "max-w-5xl",
  narrow: "max-w-2xl",
};

const frame = (size: Size) => `mx-auto w-full px-4 sm:px-6 ${WIDTH[size]}`;

export const pageFrame = frame;

const hide = (l: NavLink) =>
  l.hideBelowLg ? "max-lg:hidden" : l.hideOnMobile ? "max-sm:hidden" : "";

/** Mark, wordmark and the page's few links, 56px tall. The wordmark is Geist
 *  600 in sentence case, never capitals and never serif. `title` is the page's
 *  h1 when the page has a name of its own (a playlist); `meta` is a small
 *  caption before the links (the clock). */
export function SiteHeader({
  links = [],
  size = "wide",
  title,
  meta,
}: {
  links?: NavLink[];
  size?: Size;
  title?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <header className="h-14 border-b border-hairline bg-canvas">
      <div className={`${frame(size)} flex h-full items-center justify-between gap-4`}>
        <div className="flex min-w-0 items-center gap-4">
          <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2 text-ink-1">
            <Mark className="h-5 w-auto" />
            <span className="text-heading">Lokey</span>
          </Link>
          {title && (
            <h1 className="min-w-0 truncate border-l border-hairline pl-4 text-body-sm font-medium text-ink-1">
              {title}
            </h1>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-4 sm:gap-6">
          {meta}
          <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-6">
            {links.map((l) =>
              l.external ? (
                <a
                  key={l.href}
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className={`navlink ${hide(l)}`}
                >
                  {l.label}
                  <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ) : (
                <Link key={l.href} href={l.href} className={`navlink ${hide(l)}`}>
                  {l.label}
                </Link>
              ),
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}

/** The footer carries the theme control, so it is one place on every page that
 *  has a footer. `children` is the page's own line or links. On the listening
 *  shell the dock carries the control from `lg`, so the footer is a phone-only
 *  bar there (`mobileOnly`). */
export function SiteFooter({
  children,
  size = "wide",
  mobileOnly = false,
}: {
  children?: ReactNode;
  size?: Size;
  mobileOnly?: boolean;
}) {
  return (
    <footer className={`mt-auto border-t border-hairline ${mobileOnly ? "lg:hidden" : ""}`}>
      <div
        className={`${frame(size)} flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4`}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-5 text-body-sm text-ink-2">
          {children}
        </div>
        <ThemeSwitch name={mobileOnly ? "theme-footer" : "theme"} />
      </div>
    </footer>
  );
}
