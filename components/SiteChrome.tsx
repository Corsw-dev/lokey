import type { ReactNode } from "react";
import { TopBar } from "./TopBar";

export type { NavLink } from "./TopBar";
import type { NavLink } from "./TopBar";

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

/** LEGACY. The header of the pages that have not moved to the new look: it is
 *  the new TopBar. `title` is ignored (the new screens carry their own h1).
 *  Task 4.9 deletes this file once nothing imports it. */
export function SiteHeader({
  links = [],
  meta,
}: {
  links?: NavLink[];
  title?: ReactNode;
  meta?: ReactNode;
}) {
  return <TopBar links={links}>{meta}</TopBar>;
}

/** LEGACY. `children` is the page's own line or links. */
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
      </div>
    </footer>
  );
}
