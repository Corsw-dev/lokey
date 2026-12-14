import Link from "next/link";
import { EmptyState } from "@/components/States";
import { SiteFooter, SiteHeader, pageFrame } from "@/components/SiteChrome";

/** Wrong code, dead link: said in plain words, with one way out. */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader size="narrow" links={[{ href: "/playlists", label: "Playlists" }]} />
      <main id="main" className={`${pageFrame("narrow")} flex-1 py-8 sm:py-12`}>
        <h1 className="bc-title text-ink-1">Not here</h1>
        <EmptyState
          action={
            <Link href="/playlists" className="btn btn-secondary">
              Back to playlists
            </Link>
          }
        >
          That page doesn&apos;t exist, or the playlist was removed. Check the code and try again.
        </EmptyState>
      </main>
      <SiteFooter size="narrow" />
    </div>
  );
}
