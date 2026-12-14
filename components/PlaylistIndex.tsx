import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Playlist } from "@/lib/store";
import { EmptyState, ErrorState } from "./States";
import { SiteFooter, SiteHeader, pageFrame } from "./SiteChrome";

type Props = {
  heading: string;
  subtitle: string;
  rooms: Playlist[];
  /** What to say when the list is genuinely empty. */
  empty: string;
  /** When set, the list could not be loaded: shown as an error, never as `empty`. */
  error?: string;
  nav: { href: string; label: string };
  footer: { href: string; label: string };
};

/** The list page /curated and /global share: a heading and a column of rooms.
 *  Rows, not cards: it is a dense list, and the whole row is the link. */
export function PlaylistIndex({ heading, subtitle, rooms, empty, error, nav, footer }: Props) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader size="narrow" links={[nav]} />

      <main id="main" className={`${pageFrame("narrow")} flex-1 py-8 sm:py-12`}>
        <h1 className="bc-title text-ink-1">{heading}</h1>
        <p className="mt-3 text-body text-ink-2">{subtitle}</p>

        <div className="mt-8">
          {error ? (
            <ErrorState>{error}</ErrorState>
          ) : rooms.length === 0 ? (
            <EmptyState
              action={
                <Link href={nav.href} className="btn btn-secondary">
                  {nav.label}
                  <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              }
            >
              {empty}
            </EmptyState>
          ) : (
            <ul className="border-b border-hairline">
              {rooms.map((room, i) => (
                <li
                  key={room.code}
                  className="rise border-t border-hairline"
                  style={{ animationDelay: `${Math.min(i, 7) * 30}ms` }}
                >
                  <Link
                    href={`/p/${room.code}`}
                    className="flex min-h-14 items-center justify-between gap-4 px-2 py-3 transition-colors hover:bg-well"
                  >
                    <span className="min-w-0 truncate text-body font-medium text-ink-1">
                      {room.title}
                    </span>
                    <span className="num shrink-0 text-caption text-ink-3">
                      {room.tracks.length} tracks
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      <SiteFooter size="narrow">
        <Link href={footer.href} className="navlink">
          {footer.label}
          <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </SiteFooter>
    </div>
  );
}
