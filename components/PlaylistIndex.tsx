import { ArrowRight } from "lucide-react";
import type { Playlist } from "@/lib/store";
import { EmptyState, ErrorState } from "./States";
import { PillLink } from "./Pill";
import { SongLists } from "./SongLists";
import { TopBar } from "./TopBar";

type Props = {
  heading: string;
  subtitle: string;
  rooms: Playlist[];
  /** What to say when the list is genuinely empty. */
  empty: string;
  /** When set, the list could not be loaded: shown as an error, never as `empty`. */
  error?: string;
  /** The page's two links: shown in the top bar, and the first is also the
   *  action of the empty state. */
  nav: { href: string; label: string };
  footer: { href: string; label: string };
};

/** The list page /curated and /global share: a big heading, one line under it,
 *  then the lists as cards (`SongLists`), or an empty or error card. */
export function PlaylistIndex({ heading, subtitle, rooms, empty, error, nav, footer }: Props) {
  return (
    <div className="min-h-dvh">
      <TopBar links={[nav, footer]} />

      <main id="main" className="frame pb-16 pt-4">
        <h1 className="display text-balance text-page">{heading}</h1>
        <p className="mt-2 max-w-[60ch] text-fg-2">{subtitle}</p>

        <div className="mt-8">
          {error ? (
            <ErrorState>{error}</ErrorState>
          ) : rooms.length === 0 ? (
            <EmptyState
              action={
                <PillLink href={nav.href} variant="outline">
                  {nav.label}
                  <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
                </PillLink>
              }
            >
              {empty}
            </EmptyState>
          ) : (
            <SongLists lists={rooms.map((r) => ({ code: r.code, title: r.title, count: r.tracks.length }))} />
          )}
        </div>
      </main>
    </div>
  );
}
