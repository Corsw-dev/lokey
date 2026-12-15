import { EmptyState } from "@/components/States";
import { PillLink } from "@/components/Pill";
import { TopBar } from "@/components/TopBar";

/** Wrong code, dead link: said in plain words, with one way out. */
export default function NotFound() {
  return (
    <div className="min-h-dvh">
      <TopBar links={[{ href: "/playlists", label: "Playlists" }]} />
      <main id="main" className="frame pb-16 pt-4">
        <h1 className="display text-balance text-page">Not here</h1>
        <div className="mt-8">
          <EmptyState
            action={
              <PillLink href="/playlists" variant="outline">
                Back to playlists
              </PillLink>
            }
          >
            That page doesn&apos;t exist, or the playlist was removed. Check the code and try again.
          </EmptyState>
        </div>
      </main>
    </div>
  );
}
