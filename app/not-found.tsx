import Link from "next/link";
import { EmptyState } from "@/components/States";
import { SiteFooter, SiteHeader, pageFrame } from "@/components/SiteChrome";

/** Wrong code, dead link: said in plain words, with one way out. */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader links={[{ href: "/playlists", label: "Playlists" }]} />
      <main id="main" className={`${pageFrame("form")} flex-1 py-6 sm:py-8`}>
        <h1 className="text-title text-ink-1">Not here</h1>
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
      <SiteFooter />
    </div>
  );
}
