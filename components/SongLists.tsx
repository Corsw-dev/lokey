import Link from "next/link";
import { songCount } from "@/lib/setlist";

export type SongList = { code: string; title: string; count: number };

/** The song-lists look: two columns of cards, each a name in Anton and its song
 *  count, the whole card a link to the set. One column on a phone. */
export function SongLists({ lists }: { lists: SongList[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {lists.map((l) => (
        <li key={l.code}>
          <Link href={`/p/${l.code}`} className="card block min-h-[92px] px-5 py-4 hover:border-fg-2">
            <span className="display line-clamp-2 block text-card-name">{l.title}</span>
            <span className="mt-2 block text-sm text-fg-3">{songCount(l.count)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
