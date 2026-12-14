import { Skeleton } from "@/components/States";
import { SiteFooter, SiteHeader, pageFrame } from "@/components/SiteChrome";

/** The room's shape while the playlist loads: title, player, the now-playing
 *  row, the transport and a few rows. Same blocks as Room, so nothing jumps. */
export default function Loading() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true">
      <SiteHeader size="narrow" links={[{ href: "/playlists", label: "Playlists" }]} />
      <main id="main" className={`${pageFrame("narrow")} flex flex-1 flex-col py-8 sm:py-12`}>
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="mt-6 aspect-video min-h-[200px] w-full" />
        <Skeleton className="mt-4 h-24 w-full" />
        <Skeleton className="mt-4 h-11 w-full" />
        <Skeleton className="mx-auto mt-4 h-13 w-40" />
        <div className="mt-8 grid gap-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </main>
      <SiteFooter size="narrow" />
    </div>
  );
}
