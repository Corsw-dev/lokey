import Link from "next/link";
import { ArrowRight, Globe } from "lucide-react";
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

/** The first few distinct artists in a playlist, for the one-line caption.
 *  Real data: it is what is in the tracks, nothing invented. */
function artistsOf(room: Playlist) {
  const seen = new Set<string>();
  for (const t of room.tracks) {
    if (t.a) seen.add(t.a);
    if (seen.size === 3) break;
  }
  const names = [...seen].join(", ");
  return room.tracks.length > seen.size && names ? `${names} and more` : names;
}

/** The list page /curated and /global share. Dense rows, not a grid of cards:
 *  each row carries the playlist-card anatomy (a mono count chip and an access
 *  chip on one side, the title over a one-line caption of its artists on the
 *  other), and the whole row is the link. */
export function PlaylistIndex({ heading, subtitle, rooms, empty, error, nav, footer }: Props) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader links={[nav]} />

      <main id="main" className={`${pageFrame("form")} flex-1 py-6 sm:py-8`}>
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="text-title text-ink-1">{heading}</h1>
          {!error && rooms.length > 0 && (
            <span className="num text-caption text-ink-3">{rooms.length} playlists</span>
          )}
        </div>
        <p className="mt-1 text-body-sm text-ink-2">{subtitle}</p>

        <div className="mt-6">
          {error ? (
            <ErrorState>{error}</ErrorState>
          ) : rooms.length === 0 ? (
            <EmptyState
              action={
                <Link href={nav.href} className="btn btn-secondary">
                  {nav.label}
                  <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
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
                    className="flex min-h-14 items-center justify-between gap-4 px-3 py-2 transition-colors hover:bg-well"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-body-sm font-medium text-ink-1">{room.title}</span>
                      <span className="block truncate text-caption text-ink-2">{artistsOf(room)}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {room.public && (
                        <span className="badge badge-green max-sm:hidden">
                          <Globe size={12} strokeWidth={1.75} aria-hidden="true" />
                          Public
                        </span>
                      )}
                      <span className="badge num">{room.tracks.length} tracks</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      <SiteFooter>
        <Link href={footer.href} className="navlink">
          {footer.label}
          <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </SiteFooter>
    </div>
  );
}
