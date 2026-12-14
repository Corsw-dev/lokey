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

/** `full` runs edge to edge (the listening shell and every header and footer).
 *  `form` is a 960px column on the left, for pages that read or fill in. */
type Size = "full" | "form";

const WIDTH: Record<Size, string> = {
  full: "",
  form: "max-w-[960px]",
};

/** `form` pages are left-aligned on purpose, flush with the wordmark: a lone
 *  centred column in a wide window reads as lost. */
const frame = (size: Size) => `w-full px-4 sm:px-6 ${WIDTH[size]}`;

export const pageFrame = frame;

const hide = (l: NavLink) =>
  l.hideBelowLg ? "max-lg:hidden" : l.hideOnMobile ? "max-sm:hidden" : "";

/** Mark, wordmark and the page's few links, 48px tall. The wordmark is Geist
 *  600 in sentence case, never capitals and never serif. `title` is the page's
 *  h1 when the page has a name of its own (a playlist); `meta` is a small
 *  caption before the links (the clock). */
export function SiteHeader({
  links = [],
  title,
  meta,
}: {
  links?: NavLink[];
  title?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <header className="h-12 border-b border-hairline bg-canvas">
      <div className={`${frame("full")} flex h-full items-center justify-between gap-4`}>
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2 text-ink-1">
            <Mark className="h-5 w-auto" />
            <span className="text-[1.0625rem] font-semibold leading-none tracking-[-0.015em]">Lokey</span>
          </Link>
          {title && (
            <h1 className="min-w-0 truncate border-l border-hairline pl-3 text-body-sm font-medium text-ink-1">
              {title}
            </h1>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-4 sm:gap-5">
          {meta}
          <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-5">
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
                  <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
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
  mobileOnly = false,
}: {
  children?: ReactNode;
  mobileOnly?: boolean;
}) {
  return (
    <footer className={`mt-auto border-t border-hairline ${mobileOnly ? "lg:hidden" : ""}`}>
      <div className={`${frame("full")} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3`}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 text-label text-ink-2">{children}</div>
        <ThemeSwitch name={mobileOnly ? "theme-footer" : "theme"} />
      </div>
    </footer>
  );
}
