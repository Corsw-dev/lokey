import { PickScreen } from "@/components/PickScreen";
import { dbConfigured } from "@/lib/db";
import { summarizeLists } from "@/lib/rooms";
import type { ListRoomData } from "@/lib/rooms";
import { listCurated, listGlobal } from "@/lib/store";

// The counts and covers are the same lists /curated and /global show, which
// revalidate hourly, so an hour is how long a new list takes to appear here.
export const revalidate = 3600;

/** One room's summary, or null when the server cannot say (no database, or the
 *  query failed). The picker then shows a plain description instead of a count:
 *  the home page must never be taken down by a database that is not there. */
async function summary(list: typeof listCurated): Promise<ListRoomData | null> {
  if (!dbConfigured) return null;
  try {
    return summarizeLists(await list());
  } catch {
    return null;
  }
}

export default async function Page() {
  const [curated, global] = await Promise.all([summary(listCurated), summary(listGlobal)]);
  return <PickScreen curated={curated} global={global} />;
}
