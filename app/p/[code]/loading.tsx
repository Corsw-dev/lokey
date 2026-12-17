import { Skeleton } from "@/components/States";
import { TopBar } from "@/components/TopBar";

/** The set's shape while the playlist loads: overline, title, strip, pills, the
 *  two tiles at their real size, then setlist rows. Same blocks as `SetScreen`,
 *  so nothing jumps. */
export default function Loading() {
  return (
    <div className="min-h-dvh" aria-busy="true">
      <TopBar step="2 / 2" links={[{ href: "/playlists", label: "Playlists" }]} />
      <main id="main" className="frame grid grid-cols-[minmax(0,1fr)] gap-x-10 pb-20 pt-4 lg:grid-cols-[minmax(0,1fr)_31%]">
        <section className="min-w-0 pt-4">
          <Skeleton className="h-3 w-40 rounded-full" />
          <Skeleton className="mt-4 h-24 w-full max-w-[560px]" />
          <Skeleton className="mt-8 h-24 w-full" />
          <div className="mt-6 flex gap-2.5">
            <Skeleton className="h-11 w-24 rounded-sm" />
            <Skeleton className="h-11 w-28 rounded-sm" />
            <Skeleton className="h-11 w-32 rounded-sm" />
          </div>
        </section>
        <div className="mt-8 grid min-w-0 content-start gap-3 lg:mt-5">
          <Skeleton className="h-[200px] w-60 max-w-full lg:w-full rounded-sm" />
          <Skeleton className="h-[200px] w-60 max-w-full lg:w-full rounded-sm" />
        </div>
        <section className="mt-10 min-w-0 lg:col-span-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="mb-2 h-12 w-full" />
          ))}
        </section>
      </main>
    </div>
  );
}
