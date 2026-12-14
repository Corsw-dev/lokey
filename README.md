# Lokey

Two rooms, two players, one of them audible.

- **`/`** — Lokey. One rotation of chill R&B, led by DJ sessions and
  sets: Noise Complaints' *A Late Night R&B Experience*, The Lot Radio, Boiler
  Room, Soulection, NTS. No tabs, no tracklist, no options — a place, not an app.
- **`/forecast`** — pick the weather, it gets scored in lofi: Downpour, Golden
  Hour, Fog, Small Hours.
- **`/curated`** — rooms put together by hand.
- **`/playlists`** — paste YouTube or Spotify song links, get a 10-character
  share code, send it on. No sign-up, no accounts. Unlisted unless you tick
  *Show in Global*.
- **`/global`** — playlists people chose to list. Opt-in per playlist, noindex.
- **`GET /api/peak?v=<id>`** — auto-pick: a song's most-replayed moment as
  `{start, end}` seconds, or `{none: true}`. See [Auto-pick](#auto-pick).

Audio comes from the YouTube IFrame API. **Every player is visible on purpose
and must stay that way** — there are two, see "Two decks" and the compliance
note below before changing either.

A sample build by [Scene](https://scenestudio.corsw.com).

## Stack

- Next.js 16 (App Router) + React 19, TypeScript strict
- Tailwind CSS v4, semantic tokens only
- Geist Sans / Geist Mono
- lucide-react for icons (named imports)
- No player library, no motion library, no state library

## Commands

```bash
pnpm install
pnpm dev
pnpm test        # node:test — time formatting, index wrapping, title/artist rules, hook cues
pnpm typecheck && pnpm lint && pnpm build
```

## Design

[`DESIGN.md`](DESIGN.md) is the design system ("Setlist" v2: Night and Day,
Cue Amber for actions, Pitch Green for playback state and data, compact rows,
groove lines, the hook strip). Its section 11 tokens are the
ones `app/globals.css` uses, byte for byte. After any colour change:

```bash
python3 scripts/check-contrast.py   # contrast, accent saturation, doc/CSS parity
```

Only `/forecast` keeps footage (it is the product there). Everywhere else the
page is the plain canvas, and the player is the only picture.

## How it fits together

`lib/useQueue.ts` holds everything both pages share — queue position, keyboard,
and recovery when YouTube refuses a video. The two layouts have genuinely
diverged, so they are separate components rather than one with a `variant` prop;
`components/Transport.tsx` and `components/Art.tsx` carry the markup they
actually have in common.

Backdrops (Forecast only) are **hotlinked from Pixabay, not vendored** — the bytes come off
their CDN instead of our bandwidth. That makes them a thing that can vanish, so
`components/Backdrop.tsx` paints a gradient base underneath first. An empty
list, a dead url, or `prefers-reduced-motion: reduce` all just mean no video,
never a broken page. Provenance and licence: [`lib/BACKDROPS.md`](lib/BACKDROPS.md).

Track covers (the dock, the queue) and the stage's ambient wash are the video's
own thumbnail, **hotlinked from `i.ytimg.com`, never stored** (the same place
the Media Session artwork already comes from). They are plain `<img>`s with an
empty `alt`; a failed load shows the canvas, nothing else. The wash is a still,
blurred copy sitting *behind* the player, never over it.

## Adding a track

`lib/queue.ts` is the R&B rotation, `lib/forecast.ts` the weather rooms. Both
use the same `Track` type.

Verify an id before you commit it. A video that blocks embedding is a dead track
in the queue, and a livestream reports no duration, which makes the scrubber lie:

```bash
curl -s "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=VIDEO_ID&format=json"
curl -sA "Mozilla/5.0" "https://www.youtube.com/watch?v=VIDEO_ID" | grep -o '"playableInEmbed":[a-z]*' | head -1
curl -sA "Mozilla/5.0" "https://www.youtube.com/watch?v=VIDEO_ID" | grep -o '"isLiveContent":[a-z]*' | head -1
```

Send a user-agent — a bare curl sometimes gets a truncated page and looks like a
failure when the video is fine.

`title` and `artist` hold the oEmbed values verbatim so the source stays
traceable. The UI strips `(Official Video)`, `VEVO`, and the usual mix tail at
render time; when that isn't enough — and for DJ sets, named for search engines,
it usually isn't — add a `label` and a `by`. Regression cases live in
`lib/player.test.ts`; they exist because the tail rules must never eat
`6LACK - Free` or `H.E.R. - Focus`.

If a track dies in the wild, the player catches YouTube's error, says so, and
moves on.

## Hooks

A playlist track can carry a **hook**: a start and an optional end second. With
hooks on (the default, remembered in `localStorage` as `lokey:hooks`) that track
plays only from `start` to `end`, then the queue moves on. Hooks off plays whole
songs. The curated rooms and the main rotation carry no cues and are untouched.

- **Shape.** `Track` has `start?`/`end?`; stored playlists have `s?`/`e?` inside
  the existing `tracks` jsonb, so there is no migration. `parseStoredTracks`
  keeps a cue only if both numbers are whole, `0 <= s < e <= 43200` (12 h); a bad
  cue is dropped and the track kept. The API create and PATCH routes go through
  that parser, and `refreshTracks` (the 30-day title refresh) keeps cues.
- **Playback.** With two decks (below) the engine ends a hooked track itself:
  it leaves at `min(end, duration - 1.5)` and crossfades into the next one, so
  the live deck is never given `endSeconds`. In single-deck mode (iPhone, iPad)
  `lib/deckEngine.ts` calls `loadVideoById({videoId, startSeconds, endSeconds})`
  and YouTube fires ENDED at the end; `seekTo()` cancels `endSeconds`, so the
  4Hz poll also cuts when the playhead passes `end`.
  While a cue is active the seek bar and Media Session position span
  `start..end`; seeking maps back to absolute seconds (`playWindow` in
  `lib/player.ts`). Turning the switch on or off, or saving a new start for the
  playing track, hard-cuts that track.
- **Editing.** Owners get a Hook row per track in the playlist editor: start and
  end as `m:ss` (or plain seconds), "Set start to now" / "Set end to now" on the
  track that is loaded in the player, a Clear button. Nothing invalid reaches the
  list or the API.
- **Hand-set on purpose.** No replay-heatmap scraping and no audio analysis:
  a person picks the moment, so a cue is a decision, not a guess. Whether to
  scrape for suggestions later is a separate call, not made here.
- **The 30-day clock does not apply to cue numbers.** They are ours, not API
  data. The video id and title they sit beside still follow the clock below.

## Two decks

Playlists, curated rooms, Forecast and the main rotation all play through
`lib/deckEngine.ts`: two YouTube players, one audible and one warming up
behind it, crossfading the way naux.party does
(`research/reports/naux-reverse-engineering.md`). It is a plain TS class, no
React, with the player factory and the clock injected, so
`lib/deckEngine.test.ts` drives it with fake players and mock timers.
`lib/useDecks.ts` is the React side, `components/Decks.tsx` the two tiles.

- **Preload.** Once the live deck is really playing, the idle deck loads the
  *next* track muted, at volume 0, at its start second, and on its first
  PLAYING event pauses and `seekTo`s that second. Nothing is preloaded on a page
  that has not been played yet.
- **Handoff.** A 250 ms tick watches the live deck. At the leave point
  (`min(hook end, duration - 1.5)`; `duration - 1.5` with hooks off or no cue; a duration YouTube reports as a whole number is taken as rounded up and trusted one second less, because a video that ends at 213.06 was seen reporting 214)
  the idle deck is unmuted at volume 0 and played. When it is really PLAYING the
  page moves to that track and the two cross for 1.5 s in 40 ms steps, equal
  power (`round(100 sin)` in, `round(100 cos)` out). Then the old deck is paused
  and muted and starts preloading the track after.
- **Holding.** If the next deck is still loading at the leave point, the live
  one keeps playing and the handoff happens the moment the next one parks. A
  track that runs out first is handed over with no fade.
- **Manual moves.** Next, with the next deck ready, is the same fade, at once.
  Prev, picking a track, a hook toggle and a cue edit are hard cuts: the live
  deck is reloaded (`loadVideoById`) and the next track is preloaded again.
  Seek is `seekTo` on the live deck.
- **Engine states.** Each deck is `empty` (nothing on it), `loading` (preload
  under way), `ready` (parked at its start second) or `live` (the one being
  heard). While a fade runs, the old deck is already `empty` and keeps its volume
  ramp until it is paused.
- **When things go wrong.** A load that has not produced a picture in 20 s is
  retried once, then that track is skipped with "That one won't embed. Skipping."
  An incoming deck that does not reach PLAYING in 6 s is nudged once (`playVideo`
  again), then skipped. An embed error skips at once, as it always did. Skipped
  tracks are remembered until the list changes. Both timers wait while the tab is
  hidden, because a hidden tab throttles YouTube as well as timers. For a few
  seconds after a deck goes live the engine un-mutes it if the browser or
  YouTube muted it, and after that leaves the volume alone: the controls are on,
  and a listener's own mute is theirs.
- **iPhone and iPad hard-cut.** On iOS the IFrame `setVolume` is ignored, so
  there is nothing to fade with. `isIosLike()` (iPhone, iPad, iPod, and iPadOS,
  which reports itself as a MacIntel with touch points) selects *single* mode:
  one deck, one tile, no preload, hard cuts, and the hook's end handed to YouTube
  as `endSeconds`, which is the behaviour before crossfade existed.
- **Both decks stay visible.** This is the one thing NAUX does differently (its
  bundle suggests the player is hidden). The live deck is the stage, contain-fitted
  and never cropped. The idle deck is an "Up next" tile, always at least 200 wide
  and 200 tall: in the queue rail's reserved top slot from `xl` (300 wide), in its
  own row from `lg`, after the dock on a phone. Nothing is drawn over either one
  except the live deck's decorative wave (the accepted risk below), controls on.
  Both decks are direct children of `<main>` in `components/PlayerShell.tsx`,
  always deck 0 then deck 1. When they swap, only classes change (grid area,
  width, which one holds the wave): an iframe is never moved in the DOM, because
  that reloads it.
- **Accepted, unverified risk.** Two players audible at once (for up to 1.5 s)
  and a muted preload player have **not** been checked against the YouTube
  Developer Policies or Required Minimum Functionality. The owner accepted that
  for this hobby project on 2026-12-14. If this ever becomes more than that,
  read the policies for overlapping playback first. Related: RMF forbids
  autoplay unless more than 50% of the player is visible, and the idle tile
  autoplays muted while preloading, which can be below the fold on a short
  screen.

## Playback compliance — read before touching the player

The player used to be a 1px offscreen iframe playing audio only. That breached
three separate YouTube rules, so v0.0.4 fixed it. Do not undo any of this:

- **Developer Policies III.I.9** forbids playing from "a player that is not
  displayed in the page, tab, or screen that the user is viewing". Every player
  (both decks) is visible on every page that plays, and Forecast's idle-fade
  deliberately excludes them.
- **III.I.7** forbids separating or isolating the audio component.
- **Required Minimum Functionality** sets a **200×200 minimum viewport**, forbids
  autoplay unless >50% of the player is visible, and forbids drawing overlays in
  front of it — which is why `components/YouTubePlayer.tsx` sits at `z-110`,
  above every layer in the design system (a toast, a sheet, a scrim), and why
  the header and dock around it are solid bars, not overlays. The player is
  fitted by *contain*, never cropped, so YouTube's own controls stay visible.
- Player controls stay enabled. Stripping them is modifying player
  functionality beyond the documented API.

**Accepted risk: the centre wave (owner, 2026-12-14).** From the `lg`
breakpoint the home page and playlist pages draw a thin animated wave
(`components/Wave.tsx`) over the middle band of the player. That is an overlay
in front of the embedded player, which the RMF prohibits. The owner accepted the
risk for this hobby project, as with the planned crossfade and replay-heatmap
reading. It is **decorative**: the iframe is cross-origin, so the page cannot
read the song's audio, and the wave is driven only by play/pause and a
per-track seed. Mitigations: it stays in the middle band (the top 15% and
bottom 22% of the video, where YouTube draws its title bar and controls, stay
clear), takes no pointer events, runs at 30fps, and stops when paused, hidden
or under reduced motion. Below `lg` it is not over the video at all (its own
strip beneath). To remove the exposure, give `Wave` in
`components/PlayerShell.tsx` its strip classes at every size. See DESIGN.md §8.

**Background playback (screen off) is not possible here and is not a bug.** It
is a YouTube Premium feature confined to YouTube's own apps; III.I.9 prohibits
it for embeds, and YouTube shipped server-side enforcement in Feb 2026 that
kills the old workarounds. The Media Session integration in `lib/useQueue.ts`
gives lock-screen metadata and desktop media keys — it does not, and cannot,
survive backgrounding on mobile.

## Stored YouTube data — the 30-day clock

Developer Policies **III.E.4.d**: an API Client "may temporarily store limited
amounts of Non-Authorized Data ... but not longer than 30 calendar days ...
after 30 calendar days, the API Client must either delete or refresh the stored
data." III.E.4.e adds that stored data must stay "consistent with the current
data available through YouTube API Services".

**There is no exemption for identifiers.** The widely repeated belief that video
IDs may be stored forever has no basis in the policy text — it was checked
clause by clause, not assumed.

How this build handles it:

- `playlists.tracks_fetched_at` is the clock. Reading a playlist older than 30
  days re-fetches its titles and restarts it (`lib/resolveTrack.ts`,
  `markRefreshed`). One write per playlist per month, no scheduled job, and a
  video renamed on YouTube picks up its new title for free.
- **Video ids are kept indefinitely, deliberately.** III.E.4 governs API Data,
  defined by provenance as data "provided to API Clients through the YouTube
  API services". An id the user pasted from their address bar came from the
  user, not from an API. That is a reading of the definition rather than a
  permission the policy grants — it is defensible, not certain.
- Anything fetched through the Data API (playlist imports) is unambiguously
  Non-Authorized Data and sits squarely under the same 30-day clock.

**Still open:** `lib/queue.ts` and `lib/forecast.ts` hold oEmbed titles in the
repo indefinitely, which is the same clause with no refresh path. The
hand-written `label`/`by` fields are ours and unaffected; the verbatim `title`
and `artist` fields are the exposure. Options are to drop the verbatim fields
and keep only the hand-written ones, or to accept it for a fixed catalogue of
52 videos. Not yet decided.

## Auto-pick

Finds a song's "most replayed" moment and turns it into a hook window
(`lib/peak.ts`, `app/api/peak/route.ts`, client side `lib/autoCue.ts`).

- **What it reads.** The *Most replayed* heatmap: 100 buckets of replay
  intensity, embedded as JSON in the public watch page. Not in the Data API or
  the IFrame API. The route fetches exactly `https://www.youtube.com/watch?v=<id>`
  (id checked against the 11-character pattern first, fixed host, 4 s timeout,
  redirects not followed) and reads `ytInitialData` (heatmap) and
  `ytInitialPlayerResponse` (length, live flags) out of it.
- **Unofficial, best effort.** This is scraping, it is against YouTube's terms,
  and the page layout changes without notice (it already serves two different
  embeddings of the data). The owner accepted that risk on 2026-12-14. No proxy
  rotation, cookies or header tricks: an ordinary desktop User-Agent and
  `Accept-Language`, nothing else.
- **Fail soft.** Any problem (no heatmap, a live stream, a changed page, a
  timeout, a 429) answers `200 {"none": true}`, and the song plays from the
  start. Never an error body, never an error in the UI.
- **The pick.** The raw heatmap only falls (people drop off), so its highest
  window is always the opening. The pick therefore looks for where the curve
  rises *above its own trend*: skip the first 5 s (everyone starts there),
  estimate the trend with a morphological opening (a running minimum then
  maximum over about a quarter of the song, which follows any slow fall exactly
  and removes anything narrower, such as a chorus), slide a window of
  `min(45 s, 40% of the song)` over the buckets and keep the one with the highest
  *score / trend* (ratio of sums). Add a 2 s lead-in, clamp to the song's end
  minus 2 s, round to whole seconds, refuse anything under 15 s. If the best
  window runs less than **10% above trend** there is no hook and the answer is
  `none`: a pure decay or a flat curve plays from the start rather than from a
  guess. 1.10 sits under the three real peaks measured (1.15 to 1.20) and above
  the noise of a flat curve at 3% bucket noise (95th percentile 1.09). Known
  limits: a bump flush against the first usable bucket reads as the decay's
  shoulder, and a very noisy (thinly watched) song can still yield a weak pick.
  Rick Astley moved from 4-51 s (verse) to 37-84 s (first chorus); YouTube's own
  "Most replayed" labels were deliberately not used, they gave 0-6 s there.
- **15-minute cap.** Anything over 900 s is `none`: DJ sets and mixes are never
  auto-cut.
- **Hand-set cues always win.** Call `fetchAutoCue` only for a track that has no
  `start`/`end` of its own.
- **Wiring.** `useQueue(tracks, { autoPick: true })`, passed by playlist pages
  only (the home rotation and Forecast are long sets and never ask). With hooks
  on it asks about the current track and the next two, once each, never for a
  track with a hand-set cue, and feeds the player the list with those cues folded
  in (`lib/autoCues.ts`). `useQueue` returns `cue: {start, end, auto} | null` for
  the current track.
- **The 3 s rule.** An answer for an upcoming track is used at once, so the next
  deck is re-parked at its hook. An answer for the track that is playing is used
  only if the playhead is still under 3 s (a clean restart at the hook, like a
  hand edit); later than that it waits until that track comes round again.
- **Caching is the whole design on Hobby**, because every uncached request is a
  function run and a 1.5 MB fetch. CDN (`Vercel-CDN-Cache-Control`): 30 days
  plus a day of stale-while-revalidate for a hook, 1 day for `none`, 1 hour when
  YouTube itself failed or answered non-200. Browser (`localStorage`,
  `lokey:peak:<id>`): 7 days for a hook, 1 day for `none`, failures not kept;
  at most 2 requests at once and one per id. No database, no cron, no polling.
  The 30 days echoes the clock above, though this data is scraped, not from an
  API.
- **Abuse.** Distinct ids bypass the CDN cache, so a flood of random ids is a
  flood of function runs and YouTube fetches. Only a Firewall rate limit stops
  that, and Hobby's one rule is already spent on `POST /api/playlists` (setup
  step 6): widen it to cover `/api/peak`, or accept the exposure.

Check the cache on a Vercel preview, not locally (see the CPU rules):

```bash
vercel curl "/api/peak?v=uWRlisQu4fo" --deployment <preview-url> -- -s -D - -o /dev/null | grep -i -E "x-vercel-cache|cache-control"
```

First request `MISS`, second `HIT`.

## Database — one-time setup

Playlists and curated rooms need Postgres. Everything else works without it:
`lib/db.ts` exports `null` when `DATABASE_URL` is unset, the API returns 503,
and the pages say so rather than crashing.

1. Vercel dashboard → Storage → **Neon** from the Marketplace, attached to this
   project. That injects `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED`.
2. `vercel env pull .env.local`
3. Apply the schema **through the unpooled url** — PgBouncer runs in transaction
   mode and drops the session state DDL wants:

```bash
psql "$DATABASE_URL_UNPOOLED" -f db/001_init.sql
```

4. Optional, for playlist import: enable **YouTube Data API v3** in Google
   Cloud, create an API key, add it as `YOUTUBE_API_KEY`. Without it, importing
   a playlist link declines cleanly and adding songs one at a time still works.
   Quota is 10,000 units/day; a 100-track import costs 3. The same key turns
   on Spotify song links, which cost **100 units each** (one `search.list`), so
   the free quota is ~100 Spotify songs/day across all users.
5. Optional, for better Spotify matches: a Spotify Developer app's
   `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` (client credentials) adds the
   artist to the YouTube search. Development-mode apps need the owner on
   Spotify Premium. Without them the song is matched on its title alone.
   Spotify **playlist** links are refused on purpose: since Feb 2026 Spotify
   withholds the tracklist of any playlist the app user doesn't own.
6. In Vercel's Firewall settings, add one rate-limit rule keyed on IP against
   `POST /api/playlists`. Hobby allows exactly one rule, which is why creation
   is a Route Handler with a stable path rather than a Server Action.

Curated rooms are ordinary rows with `curated = true`; seed them by hand.
Moderating Global is `update playlists set hidden = true where share_code = '…'`;
the page drops it within the hour (its ISR window).

**Do not add a keep-warm cron.** Neon Free scales to zero after 5 minutes and
gives 100 CU-hours/month; a pinger costs ~182 CU-hours to avoid a one-second
cold start, which exhausts the quota instead. Cache reads.

## Deploy

Vercel (team `corsw`), at [lokey.corsw.com](https://lokey.corsw.com). `main` is
production, deployed with the CLI from a clean `git archive` of `main` — the
project is not git-connected.
