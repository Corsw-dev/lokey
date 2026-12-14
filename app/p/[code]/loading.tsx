import { Skeleton } from "@/components/States";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

/** The room's shape while the playlist loads: the 16:9 player, the wave strip
 *  on a phone, the now-playing row and transport, then queue rows at their real
 *  52px. Same blocks as the shell, so nothing jumps. */
export default function Loading() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true">
      <SiteHeader links={[{ href: "/playlists", label: "Playlists" }]} />
      <main id="main" className="flex-1">
        <Skeleton className="aspect-video min-h-[200px] w-full rounded-none" />
        <Skeleton className="h-24 w-full rounded-none lg:hidden" />
        <div className="grid gap-2 px-4 py-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="grid gap-px">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-[52px] w-full rounded-none" />
          ))}
        </div>
      </main>
      <SiteFooter mobileOnly />
    </div>
  );
}
