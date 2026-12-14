# Lokey

Two rooms, one player.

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

Audio comes from the YouTube IFrame API. **The player is visible on purpose and
must stay that way** — see the compliance note below before changing it.

A sample build by [Scene](https://scenestudio.corsw.com).

## Stack

- Next.js 16 (App Router) + React 19, TypeScript strict
- Tailwind CSS v4, semantic tokens only
- Geist Sans / Geist Mono, Archivo italic (big calls only)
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
- **Playback.** `lib/useYouTube.ts` calls `loadVideoById({videoId,
  startSeconds, endSeconds})`; YouTube fires ENDED at the end, which skips
  ahead. `seekTo()` cancels `endSeconds`, so the 4Hz poll also cuts when the
  playhead passes `end`. A hard cut, one visible player, controls on.
  While a cue is active the seek bar and Media Session position span
  `start..end`; seeking maps back to absolute seconds (`playWindow` in
  `lib/player.ts`). Turning the switch on or off, or saving a new cue for the
  playing track, reloads that track.
- **Editing.** Owners get a Hook row per track in the playlist editor: start and
  end as `m:ss` (or plain seconds), "Set start to now" / "Set end to now" on the
  track that is loaded in the player, a Clear button. Nothing invalid reaches the
  list or the API.
- **Hand-set on purpose.** No replay-heatmap scraping and no audio analysis:
  a person picks the moment, so a cue is a decision, not a guess. Whether to
  scrape for suggestions later is a separate call, not made here.
- **No crossfade.** It needs two players audible at once, plus a muted preload
  player. Overlapping playback has not been checked against the Developer
  Policies, and a hidden or muted second player is the pattern the compliance
  section below forbids. Revisit only after reading the policies for it.
- **The 30-day clock does not apply to cue numbers.** They are ours, not API
  data. The video id and title they sit beside still follow the clock below.

## Playback compliance — read before touching the player

The player used to be a 1px offscreen iframe playing audio only. That breached
three separate YouTube rules, so v0.0.4 fixed it. Do not undo any of this:

- **Developer Policies III.I.9** forbids playing from "a player that is not
  displayed in the page, tab, or screen that the user is viewing". The player is
  visible on every page that plays, and Forecast's idle-fade deliberately
  excludes it.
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
