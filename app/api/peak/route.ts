import { NextResponse } from "next/server";
import { parseVideoId } from "@/lib/playlists";
import { peakBody, type PeakBody } from "@/lib/peak";

export const runtime = "nodejs";
export const maxDuration = 10;

/** Auto-pick: the most-replayed moment of one song, as `{start, end}` seconds,
 *  or `{none: true}`, and beside it `heat`: up to 100 numbers 0 to 1 (two
 *  decimals), the replay curve the set screen draws as bars. `heat` is left out
 *  when there is none (a set over 15 minutes, no replay data), and a curve with
 *  no hook still comes back as `{none: true, heat}`.
 *
 *  UNOFFICIAL. YouTube's "Most replayed" heatmap is in neither the Data API nor
 *  the IFrame API, only in the JSON embedded in the public watch page, so this
 *  can break at any time and is against YouTube's terms (owner accepted that on
 *  2026-12-14). Hence: best-effort, and every failure is `{none: true}` with a
 *  200, never an error body. The player then plays the song from the start.
 *
 *  Trust boundary: the id is checked against the 11-character video-id pattern
 *  first, and WE build the one url we fetch, on a fixed host. Nothing the
 *  client sends is ever fetched, and redirects are not followed.
 *
 *  Cost: this is a function run per id, so the CDN cache is the whole design.
 *  `Vercel-CDN-Cache-Control` targets Vercel's CDN only; a plain `Cache-Control`
 *  from a Next dynamic route is replaced by `private, no-store`, so the
 *  browser-facing header below is deliberately the boring one. */

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const DAY = 86_400;
const HIT_CDN = `public, s-maxage=${30 * DAY}, stale-while-revalidate=${DAY}`;
/** YouTube answered and there is no usable hook: stable, so a day. */
const NONE_CDN = `public, s-maxage=${DAY}`;
/** Timeout, network error or a non-200: probably transient, so only an hour. */
const FAILED_CDN = "public, s-maxage=3600";

function reply(body: PeakBody, cdn: string) {
  return NextResponse.json(body, {
    headers: {
      "Vercel-CDN-Cache-Control": cdn,
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}

export async function GET(request: Request) {
  const v = new URL(request.url).searchParams.get("v") ?? "";
  // parseVideoId also accepts urls; an 11-character string can only be a bare id.
  if (v.length !== 11 || parseVideoId(v) !== v) {
    return NextResponse.json({ error: "bad id" }, { status: 400 });
  }

  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${v}`, {
      signal: AbortSignal.timeout(4000),
      redirect: "manual", // a 3xx (consent wall, other host) is a soft failure, not a hop
      cache: "no-store", // the CDN caches the answer; Next must not also keep the 1.5 MB page
      headers: { "user-agent": UA, "accept-language": "en-US,en;q=0.9" },
    });
    if (res.status !== 200) return reply({ none: true }, FAILED_CDN);
    const { body, kind } = peakBody(await res.text());
    return reply(body, kind === "hit" ? HIT_CDN : NONE_CDN);
  } catch {
    return reply({ none: true }, FAILED_CDN);
  }
}
