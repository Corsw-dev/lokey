# NAUX-style UI (v3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild Lokey's screens in the visual language of naux.party (near-black, one lime accent, huge condensed caps, big rounded outlined cards, pill buttons, a bar strip as the timeline) without touching what is underneath: hooks, crossfade, auto-pick, playlists, codes, Global, Curated, Forecast, the two-deck YouTube engine.

**Architecture:** One dark token file (`app/globals.css`) and a small kit (`Pill`, `TopBar`, `HookSwitch`, `Thumb`, plus the `card`, `pill`, `input`, `toggle`, `display` CSS classes) land first. Then four streams build on it in separate worktrees: the set screen with real replay heat in the bar strip, the room picker, the other pages, and finally the deletion of everything the old design needed. All logic that can be pure lives in `lib/` and is tested with `node --test`; components are verified in a real browser with Playwright scripts (Appendix A to D).

**Tech Stack:** Next.js 16.2.4 (App Router, Turbopack), React 19.2, TypeScript strict, Tailwind CSS v4 (`@theme`, `@utility`), `next/font/google` (Anton, Inter), lucide-react, `node:test` with Node's type stripping (Node 22.23 here), Playwright (`playwright-core`, outside the repo) driving `chrome-headless-shell`.

## Global Constraints

Every task's requirements implicitly include this section. Values are copied from the approved spec (`docs/superpowers/specs/2026-12-14-naux-style-ui-design.md`) unless marked "added".

**Tokens** (CSS variables in `app/globals.css`, Tailwind v4 `@theme`; one dark theme):

| Token | Value | Use |
|---|---|---|
| `--ink` | `#070707` | page background, text on accent |
| `--accent` | `#C8FF00` | the one accent: primary button, selected card, current row, played bars, IN/OUT flags, focus ring |
| `--card` | `#0A0A0A` | card fill |
| `--line` | `rgba(255,255,255,.16)` | 2px borders |
| `--line-soft` | `rgba(255,255,255,.10)` | list row dividers |
| `--text` | `#FFFFFF` | primary text |
| `--text-2` | `rgba(255,255,255,.60)` | secondary |
| `--text-3` | `rgba(255,255,255,.50)` | tertiary (floor: never below 50%; 12px text on ink needs it) |
| `--accent-wash` | `rgba(200,255,0,.09)` | selected card and current row fill |
| `--accent-glow` | `0 0 24px rgba(200,255,0,.16)` | selected card only |

Added by this plan, taken from spec section 5 so no colour is a literal in a component: `--bar-off` `rgba(255,255,255,.12)` (bar outside the hook window), `--bar-on` `rgba(255,255,255,.70)` (inside the window, not played), `--playhead-glow` `0 0 12px rgba(255,255,255,.90)`. The "played" bar is `--accent`.

- **Type:** Anton (display: titles, card names, buttons, indexes, times, flags; always uppercase) and Inter 400/500/600 (everything else). Both through `next/font/google` with `display: swap`. Display sizes by `clamp()`: page title 40 to 72px, set title 34 to 56px, card name 20 to 24px, buttons 17 to 20px.
- **Radii:** 12 pills and buttons, 16 cards and rows, 20 the preview panel.
- **Motion:** 200ms for border and background on selection, press scale 0.97 on buttons, playhead glow. No spinners. `prefers-reduced-motion` removes the glow transition and the press scale.
- **Focus:** 3px solid accent outline, 2px offset, on every interactive element. Targets at least 44px.
- **Contrast:** lime on ink is about 16:1; `--text-3` on ink is about 5.6:1 (spec figures; measured by the script: 17.0:1 and 5.31:1, both far above 4.5:1). `scripts/check-contrast.py` checks the pairs in the table and must pass.
- **Colour exceptions:** the Forecast scenery gradients and the YouTube thumbnails. **No raw hex outside `app/globals.css`, `lib/theme.ts` and the forecast scenery** (the contrast script scans for it).
- **Dark only.** No light theme, no `.dark` class, no theme switch, no no-flash script, no Geist. No sign-in, no accounts, no per-occasion themes (the accent is one variable).
- **Dependencies:** none new. `geist` is removed. `lucide-react` stays because components still import it (`ArrowRight`, `Check`, `X`, `Copy`, `ChevronDown`, `CircleAlert`, `Plus`, `ExternalLink`, transport icons).
- **YouTube rules (unchanged, re-checked in Task 5.1):** both tiles always visible, at least 200 by 200, nothing drawn over either, controls on, iframes never reparented (a swap is CSS grid placement only). The wave over the live video is gone, so the overlay risk accepted on 2026-12-14 no longer applies to the UI; overlapping playback (two decks), reading the replay graph from the watch page, and the hobby-project risk stay as accepted and documented in the README. Covers and the glow are hotlinked from `i.ytimg.com` and never stored.
- **Set screen values:** bar strip of 88 bars, 72px tall, IN and OUT flags above with "IN 1:12" and "OUT 1:52", the elapsed time left and the length right; bar states `--bar-off` outside the window, `--bar-on` inside and not played, `--accent` inside and played; hooks off or Play full counts the whole strip as the window; flags are 3px accent lines; the playhead is a 3px white line with a soft glow (accent glow while dragging). Seek is in absolute video seconds. The strip is `role="slider"` with `aria-valuenow` and `aria-valuetext` ("1:12 of 3:48"); Left and Right move 5 seconds, Home and End jump. Heat: `/api/peak` also returns `heat`, up to 100 numbers 0 to 1 with two decimals; the first 5% is ignored when scaling; the cache keeps `heat` with the cue (same keys, same expiry). Right column 31% wide; on a phone the tiles stack under the buttons, each 240 by 200; on iPhone and iPad only the "ON AIR" tile shows. Faded cover wash about 20% opacity, masked into the top-left corner.
- **Picker values:** two columns from 1024px (list left, preview right 41% wide), one column below with the preview under the selected card; rooms are single select, Slow R&B first and selected on load; Play goes to `/room/slow-rnb`, `/curated`, `/global`, `/forecast`, `/playlists`; "Paste a link" opens an inline field then the existing create flow; no error text on the picker; the preview bars are decorative (`aria-hidden`).
- **Copy:** "WHAT ARE WE PLAYING?", "Pick a room.", "NOW PLAYING · 1 OF 32", "SETLIST · 32 songs", "41 MIN WITH HOOKS", "Plays through YouTube. With YouTube Premium there are no ads.", the Hooks line "songs start at their best part", plain sentences for empties and errors (never HTTP text).
- **Repo gates stay green after every task:** plain `./node_modules/.bin/next build`, `./node_modules/.bin/tsc --noEmit`, `./node_modules/.bin/eslint`, `node --test lib/*.test.ts` (153 tests at the start), `python3 scripts/check-contrast.py` (from Task 1.1 on). Never `pnpm exec` in a worktree.
- **Environment:** no `DATABASE_URL` locally and this Mac's DNS refuses Neon hosts, so DB-backed pages render their empty or error states; no test may need a database. There is no DOM test library: logic goes in pure functions in `lib/`, tested with `node:test`; components are checked with the Playwright scripts. Headless Chromium plays YouTube but start offsets of about 59 s and later can hang there (an environment limit, not a bug): checks that need playback use early offsets and hooks off.
- **Not verifiable here, and stated as such:** real devices, screen readers, audibility, Safari and iOS.


---

## Decisions where the spec and the real code disagree or are silent

The spec was read against the code. These are the places where it needed a decision; every one is built into the tasks below.

1. **The built-in queue has no hooks.** `lib/queue.ts` carries no `start`/`end`, so the spec's "IN 1:12" on Slow R&B rows is not data. Rows show `IN m:ss` only for songs that really have a hook start (hand-set, or auto-picked and already known) and `FULL` otherwise. The "41 MIN WITH HOOKS" figure is shown only when **every** song has a whole hook (`hookMinutes` in `lib/setlist.ts`): the lists carry no durations, so a partial sum would pass for the whole set's. For Slow R&B it is therefore left out. If the owner wants IN times on the built-in rooms, that is data entry in `lib/queue.ts` (hand-set `start`/`end` on the singles), outside this plan.
2. **Forecast has 4 rooms, not 5** (`lib/forecast.ts`). The card says `${FORECAST.length} rooms that follow the weather`.
3. **`NowPlaying` is on the spec's removal list, but Forecast uses it** (and `Transport`'s `Seek` and `Controls`, which the spec does not mention). Forecast gets its own inline title, artist and time line; `Transport.tsx` stays, restyled, with `HookStrip` removed from `Seek`.
4. **`Cover` is "folded into `SetRow`"**, but the picker needs thumbnails too. A small `Thumb` component (Foundation) replaces `Cover` for `SetRow`, `RoomCard` and `PreviewPanel`.
5. **`HookSwitch` moves from stream 4 to Foundation**, because both the set (stream 2) and the picker (stream 3) consume it. It has two looks: `pill` (header) and `toggle` (the picker footer's switch with its line). It always renders (it used to hide when no track had a cue); it takes no `tracks` prop.
6. **Curated and Global previews come from the server page, not a lazy fetch.** `app/page.tsx` already has to read both lists for the counts and the covers (the first track of each of the first three lists), and the same data holds the first list's first three songs, so one query each (ISR, an hour, like `/curated` and `/global`) is cheaper than a client fetch per room. Only **Yours** is fetched lazily (`GET /api/playlists/[code]`, the existing route, for the first three saved lists), because it lives in `localStorage`. With no database the server answers null and the cards show a plain description instead of a count; there is never error text on the picker.
7. **Heat is fetched whenever the page opted in to auto-pick, hooks on or off**, and for hand-set songs too (their cue wins the window, the bars still draw). `SetScreen` always passes `autoPick: true`, including the built-in room: sets over 15 minutes are never cut by the server, the singles get hooks. Cue requests keep their old rule (only with hooks on).
8. **Play full is a toggle for the current song.** In single mode (iPhone, iPad) the engine hands the hook's end to YouTube at load, so lifting it reloads; the reload resumes at the playhead (`resumeAt`), not at the hook's start.
9. **Seek on a drag happens on release.** The playhead follows the pointer while it is down; one seek is sent on pointer up. (Seeking 60 times a second would hammer the iframe.) Keys (Left, Right, Home, End) seek at once and stop propagating, because the page's own handler treats Left and Right as previous and next track.
10. **No error colour.** The spec's token table has no danger colour. Errors are plain sentences in a card, announced with `role="alert"` or `role="status"`, with a small icon so they do not rely on colour.
11. **`lib/heat.ts` and `lib/setlist.ts` land early ("Wave 0")** because stream 3 (preview bars, IN tags) and stream 4 (song counts) import them. They are the first two tasks of stream 2 and have no UI.
12. **The preview panel renders twice** (one `hidden lg:block` in the right column, one `lg:hidden` under the selected card). Data fetching lives in the parent, so the copy costs only DOM; `display: none` takes it out of the accessibility tree.
13. **The spec's contrast figures** ("about 16:1", "about 5.6:1") measure 17.0:1 and 5.31:1; the script and `DESIGN.md` state the measured values.
14. **`/playlists?link=`** is the hand-off from the picker's "Paste a link" to the existing create flow. `pasteTarget` (stream 3) builds it, `Playlists` (stream 4) reads it through `useSearchParams` inside a Suspense boundary so the page stays static.

## File structure

Streams own disjoint files. Anything not listed is untouched.

**Foundation (`feat/naux-foundation`)** owns the kit and the swap of the theme:
- Create: `scripts/check-contrast.py` (replaces the old one), `DESIGN.md` (replaces v2), `components/Pill.tsx`, `components/TopBar.tsx`, `components/Thumb.tsx`
- Modify: `app/globals.css` (tokens, kit, legacy aliases, per-stream marker sections), `app/layout.tsx`, `lib/theme.ts`, `lib/markImage.tsx`, `app/icon.tsx`, `app/manifest.ts`, `components/HookSwitch.tsx`, `components/SiteChrome.tsx` (becomes a thin legacy wrapper around `TopBar`), `components/PlayerShell.tsx` (two small edits), `lib/queue.ts` (adds `SLOW_RNB`), `package.json` and `pnpm-lock.yaml` (`geist` removed)
- Delete: `components/ThemeSwitch.tsx`

**Stream 2 (`feat/naux-set`)** owns the set screen and the heat:
- Create: `lib/heat.ts` (+ test), `lib/setlist.ts` (+ test), `lib/playFull.ts` (+ test), `components/BarStrip.tsx`, `components/SetRow.tsx`, `components/CoverWash.tsx`, `components/SetScreen.tsx`, `app/room/[id]/page.tsx`
- Modify: `lib/peak.ts`, `app/api/peak/route.ts`, `lib/autoCue.ts`, `lib/autoCues.ts`, `lib/useQueue.ts`, `app/p/[code]/page.tsx`, the tests `lib/peak.test.ts`, `lib/autoCue.test.ts`, `lib/autoCues.test.ts`, `lib/deckEngine.test.ts` (additions only), `app/globals.css` (only between `STREAM2` markers)
- Must not touch: anything in `components/` other than its own, `README.md`, `lib/deckEngine.ts`, `lib/useDecks.ts`, `components/Decks.tsx`.

**Stream 3 (`feat/naux-picker`)** owns the picker:
- Create: `lib/rooms.ts` (+ test), `lib/useYours.ts`, `components/RoomCard.tsx`, `components/PreviewPanel.tsx`, `components/PasteCard.tsx`, `components/PickScreen.tsx`
- Modify: `app/page.tsx`, `app/globals.css` (only between `STREAM3` markers)
- Must not touch: `lib/heat.ts`, `lib/setlist.ts` (it imports them), `components/Pill.tsx`, `components/TopBar.tsx`, `components/HookSwitch.tsx`.

**Stream 4 (`feat/naux-pages`)** owns every other page and the deletions:
- Create: `components/SongLists.tsx`, `components/IconButton.tsx`
- Modify: `components/States.tsx`, `components/PlaylistIndex.tsx`, `components/Playlists.tsx`, `components/Switch.tsx`, `components/HookEditor.tsx`, `components/PlaylistEditor.tsx`, `components/Forecast.tsx`, `components/Decks.tsx`, `components/Transport.tsx`, `components/YouTubePlayer.tsx`, `components/Backdrop.tsx`, `lib/backdrops.ts`, `app/error.tsx`, `app/not-found.tsx`, `app/p/[code]/loading.tsx`, `public/sw.js`, `README.md`, `app/globals.css` (between `STREAM4` markers, and the legacy blocks it deletes)
- Delete: `components/Stage.tsx`, `PlayerShell.tsx`, `Room.tsx`, `TrackList.tsx`, `Wave.tsx`, `Ambient.tsx`, `Art.tsx`, `NowPlaying.tsx`, `Cover.tsx`, `Eq.tsx`, `HookStrip.tsx`, `Grooves.tsx`, `Mark.tsx`, `SiteChrome.tsx`, `lib/wave.ts`, `lib/wave.test.ts`, and the legacy token aliases and utilities in `app/globals.css`
- Must not touch: `app/page.tsx`, `app/p/[code]/page.tsx`, `lib/useQueue.ts`, the new set and picker components.

**Contract between the streams** (names are exact; later tasks quote them):

| From | Name | Shape |
|---|---|---|
| Foundation | CSS variables | `--ink --accent --card --line --line-soft --text --text-2 --text-3 --accent-wash --accent-glow --bar-off --bar-on --playhead-glow` |
| Foundation | Tailwind names | colours `ink accent card line line-soft fg fg-2 fg-3 accent-wash bar-off bar-on`; radii `rounded-sm` 12, `rounded-md` 16, `rounded-lg` 20, `rounded-full`; `shadow-glow`, `shadow-playhead`; `font-display`, `font-sans`; sizes `text-page text-set text-card-name text-btn text-time` |
| Foundation | CSS classes | `frame display kicker cap card pill pill-solid pill-outline pill-accent input toggle skip`; `card` reads `data-selected="true"`, `data-current="true"`, `data-dashed="true"`; `toggle` reads `data-on="true"` |
| Foundation | `Pill`, `PillLink`, `pillClass` | `Pill({ variant?: "solid" \| "outline" \| "accent", className?, ...buttonProps })`; `PillLink({ variant?, className?, ...LinkProps })`; `pillClass(variant?, extra?)`; `PillVariant` |
| Foundation | `TopBar`, `NavLink` | `TopBar({ step?: string, links?: NavLink[], children?: ReactNode })`; `NavLink = { href; label; external?; hideOnMobile? }` |
| Foundation | `HookSwitch` | `HookSwitch({ variant?: "pill" \| "toggle", className? })`, no `tracks` prop |
| Foundation | `Thumb` | `Thumb({ id: string, className?, eager? })` |
| Foundation | `SLOW_RNB` | `{ id: "slow-rnb", name: "Slow R&B" }` in `lib/queue.ts` |
| Stream 2 | `lib/heat.ts` | `BAR_COUNT, MIN_BAR, KEY_STEP_S, BarState, HookWindow, toBars, seededBars, barStates, seekFromPointer, seekFromKey, flagPercents, playheadPercent` |
| Stream 2 | `lib/setlist.ts` | `inTag(cue, hooks): string`, `hookMinutes(cues): number \| null`, `songCount(n): string` |
| Stream 2 | `useQueue` additions | `effective: Track[]`, `heat: number[] \| null`, `playFull: boolean`, `setPlayFull(on: boolean)`, `video: { elapsed, duration, seek }` |
| Stream 3 | `pasteTarget(text)` | `{ href: "/playlists?link=<encoded>" } \| { error }`; read by stream 4's `Playlists` |
| Stream 3 | `summarizeLists`, `ListRoomData` | server page to client picker |

**Merge order:** Foundation first. Then Wave 0 (Tasks 2.1 and 2.2, the pure `heat` and `setlist` helpers). Then streams 2, 3 and 4 phase A in parallel. Then stream 4 phase B (Tasks 4.4 to 4.6, the deletions), which starts only after streams 2 and 3 are merged, because the old `Stage` and `Room` are still imported by `app/page.tsx` and `app/p/[code]/page.tsx` until then. Then Task 5.1.

## Parallel execution

Worktrees live under `/Users/apple/Corsw/.wt/lokey/<name>`. `feat/lokey-v2` is checked out at `/Users/apple/Corsw/.wt/lokey/v2`, so every merge into it is run there. **A new worktree needs a real `node_modules`: run `pnpm install` inside it (about 10 seconds). Never symlink `node_modules`, never run `pnpm exec`; use `./node_modules/.bin/<tool>`.**

```bash
# Foundation (first). Run from the v2 worktree.
cd /Users/apple/Corsw/.wt/lokey/v2
git worktree add /Users/apple/Corsw/.wt/lokey/naux-foundation -b feat/naux-foundation feat/lokey-v2
cd /Users/apple/Corsw/.wt/lokey/naux-foundation
pnpm install --frozen-lockfile
```

Expected: `Done in` a few seconds, and `ls -d node_modules` prints a real directory (`ls -ld node_modules` does not start with `l`).

```bash
# After the Foundation is merged into feat/lokey-v2 (the merge command is in Task 1.3 step 9): stream 2 first.
cd /Users/apple/Corsw/.wt/lokey/v2
git worktree add /Users/apple/Corsw/.wt/lokey/naux-set -b feat/naux-set feat/lokey-v2
(cd /Users/apple/Corsw/.wt/lokey/naux-set && pnpm install --frozen-lockfile)

# After Wave 0 is merged (the merge command is in Task 2.2 step 5): streams 3 and 4.
cd /Users/apple/Corsw/.wt/lokey/v2
git worktree add /Users/apple/Corsw/.wt/lokey/naux-picker -b feat/naux-picker feat/lokey-v2
git worktree add /Users/apple/Corsw/.wt/lokey/naux-pages  -b feat/naux-pages  feat/lokey-v2
for w in naux-picker naux-pages; do (cd /Users/apple/Corsw/.wt/lokey/$w && pnpm install --frozen-lockfile); done
```

Stream 2 does Tasks 2.1 and 2.2 first; those two are merged into `feat/lokey-v2` (Wave 0) before the other two worktrees are created, so streams 3 and 4 start with `lib/heat.ts` and `lib/setlist.ts` in place. Stream 4 phase B starts with `git merge feat/lokey-v2` inside `naux-pages` once streams 2 and 3 are merged.

Browser checks need a production server per worktree. Use these ports so parallel streams never collide: Foundation 3310, set 3320, picker 3330, pages 3340, integration 3350. Start one, and stop only the one you started:

```bash
./node_modules/.bin/next build && (./node_modules/.bin/next start -p 3320 > /tmp/lokey-3320.log 2>&1 & echo $! > /tmp/lokey-3320.pid)
# ... checks ...
kill "$(cat /tmp/lokey-3320.pid)"
```

The Playwright scripts are in Appendix A, B and C. Write them once to `/Users/apple/Corsw/inbox/lokey-checks/` (`mkdir -p` it first; `inbox/` is the gitignored drop zone and nothing here goes in a repo). `PW_NODE_MODULES` and `CHROME_PATH` override where Playwright and Chromium live; the defaults are this Mac's.

**Conventions for every task**
- Commits use the repo's own identity (Corsw-dev); do not set a repo-local one. Conventional messages (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`).
- The **Fact-Forcing Gate** hook may demand a short statement before the first creation of a file. Answer it with three facts, then retry the same call: the file's callers (who imports it), that nothing already in the repo duplicates it, and the user's instruction verbatim. It can also stop `rm -rf` and `git reset --hard`; nothing in this plan needs them (deletions use `git rm`).
- If `tsc` reports `PageProps`/route type errors, run `./node_modules/.bin/next typegen` first.
- Test steps say "Expected: FAIL" before the implementation exists. Do not skip that run: it proves the test can fail.
- Existing tests are never edited, only added to.


---

# Stream 1: Foundation

Worktree `/Users/apple/Corsw/.wt/lokey/naux-foundation`, branch `feat/naux-foundation` from `feat/lokey-v2`. Small, and everything else waits for it. It swaps the theme (tokens, fonts, icons), adds the kit that the other streams consume, and keeps the pages that have not moved yet readable through a clearly marked legacy alias block that Task 4.6 deletes. It may not touch anything outside the files listed in "File structure".

### Task 1.1: Contrast check, token file and DESIGN.md

**Files:**
- Create: `scripts/check-contrast.py` (replaces the old script), `DESIGN.md` (replaces the v2 document)
- Modify: `app/globals.css`, `lib/theme.ts` (additive: the old exports stay until Task 1.2)

**Interfaces:**
- Consumes: nothing.
- Produces: the CSS variables, Tailwind names and CSS classes listed in the contract table (`frame display kicker cap card pill pill-solid pill-outline pill-accent input toggle`), the marker comments `/* STREAM2:START */ ... /* STREAM4:END */` that later streams fill, a `/* LEGACY:START */ ... /* LEGACY:END */` block that Task 4.6 deletes, and `THEME` in `lib/theme.ts`.

- [ ] **Step 1: Write the failing check**

The check is the test for this task: it reads the TOKENS block of `app/globals.css`, so it fails until the new tokens exist.

```python
#!/usr/bin/env python3
"""Verify Lokey's design tokens (NAUX-style UI, DESIGN.md).

Reads the TOKENS block of app/globals.css, so the running app is what gets
checked. Exit 1 on any failure. Run: python3 scripts/check-contrast.py

What it checks
  1. WCAG contrast of every text/surface pair in the token table. Translucent
     colours are composited over the surface they sit on first.
  2. --text-3 stays at or above 50% white (the floor for 12px text on ink).
  3. DESIGN.md lists the same token values as app/globals.css, byte for byte.
  4. lib/theme.ts (icons, manifest, theme-color) holds the same ink and accent.
  5. No raw hex colours in .ts/.tsx outside lib/theme.ts (they belong in the
     token file, which is globals.css, or in lib/theme.ts).
"""
# ponytail: regex over one known block; move to a CSS parser only if the tokens leave globals.css
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSS = (ROOT / "app/globals.css").read_text()
DOC = (ROOT / "DESIGN.md").read_text()
THEME_TS = (ROOT / "lib/theme.ts").read_text()

fails = 0


def fail(msg):
    global fails
    fails += 1
    print(f"FAIL: {msg}")


def tokens():
    m = re.search(r"/\* TOKENS:START \*/(.*?)/\* TOKENS:END \*/", CSS, re.S)
    if not m:
        sys.exit("cannot find the TOKENS:START / TOKENS:END markers in app/globals.css")
    return {k: v.strip() for k, v in re.findall(r"--([\w-]+):\s*([^;]+);", m.group(1))}


def parse(value):
    """(r, g, b, a) for #RRGGBB or rgba(r, g, b, a); None for anything else (a shadow)."""
    m = re.fullmatch(r"#([0-9A-Fa-f]{6})", value)
    if m:
        h = m.group(1)
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 1.0)
    m = re.fullmatch(r"rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)", value)
    if m:
        return (int(m[1]), int(m[2]), int(m[3]), float(m[4]))
    return None


def over(fg, bg):
    """fg (with alpha) composited over the opaque colour bg, as r, g, b."""
    a = fg[3]
    return tuple(fg[i] * a + bg[i] * (1 - a) for i in range(3))


def lum(rgb):
    c = [x / 255 for x in rgb[:3]]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def ratio(a, b):
    hi, lo = sorted((lum(a), lum(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


T = tokens()
for need in ("ink", "accent", "card", "line", "line-soft", "text", "text-2", "text-3", "accent-wash", "accent-glow"):
    if need not in T:
        fail(f"token --{need} is missing from the TOKENS block")
if fails:
    sys.exit(1)

C = {k: parse(v) for k, v in T.items()}
ink = C["ink"][:3]
surfaces = {
    "ink": ink,
    "card": over(C["card"], ink),
    "accent-wash": over(C["accent-wash"], ink),
}

# (what, foreground token, surfaces it sits on, minimum ratio)
RULES = [
    ("primary text", "text", ["ink", "card", "accent-wash"], 4.5),
    ("secondary text", "text-2", ["ink", "card", "accent-wash"], 4.5),
    ("tertiary text", "text-3", ["ink", "card", "accent-wash"], 4.5),
    ("accent text", "accent", ["ink", "card", "accent-wash"], 4.5),
    ("focus outline", "accent", ["ink", "card"], 3.0),
]
rows = []
for what, fg, on, need in RULES:
    for name in on:
        bg = surfaces[name]
        r = ratio(over(C[fg], bg), bg)
        rows.append((what, fg, name, r, need))
        if r < need:
            fail(f"{what}: --{fg} on {name} = {r:.2f} (need {need})")

# Text on the accent fill (the primary button).
r = ratio(ink, C["accent"][:3])
rows.append(("text on the accent fill", "ink", "accent", r, 4.5))
if r < 4.5:
    fail(f"text on the accent fill: --ink on --accent = {r:.2f} (need 4.5)")

# The floor: 12px text on ink must never go below 50% white.
if C["text-3"][3] < 0.5:
    fail(f"--text-3 is {C['text-3'][3]:.0%} white; the floor is 50%")

for name, fg, bg, r, need in rows:
    print(f"{'ok  ' if r >= need else 'FAIL'} {name}: --{fg} on {bg} = {r:.2f}")
print(f"info: --line over ink = {ratio(over(C['line'], ink), ink):.2f} (decorative edge; selection is carried by the accent border, fill and glow)")

# DESIGN.md must list exactly what the CSS holds.
def norm(s):
    return re.sub(r"\s+", " ", s.replace("`", "")).strip().lower()

doc_rows = dict(re.findall(r"^\|\s*`--([\w-]+)`\s*\|\s*`([^`]+)`", DOC, re.M))
for name, value in T.items():
    if name not in doc_rows:
        fail(f"DESIGN.md has no row for --{name}")
    elif norm(doc_rows[name]) != norm(value):
        fail(f"DESIGN.md says --{name} is {doc_rows[name]} but globals.css says {value}")
for name in doc_rows:
    if name not in T:
        fail(f"DESIGN.md lists --{name} but globals.css does not define it")

# lib/theme.ts holds the two literals that icons and the manifest cannot read from CSS.
for key, token in (("ink", "ink"), ("accent", "accent")):
    m = re.search(r"THEME = \{[^}]*\b" + key + r': "(#[0-9A-Fa-f]{6})"', THEME_TS)
    if not m or m.group(1).upper() != T[token].upper():
        fail(f"lib/theme.ts THEME.{key} != --{token} {T[token]}")

# No raw hex colours in code.
HEX = re.compile(r"#[0-9A-Fa-f]{6}(?:[0-9A-Fa-f]{2})?\b")
for path in sorted(list((ROOT / "app").rglob("*.ts*")) + list((ROOT / "components").rglob("*.ts*")) + list((ROOT / "lib").glob("*.ts*"))):
    rel = path.relative_to(ROOT).as_posix()
    if rel == "lib/theme.ts" or rel.endswith(".test.ts"):
        continue
    for n, line in enumerate(path.read_text().splitlines(), 1):
        if HEX.search(line):
            fail(f"raw hex colour in {rel}:{n}: {line.strip()[:80]}")

if "#000000" in CSS.upper():
    fail("pure black #000000 in globals.css")

print("OK: all token checks pass" if not fails else f"{fails} failure(s)")
sys.exit(1 if fails else 0)
```

- [ ] **Step 2: Run it to verify it fails**

Run: `python3 scripts/check-contrast.py; echo "exit=$?"`
Expected: FAIL, exit 1, with these eight lines (the old file has no such tokens):

```
FAIL: token --ink is missing from the TOKENS block
FAIL: token --card is missing from the TOKENS block
FAIL: token --line is missing from the TOKENS block
FAIL: token --line-soft is missing from the TOKENS block
FAIL: token --text is missing from the TOKENS block
FAIL: token --text-2 is missing from the TOKENS block
FAIL: token --text-3 is missing from the TOKENS block
FAIL: token --accent-glow is missing from the TOKENS block
exit=1
```

- [ ] **Step 3: Write the new head of `app/globals.css`**

Create `/Users/apple/Corsw/inbox/lokey-checks/globals-head.css` with this content. It is everything above the old file's "Type" section: the tokens, `@theme`, the legacy aliases, the base styles, the kit, and the empty per-stream sections.

```css
@import "tailwindcss";

/* ─── Tokens ──────────────────────────────────────────────────────────────────
   Lokey, NAUX-style: near-black, one lime accent, Anton and Inter. One theme,
   dark only. Source of truth: DESIGN.md. The values between the TOKENS markers
   must match the table in that file; scripts/check-contrast.py fails if they
   differ, and re-verifies every contrast pair.                                */
/* TOKENS:START */
:root {
  --ink: #070707;
  --accent: #C8FF00;
  --card: #0A0A0A;
  --line: rgba(255,255,255,.16);
  --line-soft: rgba(255,255,255,.10);
  --text: #FFFFFF;
  --text-2: rgba(255,255,255,.60);
  --text-3: rgba(255,255,255,.50);
  --accent-wash: rgba(200,255,0,.09);
  --accent-glow: 0 0 24px rgba(200,255,0,.16);
  --bar-off: rgba(255,255,255,.12);
  --bar-on: rgba(255,255,255,.70);
  --playhead-glow: 0 0 12px rgba(255,255,255,.90);
}
/* TOKENS:END */

@theme {
  --color-*: initial;
  --radius-*: initial;

  /* Display sizes (Anton). Page title 40 to 72px, set title 34 to 56px, card
     name 20 to 24px, buttons 17 to 20px. */
  --text-page: clamp(2.5rem, 5vw, 4.5rem);
  --text-page--line-height: 1;
  --text-set: clamp(2.125rem, 4vw, 3.5rem);
  --text-set--line-height: 0.98;
  --text-card-name: clamp(1.25rem, 1.6vw, 1.5rem);
  --text-card-name--line-height: 1;
  --text-btn: clamp(1.0625rem, 1.4vw, 1.25rem);
  --text-btn--line-height: 1;
  --text-time: 1.0625rem;
  --text-time--line-height: 1;

  /* 12 pills, buttons and tiles; 16 cards and rows; 20 the preview panel. */
  --radius-sm: 12px;
  --radius-md: 16px;
  --radius-lg: 20px;
  --radius-full: 9999px;

  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
}

@theme inline {
  --font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif;
  --font-display: var(--font-anton), "Arial Narrow", Impact, sans-serif;

  --color-ink: var(--ink);
  --color-accent: var(--accent);
  --color-card: var(--card);
  --color-line: var(--line);
  --color-line-soft: var(--line-soft);
  --color-fg: var(--text);
  --color-fg-2: var(--text-2);
  --color-fg-3: var(--text-3);
  --color-accent-wash: var(--accent-wash);
  --color-bar-off: var(--bar-off);
  --color-bar-on: var(--bar-on);
  --shadow-glow: var(--accent-glow);
  --shadow-playhead: var(--playhead-glow);
}

/* LEGACY:START
   Aliases that keep the pages not yet moved to the new look readable (dark and
   lime instead of the old zinc and amber). Nothing new may use these names.
   Task 4.9 deletes this block together with the components that need it. */
:root {
  --canvas: var(--ink);
  --surface: var(--card);
  --overlay: var(--card);
  --well: var(--card);
  --hairline: var(--line);
  --control: var(--line);
  --ink-1: var(--text);
  --ink-2: var(--text-2);
  --ink-3: var(--text-3);
  --ink-disabled: rgba(255,255,255,.35);
  --on-accent: var(--ink);
  --accent-strong: var(--accent);
  --secondary: var(--accent);
  --on-secondary: var(--ink);
  --secondary-strong: var(--accent);
  --secondary-wash: var(--accent-wash);
  --focus: var(--accent);
  --danger: var(--text);
  --scrim: rgba(7,7,7,.64);
  --accent-edge: none;
  --shadow-1: none;
  --shadow-2: none;
}

@theme {
  --font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;

  --text-display: clamp(2.25rem, 5vw, 3.5rem);
  --text-display--line-height: 1.05;
  --text-display--font-weight: 600;
  --text-display--letter-spacing: -0.03em;
  --text-title: 1.5rem;
  --text-title--line-height: 1.2;
  --text-title--font-weight: 600;
  --text-title--letter-spacing: -0.02em;
  --text-heading: 1rem;
  --text-heading--line-height: 1.35;
  --text-heading--font-weight: 600;
  --text-heading--letter-spacing: -0.01em;
  --text-body: 0.9375rem;
  --text-body--line-height: 1.5;
  --text-body-sm: 0.875rem;
  --text-body-sm--line-height: 1.4;
  --text-label: 0.8125rem;
  --text-label--line-height: 1.25;
  --text-label--font-weight: 500;
  --text-caption: 0.75rem;
  --text-caption--line-height: 1.35;
  --text-caption--font-weight: 500;
  --text-caption--letter-spacing: 0.01em;
  --text-overline: 0.75rem;
  --text-overline--line-height: 1.2;
  --text-overline--font-weight: 600;
  --text-overline--letter-spacing: 0.06em;
  --text-code: 1.25rem;
  --text-code--line-height: 1.2;

  --radius-control: 8px;
  --radius-card: 12px;
  --radius-sheet: 20px;
}

@theme inline {
  --color-canvas: var(--canvas);
  --color-surface: var(--surface);
  --color-overlay: var(--overlay);
  --color-well: var(--well);
  --color-hairline: var(--hairline);
  --color-control: var(--control);
  --color-ink-1: var(--ink-1);
  --color-ink-2: var(--ink-2);
  --color-ink-3: var(--ink-3);
  --color-ink-disabled: var(--ink-disabled);
  --color-on-accent: var(--on-accent);
  --color-accent-strong: var(--accent-strong);
  --color-secondary: var(--secondary);
  --color-on-secondary: var(--on-secondary);
  --color-secondary-strong: var(--secondary-strong);
  --color-secondary-wash: var(--secondary-wash);
  --color-focus: var(--focus);
  --color-danger: var(--danger);
  --color-scrim: var(--scrim);
  --shadow-1: var(--shadow-1);
  --shadow-2: var(--shadow-2);
}
/* LEGACY:END */

/* ─── Base ────────────────────────────────────────────────────────────────── */
/* No background on html: the body's propagates to the canvas, which is what
   lets Forecast's fixed backdrop (z-index -10) show above it. */
html {
  color-scheme: dark;
  scroll-behavior: smooth;
  scroll-padding-top: 64px;
}

body {
  background: var(--ink);
  color: var(--text);
  font-family: var(--font-sans);
  font-size: 1rem;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  accent-color: var(--accent);
  caret-color: var(--accent);
}

::selection {
  background: var(--accent);
  color: var(--ink);
}

/* One focus style everywhere: a 3px accent outline, 2px off the element. */
:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

/* The skip link is the first thing a keyboard reaches. */
.skip {
  position: absolute;
  left: 16px;
  top: -64px;
  z-index: 50;
  padding: 10px 16px;
  border-radius: 12px;
  background: var(--accent);
  color: var(--ink);
  font-weight: 600;
}
.skip:focus {
  top: 8px;
}

/* ─── Kit ─────────────────────────────────────────────────────────────────────
   The classes the screens are built from. Names are a contract: see the plan's
   Task 1.1 and DESIGN.md. Nothing here is page specific.                      */

/* Page column: 1200px, 16px gutters on a phone, 32px from 640px. */
@utility frame {
  width: 100%;
  max-width: 1200px;
  margin-inline: auto;
  padding-inline: 1rem;
  @media (min-width: 640px) {
    padding-inline: 2rem;
  }
}

/* Anton, always uppercase. Sizes come from text-page, text-set, text-card-name,
   text-btn and text-time. */
@utility display {
  font-family: var(--font-display);
  font-weight: 400;
  letter-spacing: 0.01em;
  text-transform: uppercase;
}

/* The accent overline above a title ("Now playing · 1 of 32"). */
@utility kicker {
  font-size: 0.75rem;
  line-height: 1;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--accent);
}

/* The quiet Anton caption ("On air", "Setlist · 32 songs"). */
@utility cap {
  font-family: var(--font-display);
  font-size: 0.8125rem;
  line-height: 1;
  font-weight: 400;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-3);
}

/* Card: 2px edge at 16% white, 16px radius. Selected = accent edge, accent
   wash and the glow. Current (a row in the setlist) = the same without the
   glow. Dashed = the "Paste a link" card. */
@utility card {
  background: var(--card);
  border: 2px solid var(--line);
  border-radius: 16px;
  transition:
    border-color 200ms var(--ease-standard),
    background-color 200ms var(--ease-standard),
    box-shadow 200ms var(--ease-standard);
  &[data-selected="true"] {
    border-color: var(--accent);
    background: var(--accent-wash);
    box-shadow: var(--accent-glow);
  }
  &[data-current="true"] {
    border-color: var(--accent);
    background: var(--accent-wash);
  }
  &[data-dashed="true"] {
    border-style: dashed;
    background: transparent;
  }
}

/* Pill: the button. Anton caps, 12px radius, 44px tall. Three looks:
   pill-solid (accent fill), pill-outline (white edge), pill-accent (accent edge). */
@utility pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 22px;
  border: 2px solid transparent;
  border-radius: 12px;
  font-family: var(--font-display);
  font-size: var(--text-btn);
  line-height: 1;
  font-weight: 400;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  white-space: nowrap;
  cursor: pointer;
  transition:
    transform 120ms var(--ease-standard),
    background-color 200ms var(--ease-standard),
    border-color 200ms var(--ease-standard),
    color 200ms var(--ease-standard);
  &:active:not(:disabled, [aria-disabled="true"]) {
    transform: scale(0.97);
  }
  &:disabled,
  &[aria-disabled="true"] {
    opacity: 0.4;
    cursor: not-allowed;
  }
}
@utility pill-solid {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--ink);
  &:hover:not(:disabled, [aria-disabled="true"]) {
    background: color-mix(in oklab, var(--accent) 88%, var(--text));
  }
}
@utility pill-outline {
  border-color: color-mix(in oklab, var(--text) 30%, transparent);
  color: var(--text);
  &:hover:not(:disabled, [aria-disabled="true"]) {
    border-color: var(--text-2);
  }
  &[aria-pressed="true"] {
    border-color: var(--accent);
    background: var(--accent-wash);
    color: var(--accent);
  }
}
@utility pill-accent {
  border-color: color-mix(in oklab, var(--accent) 60%, transparent);
  color: var(--accent);
  &:hover:not(:disabled, [aria-disabled="true"]) {
    background: var(--accent-wash);
  }
  &[aria-pressed="true"] {
    border-color: var(--accent);
    background: var(--accent-wash);
  }
}

/* Text field: 44px, card fill, 2px edge, 12px radius, 16px text. */
@utility input {
  width: 100%;
  min-height: 44px;
  padding: 0 14px;
  border: 2px solid var(--line);
  border-radius: 12px;
  background: var(--card);
  color: var(--text);
  font-size: 1rem;
  line-height: 1.5;
  transition: border-color 200ms var(--ease-standard);
  &::placeholder {
    color: var(--text-3);
  }
  &:focus-visible {
    border-color: var(--accent);
  }
  &[aria-invalid="true"] {
    border-color: var(--text-2);
  }
}

/* The switch track (42 x 24). Put data-on="true" on it when it is on. */
@utility toggle {
  position: relative;
  display: inline-block;
  flex: none;
  width: 42px;
  height: 24px;
  border: 2px solid var(--line);
  border-radius: 9999px;
  background: var(--bar-off);
  transition:
    background-color 200ms var(--ease-standard),
    border-color 200ms var(--ease-standard);
  &::after {
    content: "";
    position: absolute;
    left: 3px;
    top: 3px;
    width: 14px;
    height: 14px;
    border-radius: 9999px;
    background: var(--text-2);
    transition:
      transform 200ms var(--ease-standard),
      background-color 200ms var(--ease-standard);
  }
  &[data-on="true"] {
    border-color: var(--accent);
    background: var(--accent);
  }
  &[data-on="true"]::after {
    transform: translateX(18px);
    background: var(--ink);
  }
}

/* Reduced motion: no press scale, no glow or colour transitions, no loops. */
@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }
  *,
  *::before,
  *::after {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
  .pill:active {
    transform: none !important;
  }
}

/* ─── Per-stream sections ─────────────────────────────────────────────────────
   Each stream adds CSS only between its own markers, so parallel branches never
   touch the same lines of this file. */
/* STREAM2:START */
/* STREAM2:END */

/* STREAM3:START */
/* STREAM3:END */

/* STREAM4:START */
/* STREAM4:END */
```

Then build the new `app/globals.css` from that head plus the old file's untouched tail (from its "Type" section down: the legacy buttons, chips, seek bar, loading, motion and the Forecast scenery, which later tasks remove one by one):

```bash
{ cat /Users/apple/Corsw/inbox/lokey-checks/globals-head.css; echo; git show a83a57f:app/globals.css | sed -n '189,$p'; } > app/globals.css
grep -n "STREAM2:START\|LEGACY:START\|/\* ─── Type\|/\* ─── Scenery" app/globals.css
```

Expected: four matching lines, `LEGACY:START` and `STREAM2:START` from the head, then `/* ─── Type` and `/* ─── Scenery` from the old tail, in that order.

- [ ] **Step 4: Write the new `DESIGN.md`**

Replace the whole file (it is the short document of spec section 3; the check script compares its two tables to the CSS):

```markdown
# Lokey design system (NAUX-style)

Near-black, one lime accent, huge condensed caps, big rounded outlined cards, pill buttons, and a bar strip as the timeline. Dark only. Values are NAUX's own, read from its stylesheet. `app/globals.css` holds the tokens; `scripts/check-contrast.py` fails if this file and the CSS disagree.

## Tokens

CSS variables in `app/globals.css`, exposed to Tailwind v4 through `@theme inline`.

| Token | Value | Use |
|---|---|---|
| `--ink` | `#070707` | page background, text on accent |
| `--accent` | `#C8FF00` | the one accent: primary button, selected card, current row, played bars, IN/OUT flags, focus ring |
| `--card` | `#0A0A0A` | card fill |
| `--line` | `rgba(255,255,255,.16)` | 2px borders |
| `--line-soft` | `rgba(255,255,255,.10)` | list row dividers |
| `--text` | `#FFFFFF` | primary text |
| `--text-2` | `rgba(255,255,255,.60)` | secondary |
| `--text-3` | `rgba(255,255,255,.50)` | tertiary (floor: never below 50%; 12px text on ink needs it) |
| `--accent-wash` | `rgba(200,255,0,.09)` | selected card and current row fill |
| `--accent-glow` | `0 0 24px rgba(200,255,0,.16)` | selected card only |
| `--bar-off` | `rgba(255,255,255,.12)` | bar outside the hook window |
| `--bar-on` | `rgba(255,255,255,.70)` | bar inside the window, not yet played |
| `--playhead-glow` | `0 0 12px rgba(255,255,255,.90)` | the playhead line |

Tailwind names: `bg-ink text-ink`, `bg-accent text-accent border-accent`, `bg-card`, `border-line border-line-soft`, `text-fg text-fg-2 text-fg-3`, `bg-accent-wash`, `bg-bar-off bg-bar-on`, `shadow-glow shadow-playhead`. The default Tailwind palette is switched off, so nothing else exists.

## Type

- **Anton** for display: titles, card names, buttons, indexes, times, flags. Always uppercase (the `display` class). **Inter** 400, 500, 600 for everything else. Both through `next/font/google` with `display: swap`.
- Sizes by `clamp()`: `text-page` 40 to 72px, `text-set` 34 to 56px, `text-card-name` 20 to 24px, `text-btn` 17 to 20px, `text-time` 17px.

## Shape and motion

- Radii: `rounded-sm` 12 (pills, buttons, tiles, fields), `rounded-md` 16 (cards, rows), `rounded-lg` 20 (the preview panel), `rounded-full` (switches).
- Cards are `card`: 2px border at `--line`, selected = accent border, accent wash, glow.
- Glow only on the selected card and the playhead.
- 200ms for border and background on selection, press scale 0.97 on pills. No spinners. `prefers-reduced-motion` removes the glow transition, the press scale and every loop.

## Accessibility

- One focus style: 3px solid accent outline, 2px offset, on every interactive element.
- Targets at least 44px.
- Lime on ink is about 17:1. `--text-3` on ink is about 5.3:1. The check script covers every pair in the table.

## Kit

`frame` (page column), `display`, `kicker`, `cap`, `card`, `pill` with `pill-solid`, `pill-outline`, `pill-accent`, `input`, `toggle`. React: `Pill`, `PillLink`, `TopBar`, `HookSwitch`.

## Rules

- No raw hex outside `app/globals.css` and `lib/theme.ts`. The Forecast scenery gradients and the YouTube thumbnails are the only other colours.
- No second accent, no light theme.
- YouTube: both players are always visible, at least 200 by 200, nothing drawn over either, controls on, iframes never reparented (a swap changes grid placement only).
```

- [ ] **Step 5: Add `THEME` to `lib/theme.ts`**

Append to the end of `lib/theme.ts` (the old `NIGHT`, `DAY`, `THEME_KEY` stay until Task 1.2 so nothing breaks in between):

```ts

/** The two colours of the NAUX-style UI. Mirror `--ink` and `--accent` in
 *  `app/globals.css`; `scripts/check-contrast.py` fails if they drift. */
export const THEME = { ink: "#070707", accent: "#C8FF00" } as const;
```

- [ ] **Step 6: Run the check to verify it passes, then the gates**

Run: `python3 scripts/check-contrast.py`
Expected: fifteen lines starting `ok   ` (for example `ok   tertiary text: --text-3 on ink = 5.31`, `ok   accent text: --accent on ink = 17.04`), the `info: --line over ink = 1.50 ...` line, and `OK: all token checks pass`.

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no output from tsc and eslint, then `# tests 153`, `# pass 153`, `# fail 0`.

- [ ] **Step 7: Commit**

```bash
git add scripts/check-contrast.py DESIGN.md app/globals.css lib/theme.ts
git commit -m "feat(design): NAUX tokens, kit classes and the contrast check"
```

### Task 1.2: Fonts, layout, icons: one dark theme

**Files:**
- Modify: `app/layout.tsx`, `lib/theme.ts`, `lib/markImage.tsx`, `app/icon.tsx`, `app/manifest.ts`, `components/SiteChrome.tsx`, `components/PlayerShell.tsx`, `package.json`, `pnpm-lock.yaml`
- Delete: `components/ThemeSwitch.tsx`

**Interfaces:**
- Consumes: `THEME` from Task 1.1.
- Produces: `next/font/google` variables `--font-anton` and `--font-inter` on `<html>` (read by `--font-display` and `--font-sans` in the CSS); `viewport.themeColor` `#070707`; a mark drawn lime on ink in every generated icon; no day theme, no `.dark` class, no no-flash script, no `geist`.

- [ ] **Step 1: Replace `app/layout.tsx`**

```tsx
import type { Metadata, Viewport } from "next";
import { Anton, Inter } from "next/font/google";
import { ServiceWorker } from "@/components/ServiceWorker";
import { THEME } from "@/lib/theme";
import "./globals.css";

// Anton is the display face (always set uppercase), Inter is everything else.
// `display: swap` shows text at once in the fallback and swaps when the font
// arrives. Both land on the <html> element as CSS variables that
// `app/globals.css` reads (--font-anton, --font-inter).
const anton = Anton({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-anton" });
const inter = Inter({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const title = "Lokey · Slow R&B, sessions & sets";
const description =
  "A listening room for slow R&B — DJ sessions, radio sets, and late-night singles. Plus Forecast, where you pick the weather and watch it. No login, no algorithm, nothing to sign up for. A sample build by Scene.";

export const metadata: Metadata = {
  title,
  description,
  applicationName: "Lokey",
  openGraph: { title, description, type: "website", siteName: "Lokey" },
  twitter: { card: "summary_large_image", title, description },
  appleWebApp: { capable: true, title: "Lokey" },
};

/** Paints the browser and OS chrome the colour of the page, so an installed
 *  window has no seam above it. One theme, dark only. */
export const viewport: Viewport = {
  themeColor: THEME.ink,
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${anton.variable} ${inter.variable} antialiased`}>
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
```

- [ ] **Step 2: Finish `lib/theme.ts`**

Replace the whole file. The old `NIGHT`, `DAY`, `THEME_KEY` and `ThemeChoice` go; their only users (the old layout, the icons, `ThemeSwitch`) are changed in this task.

```ts
/** The two colours that have to exist as literals because the thing reading
 *  them cannot read a CSS variable: generated icons (Satori), the web manifest
 *  and the browser's theme-color meta.
 *
 *  Everything else uses the tokens in `app/globals.css`. These values mirror
 *  `--ink` and `--accent` there; `scripts/check-contrast.py` fails if they drift. */
export const THEME = { ink: "#070707", accent: "#C8FF00" } as const;
```

- [ ] **Step 3: Draw the icons and the manifest from `THEME`**

Apply these three diffs (`git apply` from the repo root, or make the same edits by hand):

```diff
diff --git a/lib/markImage.tsx b/lib/markImage.tsx
index 68f55a2..0d5eb60 100644
--- a/lib/markImage.tsx
+++ b/lib/markImage.tsx
@@ -1,4 +1,4 @@
-import { NIGHT } from "./theme";
+import { THEME } from "./theme";
 
 /** The door-ajar mark, drawn for Satori (`next/og`) rather than as SVG.
  *
@@ -6,8 +6,8 @@ import { NIGHT } from "./theme";
  *  boxes. Kept here rather than copied into each icon route, because three
  *  drifting copies of a logo is how a brand ends up with three logos.
  *
- *  One colour: the Night canvas tile with the mark in Night ink. The literals
- *  live in `lib/theme.ts`, because generated icons cannot read CSS variables.
+ *  Two colours: the lime mark on the ink tile. The literals live in
+ *  `lib/theme.ts`, because generated icons cannot read CSS variables.
  *
  *  `scale` is the fraction of the canvas the mark occupies. PWA icons want it
  *  small enough that a maskable circle crop can't clip the mark — the safe zone
@@ -28,7 +28,7 @@ export function markImage(size: number, scale = 0.55) {
         width: "100%",
         height: "100%",
         display: "flex",
-        background: NIGHT.canvas,
+        background: THEME.ink,
         position: "relative",
       }}
     >
@@ -40,7 +40,7 @@ export function markImage(size: number, scale = 0.55) {
           width: doorW,
           height: h,
           borderRadius: radius,
-          background: NIGHT.ink,
+          background: THEME.accent,
         }}
       />
       <div
@@ -51,7 +51,7 @@ export function markImage(size: number, scale = 0.55) {
           width: edgeW,
           height: h,
           borderRadius: radius,
-          background: NIGHT.ink,
+          background: THEME.accent,
         }}
       />
     </div>
```

```diff
diff --git a/app/icon.tsx b/app/icon.tsx
index 5b6b0cc..a6ecf66 100644
--- a/app/icon.tsx
+++ b/app/icon.tsx
@@ -1,5 +1,5 @@
 import { ImageResponse } from "next/og";
-import { NIGHT } from "@/lib/theme";
+import { THEME } from "@/lib/theme";
 
 export const size = { width: 32, height: 32 };
 export const contentType = "image/png";
@@ -18,7 +18,7 @@ export default function Icon() {
           width: "100%",
           height: "100%",
           display: "flex",
-          background: NIGHT.canvas,
+          background: THEME.ink,
           borderRadius: 7,
           position: "relative",
         }}
@@ -31,7 +31,7 @@ export default function Icon() {
             width: 12,
             height: 22,
             borderRadius: 2,
-            background: NIGHT.ink,
+            background: THEME.accent,
           }}
         />
         <div
@@ -42,7 +42,7 @@ export default function Icon() {
             width: 4,
             height: 22,
             borderRadius: 2,
-            background: NIGHT.ink,
+            background: THEME.accent,
           }}
         />
       </div>
```

```diff
diff --git a/app/manifest.ts b/app/manifest.ts
index 2b7bc1b..89f22e0 100644
--- a/app/manifest.ts
+++ b/app/manifest.ts
@@ -1,5 +1,5 @@
 import type { MetadataRoute } from "next";
-import { NIGHT } from "@/lib/theme";
+import { THEME } from "@/lib/theme";
 
 export default function manifest(): MetadataRoute.Manifest {
   return {
@@ -10,8 +10,8 @@ export default function manifest(): MetadataRoute.Manifest {
     start_url: "/",
     scope: "/",
     display: "standalone",
-    background_color: NIGHT.canvas,
-    theme_color: NIGHT.canvas,
+    background_color: THEME.ink,
+    theme_color: THEME.ink,
     orientation: "any",
     categories: ["music", "entertainment"],
     icons: [
```

- [ ] **Step 4: Remove `ThemeSwitch` and the two places that render it**

```bash
git rm components/ThemeSwitch.tsx
```

```diff
diff --git a/components/SiteChrome.tsx b/components/SiteChrome.tsx
index c4d1bc5..93a8f65 100644
--- a/components/SiteChrome.tsx
+++ b/components/SiteChrome.tsx
@@ -2,7 +2,6 @@ import Link from "next/link";
 import type { ReactNode } from "react";
 import { ExternalLink } from "lucide-react";
 import { Mark } from "./Mark";
-import { ThemeSwitch } from "./ThemeSwitch";
 
 export type NavLink = {
   href: string;
@@ -90,10 +89,8 @@ export function SiteHeader({
   );
 }
 
-/** The footer carries the theme control, so it is one place on every page that
- *  has a footer. `children` is the page's own line or links. On the listening
- *  shell the dock carries the control from `lg`, so the footer is a phone-only
- *  bar there (`mobileOnly`). */
+/** `children` is the page's own line or links. On the listening shell the
+ *  footer is a phone-only bar (`mobileOnly`). */
 export function SiteFooter({
   children,
   mobileOnly = false,
@@ -105,7 +102,6 @@ export function SiteFooter({
     <footer className={`mt-auto border-t border-hairline ${mobileOnly ? "lg:hidden" : ""}`}>
       <div className={`${frame("full")} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3`}>
         <div className="flex min-w-0 flex-wrap items-center gap-x-4 text-label text-ink-2">{children}</div>
-        <ThemeSwitch name={mobileOnly ? "theme-footer" : "theme"} />
       </div>
     </footer>
   );
```

```diff
diff --git a/components/PlayerShell.tsx b/components/PlayerShell.tsx
index 8dba5b3..e9854b8 100644
--- a/components/PlayerShell.tsx
+++ b/components/PlayerShell.tsx
@@ -9,7 +9,6 @@ import { Deck, UpNext } from "./Decks";
 import { HookSwitch } from "./HookSwitch";
 import { NowPlaying } from "./NowPlaying";
 import { SiteFooter, SiteHeader, pageFrame, type NavLink } from "./SiteChrome";
-import { ThemeSwitch } from "./ThemeSwitch";
 import { TrackList } from "./TrackList";
 import { Wave } from "./Wave";
 import { Controls, Seek } from "./Transport";
@@ -157,12 +156,9 @@ export function PlayerShell({ queue, tracks, links, meta, title, railTitle, foot
             </div>
           </div>
 
-          {/* The Hooks switch, beside the theme control. It renders nothing when no
-              track has a cue. Below lg it has the row to itself (the theme control
-              is in the footer there). */}
+          {/* The Hooks switch. It renders nothing when no track has a cue. */}
           <div className="flex items-center justify-end gap-3 max-lg:hidden">
             <HookSwitch tracks={tracks} />
-            <ThemeSwitch name="theme-dock" />
           </div>
           <div className="flex lg:hidden empty:hidden">
             <HookSwitch tracks={tracks} />
```

- [ ] **Step 5: Drop the Geist dependency**

Run: `pnpm remove geist`
Expected: output includes `- geist 1.7.2` and `Done in`. `package.json` loses the `"geist"` line and `pnpm-lock.yaml` its entries. (This is `pnpm remove`, not `pnpm exec`; it is the one pnpm command besides `install` this plan uses.)

- [ ] **Step 6: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && python3 scripts/check-contrast.py | tail -1 && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, `OK: all token checks pass`, `# tests 153`, `# pass 153`, `# fail 0`.

Run: `./node_modules/.bin/next build 2>&1 | grep -E "rror|Compiled|Generating"`
Expected: `✓ Compiled successfully in ...` and `✓ Generating static pages using ... workers (17/17)`, no `rror` lines. (The build fetches Anton and Inter from Google Fonts; this Mac reaches it. If the fetch fails, stop and report BLOCKED: do not swap in local fonts.)

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(design): Anton and Inter, one dark theme, lime icons; drop Geist and the theme switch"
```

### Task 1.3: Pill, TopBar, HookSwitch, Thumb

**Files:**
- Create: `components/Pill.tsx`, `components/TopBar.tsx`, `components/Thumb.tsx`
- Modify: `components/HookSwitch.tsx`, `components/SiteChrome.tsx`, `components/PlayerShell.tsx`, `lib/queue.ts`

**Interfaces:**
- Consumes: the CSS classes from Task 1.1 (`pill pill-solid pill-outline pill-accent toggle frame display`), `setHook`/`useHook` from `lib/useHook.ts` (unchanged).
- Produces (exact; streams 2 to 4 quote these):
  - `type PillVariant = "solid" | "outline" | "accent"`; `pillClass(variant?: PillVariant, extra?: string): string`; `Pill(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: PillVariant })` (renders `<button type="button">` unless `type` is given); `PillLink(props: ComponentProps<typeof Link> & { variant?: PillVariant })`.
  - `type NavLink = { href: string; label: string; external?: boolean; hideOnMobile?: boolean }`; `TopBar({ step?: string, links?: NavLink[], children?: ReactNode })`: LOKEY in accent Anton (a link to `/`), then the links, then `children` (the Hooks pill slot), then `step` ("1 / 2") in quiet Anton.
  - `HookSwitch({ variant?: "pill" | "toggle", className?: string })`: no props about tracks, always renders; `pill` is an outline pill with `aria-pressed`, `toggle` is a `role="switch"` with the switch drawn and one line of text.
  - `Thumb({ id: string, className?: string, eager?: boolean })`: the video's `mqdefault` thumbnail as a plain `<img alt="">`, `hqdefault` fallback, hidden if both fail.
  - `SLOW_RNB = { id: "slow-rnb", name: "Slow R&B" }` exported from `lib/queue.ts`.
  - `SiteHeader` (legacy) now renders `TopBar`, so the pages that have not moved yet show the new header.

- [ ] **Step 1: Create `components/Pill.tsx`**

```tsx
import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

/** The Lokey button: Anton caps, 12px radius, 44px tall (`.pill` in globals.css).
 *  solid = accent fill (the one primary action of a screen), outline = white
 *  edge, accent = accent edge. A toggle sets `aria-pressed`, which the CSS
 *  turns into the accent edge and wash. */
export type PillVariant = "solid" | "outline" | "accent";

// Whole class names on purpose: Tailwind finds classes by scanning for literal
// strings, so `pill-${variant}` would never make it into the stylesheet.
const LOOK: Record<PillVariant, string> = {
  solid: "pill pill-solid",
  outline: "pill pill-outline",
  accent: "pill pill-accent",
};

/** The class list of a pill, for the rare element that cannot be a Pill. */
export function pillClass(variant: PillVariant = "outline", extra = ""): string {
  return extra ? `${LOOK[variant]} ${extra}` : LOOK[variant];
}

export function Pill({
  variant = "outline",
  className = "",
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: PillVariant }) {
  return <button type={type} className={pillClass(variant, className)} {...rest} />;
}

/** A pill that navigates (next/link). */
export function PillLink({
  variant = "outline",
  className = "",
  ...rest
}: ComponentProps<typeof Link> & { variant?: PillVariant }) {
  return <Link className={pillClass(variant, className)} {...rest} />;
}
```

- [ ] **Step 2: Create `components/TopBar.tsx`**

```tsx
import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";

export type NavLink = {
  href: string;
  label: string;
  /** Opens in a new tab and shows the external glyph. */
  external?: boolean;
  /** Dropped below the `sm` breakpoint, where the bar runs out of room. */
  hideOnMobile?: boolean;
};

/** The bar at the top of every page: LOKEY in accent Anton (always a link home),
 *  then on the right the page's links, a slot for the Hooks pill (`children`),
 *  and the step label ("1 / 2") in quiet Anton. Server-renderable: no state. */
export function TopBar({
  step,
  links = [],
  children,
}: {
  /** "1 / 2" on the picker and the set; omitted elsewhere. */
  step?: string;
  links?: NavLink[];
  /** The Hooks pill, placed between the links and the step. */
  children?: ReactNode;
}) {
  return (
    <header className="frame flex min-h-16 items-center justify-between gap-4 pt-3">
      <Link href="/" className="display inline-flex min-h-11 items-center text-2xl leading-none text-accent">
        Lokey
      </Link>
      <div className="flex min-w-0 items-center gap-3 sm:gap-5">
        {links.length > 0 && (
          <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-5">
            {links.map((l) => {
              const cls = `inline-flex min-h-11 items-center gap-1 text-sm font-medium text-fg-2 transition-colors hover:text-fg ${l.hideOnMobile ? "max-sm:hidden" : ""}`;
              return l.external ? (
                <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className={cls}>
                  {l.label}
                  <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ) : (
                <Link key={l.href} href={l.href} className={cls}>
                  {l.label}
                </Link>
              );
            })}
          </nav>
        )}
        {children}
        {step && <span className="display text-btn text-fg-3">{step}</span>}
      </div>
    </header>
  );
}
```

- [ ] **Step 3: Replace `components/HookSwitch.tsx`**

```tsx
"use client";

import { setHook, useHook } from "@/lib/useHook";
import { pillClass } from "./Pill";

/** The Hooks switch: on, songs start at their best part; off, whole songs.
 *  The state lives in `lib/useHook.ts` (localStorage), so every instance on a
 *  page agrees and nothing is passed down.
 *
 *  `pill` is the button for the top bar: an outline pill, accent edge and wash
 *  while on (`aria-pressed`). `toggle` is the picker footer's version: the
 *  switch plus its one line. Both are 44px to the finger. */
export function HookSwitch({
  variant = "pill",
  className = "",
}: {
  variant?: "pill" | "toggle";
  className?: string;
}) {
  const on = useHook();

  if (variant === "toggle") {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => setHook(!on)}
        className={`flex min-h-11 items-center gap-3 text-left text-sm text-fg-2 ${className}`}
      >
        <span className="toggle" data-on={on} aria-hidden="true" />
        <span>{on ? "Hooks on: songs start at their best part" : "Hooks off: whole songs"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => setHook(!on)}
      title="Start each song at its best part"
      className={pillClass("outline", `px-4 ${className}`)}
    >
      Hooks
    </button>
  );
}
```

- [ ] **Step 4: Create `components/Thumb.tsx`**

```tsx
"use client";

/** A song's thumbnail: its YouTube picture, centre-cropped to whatever box
 *  `className` makes (size, radius, edge).
 *
 *  Hotlinked from i.ytimg.com (the same place the Media Session artwork comes
 *  from), never stored. `mqdefault` is the clean 16:9 one: `hqdefault` is 4:3
 *  with letterbox bars baked in, and a square crop would keep the bars. If it is
 *  missing, `hqdefault` stands in; if that fails too the box shows its fill.
 *  Decorative (the title is always beside it), so `alt` is empty. */
export function Thumb({
  id,
  className = "",
  eager = false,
}: {
  id: string;
  /** Size and shape, e.g. `size-10 rounded-sm`. */
  className?: string;
  /** The current song's thumbnail loads at once; the rest load lazily. */
  eager?: boolean;
}) {
  return (
    // ponytail: plain <img>; i.ytimg.com already serves the right size, and
    // next/image would only buy a remotePatterns entry.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={id}
      src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      onError={(e) => {
        const img = e.currentTarget;
        if (img.dataset.fallback) img.style.visibility = "hidden";
        else {
          img.dataset.fallback = "1";
          img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
        }
      }}
      className={`block shrink-0 bg-line-soft object-cover ${className}`}
    />
  );
}
```

- [ ] **Step 5: Make the legacy header the new `TopBar`**

Replace `components/SiteChrome.tsx` entirely. It keeps `pageFrame` and `SiteFooter` for the pages that still use them; `SiteHeader` becomes a wrapper (its `title` prop is ignored: the new screens carry their own h1).

```tsx
import type { ReactNode } from "react";
import { TopBar } from "./TopBar";

export type { NavLink } from "./TopBar";
import type { NavLink } from "./TopBar";

/** `full` runs edge to edge (the listening shell and every header and footer).
 *  `form` is a 960px column on the left, for pages that read or fill in. */
type Size = "full" | "form";

const WIDTH: Record<Size, string> = {
  full: "",
  form: "max-w-[960px]",
};

/** `form` pages are left-aligned on purpose, flush with the wordmark: a lone
 *  centred column in a wide window reads as lost. */
const frame = (size: Size) => `w-full px-4 sm:px-6 ${WIDTH[size]}`;

export const pageFrame = frame;

/** LEGACY. The header of the pages that have not moved to the new look: it is
 *  the new TopBar. `title` is ignored (the new screens carry their own h1).
 *  Task 4.9 deletes this file once nothing imports it. */
export function SiteHeader({
  links = [],
  meta,
}: {
  links?: NavLink[];
  title?: ReactNode;
  meta?: ReactNode;
}) {
  return <TopBar links={links}>{meta}</TopBar>;
}

/** LEGACY. `children` is the page's own line or links. */
export function SiteFooter({
  children,
  mobileOnly = false,
}: {
  children?: ReactNode;
  mobileOnly?: boolean;
}) {
  return (
    <footer className={`mt-auto border-t border-hairline ${mobileOnly ? "lg:hidden" : ""}`}>
      <div className={`${frame("full")} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3`}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 text-label text-ink-2">{children}</div>
      </div>
    </footer>
  );
}
```

- [ ] **Step 6: Point `PlayerShell` at the new `HookSwitch` and add `SLOW_RNB`**

```diff
diff --git a/components/PlayerShell.tsx b/components/PlayerShell.tsx
index e9854b8..519d960 100644
--- a/components/PlayerShell.tsx
+++ b/components/PlayerShell.tsx
@@ -156,12 +156,12 @@ export function PlayerShell({ queue, tracks, links, meta, title, railTitle, foot
             </div>
           </div>
 
-          {/* The Hooks switch. It renders nothing when no track has a cue. */}
+          {/* The Hooks pill: one from lg, one below. */}
           <div className="flex items-center justify-end gap-3 max-lg:hidden">
-            <HookSwitch tracks={tracks} />
+            <HookSwitch />
           </div>
-          <div className="flex lg:hidden empty:hidden">
-            <HookSwitch tracks={tracks} />
+          <div className="flex lg:hidden">
+            <HookSwitch />
           </div>
         </section>
 
```

Append to the end of `lib/queue.ts`:

```ts

/** The built-in room: the QUEUE above, served at /room/slow-rnb. The picker and
 *  the route share this, so the id is spelled once. */
export const SLOW_RNB = { id: "slow-rnb", name: "Slow R&B" } as const;
```

- [ ] **Step 7: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && python3 scripts/check-contrast.py | tail -1 && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, `OK: all token checks pass`, `# tests 153`, `# pass 153`, `# fail 0`.

Run: `./node_modules/.bin/next build 2>&1 | grep -E "rror|Compiled"`
Expected: `✓ Compiled successfully` and no `rror` lines.

- [ ] **Step 8: Look at it in a real browser**

Write `shot.mjs` (Appendix D) to `/Users/apple/Corsw/inbox/lokey-checks/`, then:

```bash
mkdir -p /Users/apple/Corsw/inbox/lokey-checks/shots-foundation
./node_modules/.bin/next build > /dev/null 2>&1 && (./node_modules/.bin/next start -p 3310 > /tmp/lokey-3310.log 2>&1 & echo $! > /tmp/lokey-3310.pid)
sleep 3
node /Users/apple/Corsw/inbox/lokey-checks/shot.mjs http://localhost:3310 /Users/apple/Corsw/inbox/lokey-checks/shots-foundation 1440 900 / /playlists /forecast
kill "$(cat /tmp/lokey-3310.pid)"
```

Expected output: `/ overflowX 0`, `/playlists overflowX 0`, `/forecast overflowX 0`. Open `shots-foundation/_-1440.png` and `_playlists-1440.png` with the Read tool: the page is near-black, the header shows LOKEY in lime Anton, the old home page's dock shows an outlined, lime-edged "HOOKS" pill, links are readable (the legacy alias block maps the old tokens to the new ones). The pages are not yet in the new layout; that is expected.

- [ ] **Step 9: Commit, then merge into `feat/lokey-v2`**

```bash
git add -A
git commit -m "feat(design): Pill, TopBar, HookSwitch and Thumb; SLOW_RNB"
cd /Users/apple/Corsw/.wt/lokey/v2
git merge --no-ff feat/naux-foundation -m "merge feat/naux-foundation into lokey-v2"
```

Expected: `Merge made by the 'ort' strategy.` and a file list. Do not push. Streams 2 to 4 branch from this commit.


---

# Stream 2: The set screen and the heat

Worktree `/Users/apple/Corsw/.wt/lokey/naux-set`, branch `feat/naux-set` from `feat/lokey-v2` after the Foundation merge. Tasks 2.1 and 2.2 are **Wave 0**: pure helpers that streams 3 and 4 import. Merge them into `feat/lokey-v2` as soon as they are green (the commands are at the end of Task 2.2), then create the other two worktrees. It may touch only the files listed under "Stream 2" in "File structure"; in `app/globals.css` only between the `STREAM2` markers.

### Task 2.1: The bar strip's maths (`lib/heat.ts`)

**Files:**
- Create: `lib/heat.ts`, `lib/heat.test.ts`

**Interfaces:**
- Consumes: nothing (no imports at all, so `node --test` loads it as it is).
- Produces (exact):
  - `BAR_COUNT = 88`, `MIN_BAR = 0.06`, `KEY_STEP_S = 5`
  - `type BarState = "off" | "on" | "played"`, `type HookWindow = { start: number; end: number }`
  - `toBars(heat: number[], n: number): number[]` (resample by area, scale by the tallest bar after the first 5%, heights in `[MIN_BAR, 1]`; `[]` when there is nothing to draw)
  - `seededBars(videoId: string, n: number): number[]` (the decorative pattern: deterministic, bounded, NOT data)
  - `barStates(n: number, hook: HookWindow | null, playhead: number, duration: number): BarState[]`
  - `seekFromPointer(x: number, width: number, duration: number): number` (clamped; 0 for nonsense)
  - `seekFromKey(key: string, current: number, duration: number, step?: number): number | null`
  - `flagPercents(hook: HookWindow | null, duration: number): { start: number; end: number } | null`
  - `playheadPercent(playhead: number, duration: number): number`

- [ ] **Step 1: Write the failing test**

```ts
// node --test
import test from "node:test";
import assert from "node:assert/strict";
import {
  BAR_COUNT,
  MIN_BAR,
  barStates,
  flagPercents,
  playheadPercent,
  seededBars,
  seekFromKey,
  seekFromPointer,
  toBars,
} from "./heat.ts";

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

// ── toBars ──────────────────────────────────────────────────────────────────

test("toBars: the bar count is what was asked for, every height in [MIN_BAR, 1]", () => {
  const heat = Array.from({ length: 100 }, (_, i) => (i === 0 ? 1 : 0.2 + 0.6 * Math.sin(i / 9) ** 2));
  for (const n of [1, 7, 56, BAR_COUNT, 100, 150]) {
    const bars = toBars(heat, n);
    assert.equal(bars.length, n);
    for (const b of bars) assert.ok(b >= MIN_BAR && b <= 1, String(b));
  }
});

test("toBars ignores the first 5% when scaling, so the inflated start cannot flatten the song", () => {
  // Bucket 0 is everybody pressing play. The chorus (0.8) must still reach full height.
  const heat = [1, ...Array.from({ length: 99 }, (_, i) => (i >= 40 && i < 60 ? 0.8 : 0.2))];
  const bars = toBars(heat, 100);
  near(bars[50], 1);
  near(bars[20], 0.25);
  near(bars[0], 1); // the spike itself is clamped, not drawn off the strip
});

test("toBars resamples: 4 buckets into 2 bars averages the pairs", () => {
  const bars = toBars([0.2, 0.4, 0.6, 0.8], 2);
  near(bars[0], 0.3 / 0.7);
  near(bars[1], 1);
});

test("toBars resamples up: 2 buckets into 4 bars repeats each", () => {
  const bars = toBars([0.5, 1], 4);
  assert.deepEqual(bars.map((b) => Number(b.toFixed(3))), [0.5, 0.5, 1, 1]);
});

test("toBars gives [] when there is nothing to draw", () => {
  assert.deepEqual(toBars([], 88), []);
  assert.deepEqual(toBars([0.5, 0.5], 0), []);
  assert.deepEqual(toBars([0.5, 0.5], 2.5), []);
  assert.deepEqual(toBars(Array(100).fill(0), 88), []); // all zero: no structure
  assert.deepEqual(toBars([NaN, NaN, NaN], 3), []);
});

// ── seededBars ──────────────────────────────────────────────────────────────

test("seededBars: same id, same bars; another id, other bars", () => {
  assert.deepEqual(seededBars("dHU8B76kR_s", BAR_COUNT), seededBars("dHU8B76kR_s", BAR_COUNT));
  assert.notDeepEqual(seededBars("dHU8B76kR_s", BAR_COUNT), seededBars("WALhMdVuCYE", BAR_COUNT));
});

test("seededBars is bounded and the right length, down to one bar", () => {
  for (const n of [1, 2, 56, BAR_COUNT]) {
    const bars = seededBars("TWqUtor6Gdc", n);
    assert.equal(bars.length, n);
    for (const b of bars) assert.ok(b >= MIN_BAR && b <= 1, String(b));
  }
  assert.deepEqual(seededBars("x", 0), []);
  assert.deepEqual(seededBars("x", -3), []);
});

// ── barStates ───────────────────────────────────────────────────────────────

test("barStates: outside the window is off, inside and unplayed is on, inside and played is played", () => {
  // 10 bars over 100 s: bar i is centred at 10i + 5. Window 30..70, playhead at 50.
  const s = barStates(10, { start: 30, end: 70 }, 50, 100);
  assert.deepEqual(s, ["off", "off", "off", "played", "played", "on", "on", "off", "off", "off"]);
});

test("barStates: no window (hooks off, no hook, Play full) means the whole strip counts", () => {
  assert.deepEqual(barStates(4, null, 30, 100), ["played", "on", "on", "on"]);
  // a window that ends before it starts is no window
  assert.deepEqual(barStates(4, { start: 60, end: 20 }, 0, 100), ["on", "on", "on", "on"]);
});

test("barStates: bars outside the window are never played, even behind the playhead", () => {
  const s = barStates(10, { start: 30, end: 70 }, 95, 100);
  assert.deepEqual(s, ["off", "off", "off", "played", "played", "played", "played", "off", "off", "off"]);
});

test("barStates: unknown duration draws every bar as on, never throws", () => {
  assert.deepEqual(barStates(3, { start: 1, end: 2 }, 1, 0), ["on", "on", "on"]);
  assert.deepEqual(barStates(3, null, NaN, NaN), ["on", "on", "on"]);
  assert.deepEqual(barStates(0, null, 0, 100), []);
});

// ── seekFromPointer / seekFromKey ───────────────────────────────────────────

test("seekFromPointer maps x across the strip and clamps at both edges", () => {
  assert.equal(seekFromPointer(0, 400, 200), 0);
  assert.equal(seekFromPointer(200, 400, 200), 100);
  assert.equal(seekFromPointer(400, 400, 200), 200);
  assert.equal(seekFromPointer(-50, 400, 200), 0);
  assert.equal(seekFromPointer(9999, 400, 200), 200);
});

test("seekFromPointer answers 0 for nonsense instead of NaN", () => {
  assert.equal(seekFromPointer(10, 0, 200), 0);
  assert.equal(seekFromPointer(10, 400, 0), 0);
  assert.equal(seekFromPointer(10, 400, NaN), 0);
  assert.equal(seekFromPointer(NaN, 400, 200), 0);
});

test("seekFromKey: arrows move 5 s, Home and End jump, everything clamps", () => {
  assert.equal(seekFromKey("ArrowRight", 72, 228), 77);
  assert.equal(seekFromKey("ArrowLeft", 72, 228), 67);
  assert.equal(seekFromKey("ArrowLeft", 3, 228), 0);
  assert.equal(seekFromKey("ArrowRight", 226, 228), 228);
  assert.equal(seekFromKey("Home", 72, 228), 0);
  assert.equal(seekFromKey("End", 72, 228), 228);
  assert.equal(seekFromKey("ArrowRight", 10, 228, 15), 25);
});

test("seekFromKey ignores other keys and an unknown duration", () => {
  assert.equal(seekFromKey("a", 72, 228), null);
  assert.equal(seekFromKey("Enter", 72, 228), null);
  assert.equal(seekFromKey("ArrowRight", 72, 0), null);
  assert.equal(seekFromKey("Home", 72, NaN), null);
});

// ── flags and playhead ──────────────────────────────────────────────────────

test("flagPercents: where the IN and OUT flags go, null when there is no window", () => {
  assert.deepEqual(flagPercents({ start: 72, end: 112 }, 240), { start: 30, end: 46.666666666666664 });
  assert.deepEqual(flagPercents({ start: -5, end: 999 }, 240), { start: 0, end: 100 });
  assert.equal(flagPercents(null, 240), null);
  assert.equal(flagPercents({ start: 72, end: 112 }, 0), null);
  assert.equal(flagPercents({ start: 112, end: 72 }, 240), null);
});

test("playheadPercent is clamped and never NaN", () => {
  assert.equal(playheadPercent(60, 240), 25);
  assert.equal(playheadPercent(-4, 240), 0);
  assert.equal(playheadPercent(500, 240), 100);
  assert.equal(playheadPercent(5, 0), 0);
  assert.equal(playheadPercent(NaN, 240), 0);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test lib/heat.test.ts 2>&1 | grep -E "ERR_MODULE_NOT_FOUND|^# (tests|fail)"`
Expected: an `ERR_MODULE_NOT_FOUND` line naming `lib/heat.ts` (the module does not exist yet).

- [ ] **Step 3: Write the implementation**

```ts
// No React, no window, no runtime imports: `node --test` loads this file as it
// is, and lib/heat.test.ts drives every function here.

/** The bars of the strip: where they are, how tall, what colour. All pure.
 *
 *  Height is how often a slice of the song is replayed (YouTube's "Most
 *  replayed", 100 buckets), scaled by the tallest bar after the first 5% (the
 *  start is inflated: everybody starts there), so the shape of the song shows:
 *  the chorus is tall. With no replay data the strip draws `seededBars`
 *  instead, a quiet pattern from the video id. That pattern is DECORATIVE: it
 *  says nothing about the song, and the strip marks it aria-hidden. */

/** Bars on the set screen's strip. */
export const BAR_COUNT = 88;
/** The shortest a bar is drawn, as a fraction of the strip's height. */
export const MIN_BAR = 0.06;
/** Seconds one arrow key press moves the playhead. */
export const KEY_STEP_S = 5;
/** The first share of the song that is ignored when scaling. */
const SKIP_FRACTION = 0.05;

/** off: outside the hook window. on: inside it, not played yet. played: inside
 *  it, behind the playhead. */
export type BarState = "off" | "on" | "played";
/** A hook window in the video's own seconds. */
export type HookWindow = { start: number; end: number };

const known = (duration: number) => Number.isFinite(duration) && duration > 0;

/** Scale to 0..1 by the tallest value after the first 5%, floor at MIN_BAR.
 *  [] when there is nothing to scale (empty, or flat zero after the skip). */
function scale(values: number[]): number[] {
  const n = values.length;
  if (n === 0) return [];
  const skip = Math.min(Math.ceil(n * SKIP_FRACTION), n - 1);
  let max = 0;
  for (let i = skip; i < n; i++) if (values[i] > max) max = values[i];
  if (!(max > 0)) return [];
  return values.map((v) => Math.min(1, Math.max(MIN_BAR, v / max)));
}

/** `heat` (0..1 per bucket, at most 100) resampled to `n` bars by area, then
 *  scaled. [] when there is nothing to draw, so the caller falls back. */
export function toBars(heat: number[], n: number): number[] {
  if (!Number.isInteger(n) || n < 1 || heat.length === 0) return [];
  const m = heat.length;
  const raw: number[] = [];
  for (let i = 0; i < n; i++) {
    // Bar i covers [from, to) of the source, measured in buckets.
    const from = (i * m) / n;
    const to = ((i + 1) * m) / n;
    let sum = 0;
    let weight = 0;
    for (let j = Math.floor(from); j < Math.ceil(to) && j < m; j++) {
      const w = Math.min(j + 1, to) - Math.max(j, from);
      if (w > 0) {
        sum += (Number.isFinite(heat[j]) ? heat[j] : 0) * w;
        weight += w;
      }
    }
    raw.push(weight > 0 ? sum / weight : 0);
  }
  return scale(raw);
}

/** FNV-1a, the id as a 32-bit number. */
function hash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: a small seeded generator, so the same id always draws the same bars. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The decorative strip: a slow fall-off, one hump, a little noise. Deterministic
 *  per video id, `n` bars in [MIN_BAR, 1]. NOT data. */
export function seededBars(videoId: string, n: number): number[] {
  if (!Number.isInteger(n) || n < 1) return [];
  const rand = rng(hash(videoId));
  const hump = 0.3 + 0.35 * rand();
  const width = 0.07 + 0.05 * rand();
  const raw: number[] = [];
  for (let i = 0; i < n; i++) {
    const l = n > 1 ? i / (n - 1) : 0;
    const v =
      0.35 + 0.65 * Math.exp(-3.2 * l) + 0.55 * Math.exp(-(((l - hump) / width) ** 2)) + (rand() - 0.5) * 0.12;
    raw.push(Math.max(0, v));
  }
  return scale(raw);
}

/** The state of each of `n` bars. A bar is judged by its centre. `hook` null
 *  (hooks off, no hook, Play full) means the whole strip counts as the window.
 *  An unknown duration draws every bar as `on`. */
export function barStates(n: number, hook: HookWindow | null, playhead: number, duration: number): BarState[] {
  const out: BarState[] = [];
  const win = hook && hook.end > hook.start ? hook : null;
  for (let i = 0; i < n; i++) {
    if (!known(duration)) {
      out.push("on");
      continue;
    }
    const t = ((i + 0.5) / n) * duration;
    if (win && (t < win.start || t > win.end)) out.push("off");
    else out.push(t <= playhead ? "played" : "on");
  }
  return out;
}

/** The video second under a pointer at `x` (px from the strip's left edge) on a
 *  strip `width` px wide. Clamped to 0..duration; 0 for nonsense. */
export function seekFromPointer(x: number, width: number, duration: number): number {
  if (!Number.isFinite(x) || !(width > 0) || !known(duration)) return 0;
  return Math.min(1, Math.max(0, x / width)) * duration;
}

/** Where a key press on the strip seeks to, or null when the key is not ours.
 *  Left and Right (and Down and Up) move `step` seconds, Home and End jump. */
export function seekFromKey(key: string, current: number, duration: number, step = KEY_STEP_S): number | null {
  if (!known(duration)) return null;
  const now = Number.isFinite(current) ? current : 0;
  const clamp = (s: number) => Math.min(duration, Math.max(0, s));
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return clamp(now - step);
    case "ArrowRight":
    case "ArrowUp":
      return clamp(now + step);
    case "Home":
      return 0;
    case "End":
      return duration;
    default:
      return null;
  }
}

/** The IN and OUT flags as percentages of the strip's width; null without a window. */
export function flagPercents(hook: HookWindow | null, duration: number): { start: number; end: number } | null {
  if (!hook || !known(duration) || !(hook.end > hook.start)) return null;
  const pct = (s: number) => Math.min(100, Math.max(0, (s / duration) * 100));
  return { start: pct(hook.start), end: pct(hook.end) };
}

/** The playhead as a percentage of the strip's width. */
export function playheadPercent(playhead: number, duration: number): number {
  if (!known(duration) || !Number.isFinite(playhead)) return 0;
  return Math.min(100, Math.max(0, (playhead / duration) * 100));
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test lib/heat.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: `# tests 17`, `# pass 17`, `# fail 0`.

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, then `# tests 170`, `# pass 170`, `# fail 0`.

- [ ] **Step 5: Commit**

```bash
git add lib/heat.ts lib/heat.test.ts
git commit -m "feat(heat): bar strip maths: bars, states, pointer and key seeks, flags"
```

### Task 2.2: Setlist helpers (`lib/setlist.ts`)

**Files:**
- Create: `lib/setlist.ts`, `lib/setlist.test.ts`

**Interfaces:**
- Consumes: `fmt`, `hasCue`, `type Cue` from `lib/player.ts` (imported with the `.ts` extension so `node --test` can load it).
- Produces (exact): `inTag(cue: Cue, hooks: boolean): string` ("IN 1:12" when hooks are on and the song has a hook, else "FULL"); `hookMinutes(tracks: Cue[]): number | null` (null unless every song has a whole hook); `songCount(n: number): string` ("32 songs", "1 song").

- [ ] **Step 1: Write the failing test**

```ts
// node --test
import test from "node:test";
import assert from "node:assert/strict";
import { hookMinutes, inTag, songCount } from "./setlist.ts";

test("inTag: IN with the hook's start while hooks are on, FULL otherwise", () => {
  assert.equal(inTag({ start: 72, end: 112 }, true), "IN 1:12");
  assert.equal(inTag({ start: 72 }, true), "IN 1:12");
  assert.equal(inTag({ end: 90 }, true), "IN 0:00", "an end with no start plays from 0 and is still cut");
  assert.equal(inTag({}, true), "FULL");
  assert.equal(inTag({ start: 72, end: 112 }, false), "FULL", "hooks off plays whole songs");
});

test("hookMinutes adds up the set when every song has a whole hook", () => {
  assert.equal(hookMinutes([{ start: 0, end: 60 }, { start: 100, end: 190 }]), 3); // 150 s, rounded
  assert.equal(hookMinutes([{ start: 72, end: 112 }]), 1); // 40 s still reads as 1, never 0
});

test("hookMinutes is null unless every song has one: a partial sum would pass for the whole set", () => {
  assert.equal(hookMinutes([{ start: 72, end: 112 }, {}]), null);
  assert.equal(hookMinutes([{ start: 72, end: 112 }, { start: 5 }]), null);
  assert.equal(hookMinutes([{ start: 72, end: 112 }, { end: 50 }]), null);
  assert.equal(hookMinutes([{}, { start: 5 }]), null);
  assert.equal(hookMinutes([]), null);
  assert.equal(hookMinutes([{ start: 50, end: 50 }]), null, "no length, no minutes");
  assert.equal(hookMinutes([{ start: 90, end: 20 }]), null);
});

test("songCount keeps the singular", () => {
  assert.equal(songCount(0), "0 songs");
  assert.equal(songCount(1), "1 song");
  assert.equal(songCount(32), "32 songs");
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test lib/setlist.test.ts 2>&1 | grep -E "ERR_MODULE_NOT_FOUND|^# (tests|fail)"`
Expected: an `ERR_MODULE_NOT_FOUND` line naming `lib/setlist.ts`.

- [ ] **Step 3: Write the implementation**

```ts
// No React, no window: `node --test` loads this file as it is.
import { fmt, hasCue } from "./player.ts";
import type { Cue } from "./player.ts";

/** The tag at the right of a setlist row: "IN 1:12" when hooks are on and the
 *  song has a hook (where it starts), else "FULL" (the whole song plays). */
export function inTag(cue: Cue, hooks: boolean): string {
  return hooks && hasCue(cue) ? `IN ${fmt(cue.start ?? 0)}` : "FULL";
}

/** Minutes the whole set adds up to with hooks on, rounded, never 0: the sum of
 *  every song's hook (start to end). null unless EVERY song has a whole hook.
 *  The lists carry no durations, so a song without a hook has no known length;
 *  summing only the songs that happen to have one would print a figure that
 *  looks like the set's and is not. The UI leaves the figure out instead. */
export function hookMinutes(tracks: Cue[]): number | null {
  if (tracks.length === 0) return null;
  let seconds = 0;
  for (const t of tracks) {
    if (t.start === undefined || t.end === undefined || !(t.end > t.start)) return null;
    seconds += t.end - t.start;
  }
  return Math.max(1, Math.round(seconds / 60));
}

/** "32 songs", "1 song". */
export function songCount(n: number): string {
  return `${n} ${n === 1 ? "song" : "songs"}`;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test lib/setlist.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: `# tests 4`, `# pass 4`, `# fail 0`.

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, then `# tests 174`, `# pass 174`, `# fail 0`.

- [ ] **Step 5: Commit, then merge Wave 0 into `feat/lokey-v2`**

```bash
git add lib/setlist.ts lib/setlist.test.ts
git commit -m "feat(setlist): IN tags, hook minutes and song counts"
cd /Users/apple/Corsw/.wt/lokey/v2
git merge --no-ff feat/naux-set -m "merge Wave 0 (heat and setlist helpers) into lokey-v2"
```

Expected: `Merge made by the 'ort' strategy.` and four files created. Now create the `naux-picker` and `naux-pages` worktrees (see "Parallel execution"). Come back to `naux-set` and continue.

### Task 2.3: Play full: the decision function and the engine facts it relies on

**Files:**
- Create: `lib/playFull.ts`, `lib/playFull.test.ts`
- Modify: `lib/deckEngine.test.ts` (two tests appended; `lib/deckEngine.ts` is not touched)

**Interfaces:**
- Consumes: `type Track` from `lib/queue.ts`.
- Produces (exact): `type PlayFull = { index: number; yt: string; resumeAt: number | null }`; `startPlayFull(tracks: Track[], index: number, mode: "fade" | "single", nowSeconds: number): PlayFull | null` (`resumeAt` is the floored playhead in single mode, null in fade mode); `activeFull(full: PlayFull | null, index: number, tracks: Track[]): PlayFull | null` (the request only while its track is current); `applyPlayFull(tracks: Track[], index: number, full: PlayFull | null): Track[]` (the current track without `end`, and with `start = resumeAt` in single mode; the very same array when nothing applies).

- [ ] **Step 1: Write the failing test and the two engine tests**

```ts
// node --test
import test from "node:test";
import assert from "node:assert/strict";
import { activeFull, applyPlayFull, startPlayFull } from "./playFull.ts";
import type { Track } from "./queue.ts";

const tr = (n: number, cue: { start?: number; end?: number } = {}): Track => ({
  yt: `t${n}`,
  title: `Title ${n}`,
  artist: "A",
  ...cue,
});
const LIST = [tr(0, { start: 72, end: 112 }), tr(1, { start: 10, end: 50 }), tr(2)];

test("startPlayFull: fade mode keeps the start, single mode resumes at the playhead", () => {
  assert.deepEqual(startPlayFull(LIST, 0, "fade", 95.7), { index: 0, yt: "t0", resumeAt: null });
  assert.deepEqual(startPlayFull(LIST, 0, "single", 95.7), { index: 0, yt: "t0", resumeAt: 95 });
  assert.deepEqual(startPlayFull(LIST, 1, "single", -3), { index: 1, yt: "t1", resumeAt: 0 });
  assert.equal(startPlayFull([], 0, "fade", 0), null);
});

test("applyPlayFull removes the end of that track's cue and nothing else", () => {
  const out = applyPlayFull(LIST, 0, { index: 0, yt: "t0", resumeAt: null });
  assert.equal(out[0].start, 72, "the start stays, so the playing track is not restarted");
  assert.equal(out[0].end, undefined);
  assert.equal(out[1], LIST[1], "other tracks are the very same objects");
  assert.equal(out[2], LIST[2]);
  assert.equal(LIST[0].end, 112, "the input is not touched");
});

test("applyPlayFull in single mode also moves the start to where the listener is", () => {
  const out = applyPlayFull(LIST, 0, { index: 0, yt: "t0", resumeAt: 95 });
  assert.equal(out[0].start, 95);
  assert.equal(out[0].end, undefined);
});

test("applyPlayFull is the same array when it does not apply", () => {
  assert.equal(applyPlayFull(LIST, 0, null), LIST);
  // another track is current now: the old request no longer applies
  assert.equal(applyPlayFull(LIST, 1, { index: 0, yt: "t0", resumeAt: null }), LIST);
  // the list changed under the index: another song sits at 0 now
  const changed = [tr(9), tr(1)];
  assert.equal(applyPlayFull(changed, 0, { index: 0, yt: "t0", resumeAt: null }), changed);
});

test("applyPlayFull on a track with no cue changes nothing that matters", () => {
  const out = applyPlayFull(LIST, 2, { index: 2, yt: "t2", resumeAt: null });
  assert.equal(out[2].start, undefined);
  assert.equal(out[2].end, undefined);
});

test("activeFull only returns the request for the track that is current", () => {
  const full = { index: 1, yt: "t1", resumeAt: null };
  assert.equal(activeFull(full, 1, LIST), full);
  assert.equal(activeFull(full, 0, LIST), null, "moved on: reset");
  assert.equal(activeFull(full, 1, [tr(5), tr(6)]), null, "same index, other song");
  assert.equal(activeFull(null, 1, LIST), null);
});
```

Append the two engine tests (apply with `git apply`, or paste the added block at the end of `lib/deckEngine.test.ts`). They pass at once: they pin the engine behaviour that Play full relies on (an end removed in fade mode is not a reload and the engine then leaves at the natural end; in single mode the same change is a reload at the new start).

```diff
diff --git a/lib/deckEngine.test.ts b/lib/deckEngine.test.ts
index 7224ae8..f2b0e1c 100644
--- a/lib/deckEngine.test.ts
+++ b/lib/deckEngine.test.ts
@@ -950,3 +950,26 @@ test("destroy stops every timer and destroys both players", (ctx) => {
   assert.equal(r.players[0].calls.length + r.players[1].calls.length, n);
   assert.ok(r.players[0].destroyed && r.players[1].destroyed);
 });
+
+// ─── Play full (the page drops the end of the live track's cue) ─────────────
+
+test("Play full in fade mode: the live deck is not reloaded, the old end stops cutting, it leaves at the natural end", (ctx) => {
+  const r = setup(ctx, { tracks: [t(0, { start: 10, end: 50 }), t(1), t(2)] });
+  r.players[0].duration = 180.4;
+  r.steady();
+  const loads = r.players[0].named("load").length;
+  r.sync({ tracks: [t(0, { start: 10, end: undefined }), t(1), t(2)] });
+  assert.equal(r.players[0].named("load").length, loads, "no reload: the song in your ears plays on");
+  r.players[0].time = 50;
+  r.tick(TICK_MS);
+  assert.equal(r.players[1].named("play").length, 0, "the old end no longer cuts");
+  r.players[0].time = 178.9; // duration - 1.5
+  r.tick(TICK_MS);
+  assert.equal(r.players[1].named("play").length, 1, "it leaves at the natural end");
+});
+
+test("Play full in single mode: reloads at the playhead with no end", (ctx) => {
+  const r = setup(ctx, { mode: "single", tracks: [t(0, { start: 10, end: 50 }), t(1), t(2)] });
+  r.sync({ tracks: [t(0, { start: 45, end: undefined }), t(1), t(2)] });
+  assert.deepEqual(r.players[0].loads().at(-1), { videoId: "t0", startSeconds: 45 });
+});
```

- [ ] **Step 2: Run them to verify what fails and what passes**

Run: `node --test lib/playFull.test.ts 2>&1 | grep -E "ERR_MODULE_NOT_FOUND|^# (tests|fail)"`
Expected: an `ERR_MODULE_NOT_FOUND` line naming `lib/playFull.ts`.

Run: `node --test lib/deckEngine.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: `# tests 61`, `# pass 61`, `# fail 0` (the engine already behaves this way).

- [ ] **Step 3: Write the implementation**

```ts
// No React, no window, no runtime imports: `node --test` loads this file as it
// is, and lib/playFull.test.ts drives it.
import type { Track } from "./queue.ts";

/** "Play full" for the song that is playing: let it run to its natural end
 *  instead of cutting at the hook's end. For this play only, nothing is stored.
 *
 *  It is keyed on the queue position AND the video, so it dies the moment
 *  another track is current, and never leaks onto a different song that lands on
 *  the same index after the list changed.
 *
 *  `resumeAt` is only for single mode (iPhone, iPad). There the engine hands
 *  the hook's end to YouTube at load time, so lifting it means reloading, and
 *  the reload has to start where the listener is, not back at the hook's start.
 *  In fade mode the engine watches the end itself and needs no reload: null. */
export type PlayFull = { index: number; yt: string; resumeAt: number | null };

/** The request for the track at `index`, or null when there is no such track. */
export function startPlayFull(
  tracks: Track[],
  index: number,
  mode: "fade" | "single",
  nowSeconds: number,
): PlayFull | null {
  const track = tracks[index];
  if (!track) return null;
  const resumeAt = mode === "single" ? Math.floor(Math.max(0, Number.isFinite(nowSeconds) ? nowSeconds : 0)) : null;
  return { index, yt: track.yt, resumeAt };
}

/** The request, if it still applies to the track that is current; else null. */
export function activeFull(full: PlayFull | null, index: number, tracks: Track[]): PlayFull | null {
  return full && full.index === index && tracks[index]?.yt === full.yt ? full : null;
}

/** The list the engine is given: the current track without the end of its cue.
 *  The very same array when no request applies, so nothing downstream churns. */
export function applyPlayFull(tracks: Track[], index: number, full: PlayFull | null): Track[] {
  const live = activeFull(full, index, tracks);
  if (!live) return tracks;
  return tracks.map((t, i) =>
    i === index ? { ...t, end: undefined, ...(live.resumeAt !== null && { start: live.resumeAt }) } : t,
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test lib/playFull.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: `# tests 6`, `# pass 6`, `# fail 0`.

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, then `# tests 182`, `# pass 182`, `# fail 0`.

- [ ] **Step 5: Commit**

```bash
git add lib/playFull.ts lib/playFull.test.ts lib/deckEngine.test.ts
git commit -m "feat(playfull): drop the end of the current song's hook for this play only"
```

### Task 2.4: `/api/peak` returns the heat

**Files:**
- Modify: `lib/peak.ts`, `app/api/peak/route.ts`, `lib/peak.test.ts` (additions and one import line)

**Interfaces:**
- Consumes: `heatmapOf`, `pickHook`, `extractInitialData`, `MAX_SONG_SEC` (already in `lib/peak.ts`).
- Produces (exact): `MAX_HEAT = 100`; `heatOf(buckets: Bucket[]): number[]` (scores clamped to 0..1, two decimals, at most 100, `[]` under 20 buckets); `type PeakResult = { hook: Hook | null; heat: number[] }`; `analyseHtml(html: string): PeakResult` (parses the page once; heat is `[]` for live pages, no heatmap, and songs over 15 minutes; a curve with no hook still has heat); `hookFromHtml(html)` unchanged in behaviour; `type PeakBody = { start: number; end: number; heat?: number[] } | { none: true; heat?: number[] }`; `peakBody(html): { body: PeakBody; kind: "hit" | "none" }`. The route answers `{start, end, heat}`, `{none: true, heat}` or `{none: true}`.

- [ ] **Step 1: Write the failing tests**

```diff
diff --git a/lib/peak.test.ts b/lib/peak.test.ts
index 8737314..a7ccae4 100644
--- a/lib/peak.test.ts
+++ b/lib/peak.test.ts
@@ -7,9 +7,12 @@
 import test from "node:test";
 import assert from "node:assert/strict";
 import {
+  analyseHtml,
   extractInitialData,
   heatmapOf,
+  heatOf,
   hookFromHtml,
+  peakBody,
   pickHook,
   type Bucket,
 } from "./peak.ts";
@@ -329,3 +332,66 @@ test("hookFromHtml: no heatmap, live, long or broken pages give null", () => {
   assert.equal(hookFromHtml("var ytInitialData = {broken"), null);
   assert.equal(hookFromHtml(""), null);
 });
+
+// ── heat (the strip's bars) ────────────────────────────────────────────────
+
+test("heatOf: the scores in order, 2 decimals, clamped to 0..1, at most 100", () => {
+  const got = heatOf(buckets(100, 2, (i) => (i === 0 ? 1.4 : i === 1 ? -0.2 : 0.123456)));
+  assert.equal(got.length, 100);
+  assert.equal(got[0], 1);
+  assert.equal(got[1], 0);
+  assert.equal(got[2], 0.12);
+  assert.equal(heatOf(buckets(130, 1, () => 0.5)).length, 100);
+});
+
+test("heatOf is empty when there are too few buckets to be a heatmap", () => {
+  assert.deepEqual(heatOf([]), []);
+  assert.deepEqual(heatOf(buckets(19, 10, () => 0.5)), []);
+  assert.equal(heatOf(buckets(20, 10, () => 0.5)).length, 20);
+});
+
+test("analyseHtml: a song gives its hook and its heat, from either embedding", () => {
+  for (const html of [classicPage(macroData(SONG), player("200")), tagPage(macroData(SONG), player("200")), classicPage(seekerData(SONG), player("200"))]) {
+    const r = analyseHtml(html);
+    assert.deepEqual(r.hook, { start: 78, end: 125 });
+    assert.equal(r.heat.length, 100);
+    assert.equal(r.heat[0], 1);
+    assert.equal(r.heat[50], 0.9);
+    assert.equal(r.heat[10], 0.2);
+  }
+});
+
+test("analyseHtml: a curve with no hook still has heat (the shape is worth drawing)", () => {
+  const r = analyseHtml(classicPage(macroData(buckets(100, 2, (i) => (i === 0 ? 1 : decay(i)))), player("200")));
+  assert.equal(r.hook, null);
+  assert.equal(r.heat.length, 100);
+});
+
+test("analyseHtml: sets over 15 minutes, live pages and pages with no heatmap have no heat", () => {
+  assert.deepEqual(analyseHtml(classicPage(macroData(SONG), player("20000"))), { hook: null, heat: [] });
+  assert.deepEqual(analyseHtml(classicPage(macroData(SONG), player("901"))), { hook: null, heat: [] });
+  assert.equal(analyseHtml(classicPage(macroData(SONG), player("900"))).heat.length, 100);
+  assert.deepEqual(analyseHtml(classicPage(macroData(SONG), player("200", { isLive: true }))), { hook: null, heat: [] });
+  assert.deepEqual(analyseHtml(classicPage({ frameworkUpdates: {} }, player("200"))), { hook: null, heat: [] });
+  assert.deepEqual(analyseHtml(""), { hook: null, heat: [] });
+  assert.deepEqual(analyseHtml(classicPage(macroData(SONG), player("nope"))), { hook: null, heat: [] });
+});
+
+test("peakBody: start, end and heat next to each other; the old keys are unchanged", () => {
+  const { body, kind } = peakBody(classicPage(macroData(SONG), player("200")));
+  assert.equal(kind, "hit");
+  assert.deepEqual(Object.keys(body), ["start", "end", "heat"]);
+  assert.equal((body as { start: number }).start, 78);
+  assert.equal((body as { end: number }).end, 125);
+});
+
+test("peakBody: no hook is {none: true}, with the heat when there is some, and bare when there is not", () => {
+  const decayPage = classicPage(macroData(buckets(100, 2, (i) => (i === 0 ? 1 : decay(i)))), player("200"));
+  const withHeat = peakBody(decayPage);
+  assert.equal(withHeat.kind, "none");
+  assert.deepEqual(Object.keys(withHeat.body), ["none", "heat"]);
+  assert.equal((withHeat.body as { none: boolean }).none, true);
+
+  assert.deepEqual(peakBody(classicPage({ frameworkUpdates: {} }, player("200"))), { body: { none: true }, kind: "none" });
+  assert.deepEqual(peakBody(""), { body: { none: true }, kind: "none" });
+});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `node --test lib/peak.test.ts 2>&1 | grep -E "does not provide an export|^# (tests|fail)"`
Expected: a `SyntaxError ... does not provide an export named 'analyseHtml'` line (the import fails before any test runs).

- [ ] **Step 3: Write the implementation**

```diff
diff --git a/lib/peak.ts b/lib/peak.ts
index 09751f5..f88724f 100644
--- a/lib/peak.ts
+++ b/lib/peak.ts
@@ -260,15 +260,55 @@ export function pickHook(buckets: Bucket[], durationSec: number): Hook | null {
   return hook.start < hook.end && hook.end - hook.start >= MIN_HOOK_SEC ? hook : null;
 }
 
-/** The whole job for one watch page: null whenever there is no safe hook
- *  (no heatmap, live, a set, unparseable, too short). */
-export function hookFromHtml(html: string): Hook | null {
+// ── the heat (the set screen's bars) ───────────────────────────────────────
+
+/** At most this many numbers go to the client. YouTube always sends 100. */
+export const MAX_HEAT = 100;
+
+/** The heatmap as the strip wants it: every bucket's score in order, clamped
+ *  to 0..1 and rounded to 2 decimals, at most 100 of them. [] when there are
+ *  too few buckets to be a heatmap. Bucket 0 is left as it is (inflated): the
+ *  strip ignores the start when it scales. */
+export function heatOf(buckets: Bucket[]): number[] {
+  if (buckets.length < MIN_BUCKETS) return [];
+  return buckets.slice(0, MAX_HEAT).map((b) => Math.round(Math.min(1, Math.max(0, b.score)) * 100) / 100);
+}
+
+export type PeakResult = { hook: Hook | null; heat: number[] };
+
+/** Everything /api/peak takes from one watch page, parsing it once. `hook` is
+ *  null whenever there is no safe hook (no heatmap, live, a set, unparseable,
+ *  too short). `heat` is [] for live pages, pages with no heatmap, and songs over
+ *  15 minutes: a set's bars would say nothing, so the strip draws its
+ *  decorative pattern there. A curve with no hook still has heat. */
+export function analyseHtml(html: string): PeakResult {
   const { data, player } = extractInitialData(html);
   const details = get(player, "videoDetails");
-  if (!details) return null;
+  if (!details) return { hook: null, heat: [] };
   // Live and ex-live content report nonsense durations and no stable heatmap.
   for (const flag of ["isLive", "isLiveContent", "isLowLatencyLiveStream", "isUpcoming"]) {
-    if (get(details, flag) === true) return null;
+    if (get(details, flag) === true) return { hook: null, heat: [] };
   }
-  return pickHook(heatmapOf(data), num(get(details, "lengthSeconds")));
+  const duration = num(get(details, "lengthSeconds"));
+  const buckets = heatmapOf(data);
+  const song = Number.isFinite(duration) && duration > 0 && duration <= MAX_SONG_SEC;
+  return { hook: pickHook(buckets, duration), heat: song ? heatOf(buckets) : [] };
+}
+
+/** The whole job for one watch page: null whenever there is no safe hook
+ *  (no heatmap, live, a set, unparseable, too short). */
+export function hookFromHtml(html: string): Hook | null {
+  return analyseHtml(html).hook;
+}
+
+/** What /api/peak answers: the hook (or `none`) and, when there is one, the heat
+ *  beside it. `kind` is how long the answer keeps (see the route). */
+export type PeakBody = { start: number; end: number; heat?: number[] } | { none: true; heat?: number[] };
+
+export function peakBody(html: string): { body: PeakBody; kind: "hit" | "none" } {
+  const { hook, heat } = analyseHtml(html);
+  const extra = heat.length > 0 ? { heat } : {};
+  return hook
+    ? { body: { start: hook.start, end: hook.end, ...extra }, kind: "hit" }
+    : { body: { none: true, ...extra }, kind: "none" };
 }
```

```diff
diff --git a/app/api/peak/route.ts b/app/api/peak/route.ts
index 412cb3b..f1dfd60 100644
--- a/app/api/peak/route.ts
+++ b/app/api/peak/route.ts
@@ -1,12 +1,15 @@
 import { NextResponse } from "next/server";
 import { parseVideoId } from "@/lib/playlists";
-import { hookFromHtml } from "@/lib/peak";
+import { peakBody, type PeakBody } from "@/lib/peak";
 
 export const runtime = "nodejs";
 export const maxDuration = 10;
 
 /** Auto-pick: the most-replayed moment of one song, as `{start, end}` seconds,
- *  or `{none: true}`.
+ *  or `{none: true}`, and beside it `heat`: up to 100 numbers 0 to 1 (two
+ *  decimals), the replay curve the set screen draws as bars. `heat` is left out
+ *  when there is none (a set over 15 minutes, no replay data), and a curve with
+ *  no hook still comes back as `{none: true, heat}`.
  *
  *  UNOFFICIAL. YouTube's "Most replayed" heatmap is in neither the Data API nor
  *  the IFrame API, only in the JSON embedded in the public watch page, so this
@@ -33,7 +36,7 @@ const NONE_CDN = `public, s-maxage=${DAY}`;
 /** Timeout, network error or a non-200: probably transient, so only an hour. */
 const FAILED_CDN = "public, s-maxage=3600";
 
-function reply(body: { start: number; end: number } | { none: true }, cdn: string) {
+function reply(body: PeakBody, cdn: string) {
   return NextResponse.json(body, {
     headers: {
       "Vercel-CDN-Cache-Control": cdn,
@@ -57,8 +60,8 @@ export async function GET(request: Request) {
       headers: { "user-agent": UA, "accept-language": "en-US,en;q=0.9" },
     });
     if (res.status !== 200) return reply({ none: true }, FAILED_CDN);
-    const hook = hookFromHtml(await res.text());
-    return hook ? reply(hook, HIT_CDN) : reply({ none: true }, NONE_CDN);
+    const { body, kind } = peakBody(await res.text());
+    return reply(body, kind === "hit" ? HIT_CDN : NONE_CDN);
   } catch {
     return reply({ none: true }, FAILED_CDN);
   }
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test lib/peak.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: `# tests 30`, `# pass 30`, `# fail 0` (the 23 existing tests are untouched and still green).

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, then `# tests 189`, `# pass 189`, `# fail 0`.

- [ ] **Step 5: Commit**

```bash
git add lib/peak.ts lib/peak.test.ts app/api/peak/route.ts
git commit -m "feat(peak): /api/peak returns heat next to start and end"
```

### Task 2.5: The heat in the cache and in the cue book

**Files:**
- Modify: `lib/autoCue.ts`, `lib/autoCues.ts`, `lib/autoCue.test.ts`, `lib/autoCues.test.ts` (additions and one import line)

**Interfaces:**
- Consumes: `/api/peak` from Task 2.4 (`{start, end, heat?}`, `{none: true, heat?}`).
- Produces (exact), `lib/autoCue.ts`: `type Peak = { cue: AutoCue | null; heat: number[] | null }`; `asHeat(x: unknown): number[] | null` (1 to 100 finite numbers in 0..1); `encodeEntry(cue, now, heat?)` (byte for byte the old output when there is no heat); `decodeEntry(raw, now): { cue: AutoCue | null; heat?: number[] } | null` (an old entry without heat is still good; garbled heat costs the heat, not the entry; same 7-day and 1-day expiries); `fetchPeak(videoId): Promise<Peak>` (one request, one cache entry, two at a time); `fetchAutoCue` and `fetchHeat` are views of it and share its request. Produces, `lib/autoCues.ts`: `new AutoCueBook(ask, askHeat?)`; `prefetchHeat(tracks, index, enabled)` (the current track and the next two, once each, hand-set songs included); `heatFor(id): number[] | null`; an arriving heat bumps `snapshot()` and notifies subscribers. `prefetch` and `effective` are unchanged.

- [ ] **Step 1: Write the failing tests**

```diff
diff --git a/lib/autoCue.test.ts b/lib/autoCue.test.ts
index 8955c46..90870c4 100644
--- a/lib/autoCue.test.ts
+++ b/lib/autoCue.test.ts
@@ -1,7 +1,7 @@
 // node --test
 import test from "node:test";
 import assert from "node:assert/strict";
-import { asCue, decodeEntry, encodeEntry, fetchAutoCue } from "./autoCue.ts";
+import { asCue, asHeat, decodeEntry, encodeEntry, fetchAutoCue, fetchHeat, fetchPeak } from "./autoCue.ts";
 
 const DAY = 86_400_000;
 const NOW = 1_800_000_000_000;
@@ -97,3 +97,81 @@ test("fetchAutoCue: dedupes, runs 2 at a time, remembers answers, never throws",
     g.fetch = realFetch;
   }
 });
+
+// ── heat (the strip's bars) ─────────────────────────────────────────────────
+
+const HEAT = [1, 0.4, 0.3, 0.55, 0.9, 0.6, 0.2];
+
+test("asHeat accepts 1 to 100 numbers in 0..1 and nothing else", () => {
+  assert.deepEqual(asHeat(HEAT), HEAT);
+  assert.deepEqual(asHeat(Array(100).fill(0.5)), Array(100).fill(0.5));
+  for (const bad of [null, undefined, "x", {}, [], Array(101).fill(0.5), [0.5, 1.2], [0.5, -0.1], [0.5, "1"], [0.5, NaN], [0.5, null]]) {
+    assert.equal(asHeat(bad), null, JSON.stringify(bad));
+  }
+});
+
+test("the heat is stored with the cue, same expiry: 7 days with a hook, 1 day with none", () => {
+  const hit = encodeEntry({ start: 40, end: 87 }, NOW, HEAT);
+  assert.deepEqual(decodeEntry(hit, NOW + 7 * DAY - 1), { cue: { start: 40, end: 87 }, heat: HEAT });
+  assert.equal(decodeEntry(hit, NOW + 7 * DAY), null);
+  const none = encodeEntry(null, NOW, HEAT);
+  assert.deepEqual(decodeEntry(none, NOW + DAY - 1), { cue: null, heat: HEAT });
+  assert.equal(decodeEntry(none, NOW + DAY), null);
+});
+
+test("an entry written before heat existed is still good, and is written byte for byte the same", () => {
+  const old = '{"at":1800000000000,"cue":{"start":40,"end":87}}';
+  assert.deepEqual(decodeEntry(old, NOW), { cue: { start: 40, end: 87 } });
+  assert.equal(encodeEntry({ start: 40, end: 87 }, NOW), old);
+  assert.equal(encodeEntry({ start: 40, end: 87 }, NOW, null), old);
+});
+
+test("a garbled heat costs the heat, not the entry", () => {
+  const raw = '{"at":1800000000000,"cue":{"start":40,"end":87},"heat":[5,"x"]}';
+  assert.deepEqual(decodeEntry(raw, NOW), { cue: { start: 40, end: 87 } });
+});
+
+test("fetchPeak and fetchHeat: one request gives the hook and the heat, and both are remembered", async () => {
+  const g = globalThis as unknown as { window?: unknown; fetch: unknown };
+  const realFetch = g.fetch;
+  const mem = new Map<string, string>();
+  g.window = {
+    localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) },
+  };
+  const calls: string[] = [];
+  g.fetch = async (url: string) => {
+    calls.push(url);
+    if (url.endsWith("=hhhhhhhhhhh")) return { ok: true, json: async () => ({ start: 40, end: 87, heat: HEAT }) };
+    if (url.endsWith("=iiiiiiiiiii")) return { ok: true, json: async () => ({ none: true, heat: HEAT }) };
+    if (url.endsWith("=jjjjjjjjjjj")) return { ok: true, json: async () => ({ none: true }) };
+    if (url.endsWith("=kkkkkkkkkkk")) return { ok: true, json: async () => ({ start: 40, end: 87, heat: [9, 9] }) };
+    return { ok: false, json: async () => ({}) };
+  };
+  try {
+    const [a, b, c, d] = await Promise.all([
+      fetchPeak("hhhhhhhhhhh"),
+      fetchPeak("iiiiiiiiiii"),
+      fetchPeak("jjjjjjjjjjj"),
+      fetchPeak("kkkkkkkkkkk"),
+    ]);
+    assert.deepEqual(a, { cue: { start: 40, end: 87 }, heat: HEAT });
+    assert.deepEqual(b, { cue: null, heat: HEAT }, "no hook, but the shape is kept");
+    assert.deepEqual(c, { cue: null, heat: null });
+    assert.deepEqual(d, { cue: { start: 40, end: 87 }, heat: null }, "bad heat is dropped, the hook is kept");
+
+    calls.length = 0;
+    assert.deepEqual(await fetchHeat("hhhhhhhhhhh"), HEAT);
+    assert.deepEqual(await fetchAutoCue("hhhhhhhhhhh"), { start: 40, end: 87 });
+    assert.deepEqual(await fetchHeat("iiiiiiiiiii"), HEAT);
+    assert.equal(await fetchAutoCue("iiiiiiiiiii"), null);
+    assert.equal(calls.length, 0, "answered from localStorage");
+  } finally {
+    delete g.window;
+    g.fetch = realFetch;
+  }
+});
+
+test("fetchHeat gives null without a browser or for a bad id", async () => {
+  assert.equal(await fetchHeat("dQw4w9WgXcQ"), null);
+  assert.equal(await fetchHeat("short"), null);
+});
```

```diff
diff --git a/lib/autoCues.test.ts b/lib/autoCues.test.ts
index 55625f6..920784e 100644
--- a/lib/autoCues.test.ts
+++ b/lib/autoCues.test.ts
@@ -383,3 +383,100 @@ test("engine: a null answer leaves everything exactly as it was", async (ctx) =>
   assert.equal(w.players[0].calls.length, a);
   assert.equal(w.players[1].calls.length, b2);
 });
+
+// ─── The heat (the strip's bars) ────────────────────────────────────────────
+
+const HEAT = [1, 0.4, 0.9, 0.2];
+
+/** A heat source whose answers the test hands out one at a time. */
+function fakeHeat() {
+  const asked: string[] = [];
+  const waiting = new Map<string, (h: number[] | null) => void>();
+  return {
+    asked,
+    askHeat: (id: string) => {
+      asked.push(id);
+      return new Promise<number[] | null>((resolve) => waiting.set(id, resolve));
+    },
+    answer(id: string, heat: number[] | null) {
+      waiting.get(id)?.(heat);
+    },
+  };
+}
+
+function heatBook() {
+  const f = fakeAsk();
+  const h = fakeHeat();
+  const b = new AutoCueBook(f.ask, h.askHeat);
+  return { b, f, h };
+}
+
+test("heat: the current track and the next two are asked about, once each", () => {
+  const { b, h } = heatBook();
+  b.prefetchHeat(FOUR, 0, true);
+  assert.deepEqual(h.asked, ["t0", "t1", "t2"]);
+  b.prefetchHeat(FOUR, 0, true);
+  assert.deepEqual(h.asked, ["t0", "t1", "t2"], "every render calls this");
+  b.prefetchHeat(FOUR, 1, true);
+  assert.deepEqual(h.asked, ["t0", "t1", "t2", "t3"]);
+});
+
+test("heat: a hand-set cue wins the window but its song is still asked about, for the bars", () => {
+  const { b, h } = heatBook();
+  b.prefetchHeat([tr(0, { start: 10, end: 50 }), tr(1), tr(2), tr(3)], 0, true);
+  assert.deepEqual(h.asked, ["t0", "t1", "t2"]);
+});
+
+test("heat: nothing is asked when it is off, or when there is no heat source, or no tracks", () => {
+  const { b, h } = heatBook();
+  b.prefetchHeat(FOUR, 0, false);
+  b.prefetchHeat([], 0, true);
+  assert.deepEqual(h.asked, []);
+  const plain = new AutoCueBook(fakeAsk().ask);
+  plain.prefetchHeat(FOUR, 0, true); // the old constructor: no heat, no throw
+  assert.equal(plain.heatFor("t0"), null);
+});
+
+test("heat: an answer is kept by video id, and tells the page it landed", async () => {
+  const { b, h } = heatBook();
+  let told = 0;
+  b.subscribe(() => told++);
+  const before = b.snapshot();
+  b.prefetchHeat(FOUR, 0, true);
+  assert.equal(b.heatFor("t0"), null);
+  h.answer("t0", HEAT);
+  await settle();
+  assert.deepEqual(b.heatFor("t0"), HEAT);
+  assert.equal(b.heatFor("t1"), null);
+  assert.equal(told, 1);
+  assert.equal(b.snapshot(), before + 1);
+});
+
+test("heat: a null answer, a failed ask and an answer after stop() leave nothing behind", async () => {
+  const { b, h } = heatBook();
+  b.prefetchHeat(FOUR, 0, true);
+  h.answer("t0", null);
+  await settle();
+  assert.equal(b.heatFor("t0"), null);
+  b.stop();
+  h.answer("t1", HEAT);
+  await settle();
+  assert.equal(b.heatFor("t1"), null, "dropped: the page is gone");
+
+  const bad = new AutoCueBook(fakeAsk().ask, () => Promise.reject(new Error("offline")));
+  bad.prefetchHeat(FOUR, 0, true);
+  await settle(); // must not throw an unhandled rejection
+  assert.equal(bad.heatFor("t0"), null);
+});
+
+test("heat does not disturb the hooks: asks and answers are separate", async () => {
+  const { b, f, h } = heatBook();
+  b.prefetch(FOUR, 0, true, () => 0);
+  b.prefetchHeat(FOUR, 0, true);
+  assert.deepEqual(f.asked, ["t0", "t1", "t2"]);
+  assert.deepEqual(h.asked, ["t0", "t1", "t2"]);
+  f.answer("t0", PICK);
+  h.answer("t0", HEAT);
+  await settle();
+  assert.deepEqual([b.effective(FOUR, "t0", true)[0].start, b.heatFor("t0")], [37, HEAT]);
+});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `node --test lib/autoCue.test.ts 2>&1 | grep -E "does not provide an export|^# (tests|fail)"`
Expected: a `does not provide an export named 'asHeat'` line.

Run: `node --test lib/autoCues.test.ts 2>&1 | grep -E "^not ok|^# (tests|pass|fail)"`
Expected: at least three `not ok` lines starting `not ok ... heat:` (the book has no `prefetchHeat` yet) and a non-zero `# fail`.

- [ ] **Step 3: Write the implementation**

Replace `lib/autoCue.ts` entirely:

```ts
/** Client side of auto-pick: ask /api/peak for a song's hook and its replay
 *  heat, remember the answer, never make the player wait on it.
 *
 *  `fetchAutoCue` resolves null for every failure and for "no hook", so a caller
 *  only ever branches on cue-or-null. Hand-set cues are the caller's to prefer:
 *  call this only for a track that has none. `fetchHeat` is the same request
 *  seen from the strip: the bars, or null.
 *
 *  The cache is localStorage under `lokey:peak:<id>`: 7 days for a hook, 1 day
 *  for "none"; the heat is stored in the same entry and lives as long as it.
 *  Failures (offline, 5xx, bad body) are not cached, so a blip doesn't cost the
 *  song its hook for a day. */

export type AutoCue = { start: number; end: number };

/** What one song's answer holds: the hook (null for "none") and the replay
 *  `heat` the set screen draws as bars (null when the song has none). */
export type Peak = { cue: AutoCue | null; heat: number[] | null };

const HIT_MS = 7 * 86_400_000;
const NONE_MS = 86_400_000;
const MAX_PARALLEL = 2;
const TIMEOUT_MS = 6000;
const MAX_HEAT = 100;
const NO_PEAK: Peak = { cue: null, heat: null };

// Same pattern as VIDEO_ID in playlists.ts, repeated so this file has no
// imports and `node --test` can load it as it is.
const ID = /^[A-Za-z0-9_-]{11}$/;

const key = (id: string) => `lokey:peak:${id}`;

// ── pure parts ─────────────────────────────────────────────────────────────

/** A usable cue, or null: finite seconds with 0 <= start < end. */
export function asCue(x: unknown): AutoCue | null {
  if (x === null || typeof x !== "object") return null;
  const { start, end } = x as Record<string, unknown>;
  if (typeof start !== "number" || typeof end !== "number") return null;
  return Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start < end
    ? { start, end }
    : null;
}

/** A usable heat: 1 to 100 finite numbers in 0..1, or null. */
export function asHeat(x: unknown): number[] | null {
  if (!Array.isArray(x) || x.length === 0 || x.length > MAX_HEAT) return null;
  return x.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1) ? (x as number[]) : null;
}

/** The heat is stored with the cue, under the same key and the same expiry. With
 *  no heat the entry is byte for byte what it was before heat existed. */
export function encodeEntry(cue: AutoCue | null, now: number, heat?: number[] | null): string {
  return JSON.stringify(heat ? { at: now, cue, heat } : { at: now, cue });
}

/** `{cue}` for a fresh entry (cue null = remembered "none"), with `heat` when
 *  the entry carries it; null for a miss: absent, corrupt, expired, or stamped
 *  in the future (clock changed). An entry written before heat existed has no
 *  heat and is still good. A garbled heat costs the heat, not the entry. */
export function decodeEntry(raw: string | null, now: number): { cue: AutoCue | null; heat?: number[] } | null {
  if (!raw) return null;
  try {
    const entry: unknown = JSON.parse(raw);
    if (entry === null || typeof entry !== "object") return null;
    const { at, cue, heat } = entry as Record<string, unknown>;
    if (typeof at !== "number") return null;
    const parsed = cue === null ? null : asCue(cue);
    if (cue !== null && !parsed) return null;
    const age = now - at;
    if (!(age >= 0 && age < (parsed ? HIT_MS : NONE_MS))) return null;
    const h = asHeat(heat);
    return h ? { cue: parsed, heat: h } : { cue: parsed };
  } catch {
    return null;
  }
}

// ── storage (guarded: SSR, private mode, quota, disabled cookies) ──────────

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function remembered(id: string): { cue: AutoCue | null; heat?: number[] } | null {
  try {
    return decodeEntry(storage()?.getItem(key(id)) ?? null, Date.now());
  } catch {
    return null;
  }
}

function remember(id: string, cue: AutoCue | null, heat: number[] | null) {
  try {
    storage()?.setItem(key(id), encodeEntry(cue, Date.now(), heat));
  } catch {
    // quota or private mode: the answer just isn't kept
  }
}

// ── network: 2 at a time, one request per id ───────────────────────────────

let running = 0;
const waiting: (() => void)[] = [];

/** The slot is handed straight to the next waiter, so `running` never dips
 *  below the real count and the limit holds. */
async function limited<T>(job: () => Promise<T>): Promise<T> {
  if (running < MAX_PARALLEL) running++;
  else await new Promise<void>((resolve) => waiting.push(resolve));
  try {
    return await job();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

async function load(id: string): Promise<Peak> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`/api/peak?v=${id}`, { signal: abort.signal });
    if (!res.ok) return NO_PEAK;
    const body: unknown = await res.json();
    const cue = asCue(body);
    const heat = asHeat((body as { heat?: unknown } | null)?.heat);
    if (cue) {
      remember(id, cue, heat);
      return { cue, heat };
    }
    if ((body as { none?: unknown } | null)?.none === true) {
      remember(id, null, heat);
      return { cue: null, heat };
    }
    return NO_PEAK;
  } catch {
    return NO_PEAK;
  } finally {
    clearTimeout(timer);
  }
}

const inflight = new Map<string, Promise<Peak>>();

/** One song's hook and heat, from one request (or from localStorage). Never
 *  rejects; every failure is `{cue: null, heat: null}`. */
export function fetchPeak(videoId: string): Promise<Peak> {
  if (typeof window === "undefined" || !ID.test(videoId)) return Promise.resolve(NO_PEAK);
  const known = remembered(videoId);
  if (known) return Promise.resolve({ cue: known.cue, heat: known.heat ?? null });

  let pending = inflight.get(videoId);
  if (!pending) {
    pending = limited(() => load(videoId))
      .catch(() => NO_PEAK)
      .finally(() => inflight.delete(videoId));
    inflight.set(videoId, pending);
  }
  return pending;
}

/** The hook alone (what auto-pick wants). Shares its request with `fetchHeat`. */
export function fetchAutoCue(videoId: string): Promise<AutoCue | null> {
  return fetchPeak(videoId).then((p) => p.cue);
}

/** The heat alone (what the strip wants). Shares its request with `fetchAutoCue`. */
export function fetchHeat(videoId: string): Promise<number[] | null> {
  return fetchPeak(videoId).then((p) => p.heat);
}
```

```diff
diff --git a/lib/autoCues.ts b/lib/autoCues.ts
index caad116..6e0f2dc 100644
--- a/lib/autoCues.ts
+++ b/lib/autoCues.ts
@@ -16,7 +16,12 @@ import type { AutoCue } from "./autoCue";
  *    your ears is left alone.
  *  - Nothing is asked unless `enabled` (the page opted in and hooks are on).
  *
- *  Answers are keyed by video id, so they stay good when the list changes. */
+ *  Answers are keyed by video id, so they stay good when the list changes.
+ *
+ *  The same book also keeps each song's replay heat (the strip's bars), which
+ *  comes from the same request but follows different rules: it is asked for
+ *  whenever the page opted in (hooks on or off), and for hand-set songs too,
+ *  because a hand-set cue wins the window but the bars still draw. */
 
 export const LATE_AFTER_S = 3;
 /** The current track and the next two. */
@@ -26,8 +31,11 @@ const handSet = (t: Track) => t.start !== undefined || t.end !== undefined;
 
 export class AutoCueBook {
   private ask: (videoId: string) => Promise<AutoCue | null>;
+  private askHeat: ((videoId: string) => Promise<number[] | null>) | null;
   private autos = new Map<string, AutoCue>();
   private asked = new Set<string>();
+  private heats = new Map<string, number[]>();
+  private askedHeat = new Set<string>();
   /** The track whose answer came too late to use while it plays. */
   private lateFor: string | null = null;
   private current = "";
@@ -36,8 +44,12 @@ export class AutoCueBook {
   private version = 0;
   private listeners = new Set<() => void>();
 
-  constructor(ask: (videoId: string) => Promise<AutoCue | null>) {
+  constructor(
+    ask: (videoId: string) => Promise<AutoCue | null>,
+    askHeat?: (videoId: string) => Promise<number[] | null>,
+  ) {
     this.ask = ask;
+    this.askHeat = askHeat ?? null;
   }
 
   /** For useSyncExternalStore: the number changes whenever an answer lands. */
@@ -81,6 +93,35 @@ export class AutoCueBook {
     }
   }
 
+  /** Ask for the replay heat of the current track and the next two, once each.
+   *  Safe to call on every render. Hand-set songs are asked about too. */
+  prefetchHeat(tracks: Track[], index: number, enabled: boolean) {
+    const len = tracks.length;
+    if (len === 0 || !enabled || !this.askHeat) return;
+    const at = Math.min(Math.max(index, 0), len - 1);
+    for (let n = 0; n < Math.min(LOOKAHEAD, len); n++) {
+      const id = tracks[(at + n) % len].yt;
+      if (this.heats.has(id) || this.askedHeat.has(id)) continue;
+      this.askedHeat.add(id);
+      this.askHeat(id).then(
+        (heat) => this.heatArrived(id, heat),
+        () => {}, // fetchHeat never rejects; a fake might
+      );
+    }
+  }
+
+  /** The heat of one song, or null when there is none (yet). */
+  heatFor(id: string): number[] | null {
+    return this.heats.get(id) ?? null;
+  }
+
+  private heatArrived(id: string, heat: number[] | null) {
+    if (!heat || !this.alive) return;
+    this.heats.set(id, heat);
+    this.version++;
+    for (const listener of this.listeners) listener();
+  }
+
   private arrived(id: string, cue: AutoCue | null) {
     if (!cue || !this.alive) return;
     if (id === this.current && this.playhead() >= LATE_AFTER_S) this.lateFor = id;
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test lib/autoCue.test.ts lib/autoCues.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: `# tests 42`, `# pass 42`, `# fail 0` (12 and 30; the 6 and 24 existing tests are unchanged).

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, then `# tests 201`, `# pass 201`, `# fail 0`.

- [ ] **Step 5: Commit**

```bash
git add lib/autoCue.ts lib/autoCues.ts lib/autoCue.test.ts lib/autoCues.test.ts
git commit -m "feat(autocue): cache the replay heat with the cue and keep it in the cue book"
```

### Task 2.6: `useQueue` exposes the heat and Play full

**Files:**
- Modify: `lib/useQueue.ts`

**Interfaces:**
- Consumes: `fetchAutoCue`, `fetchHeat` (Task 2.5), `AutoCueBook#prefetchHeat`/`heatFor` (Task 2.5), `startPlayFull`, `activeFull`, `applyPlayFull`, `type PlayFull` (Task 2.3).
- Produces: `useQueue(tracks, { autoPick })` now also returns (exact): `effective: Track[]` (hand-set cues, auto-picked cues folded in, and the Play full change); `heat: number[] | null` (the current track's replay heat); `playFull: boolean`; `setPlayFull(on: boolean): void` (resets by itself when the current track changes; stores nothing); `video: { elapsed: number; duration: number; seek: (seconds: number) => void }` (the live video's absolute seconds: `elapsed` and `duration` at the top level stay hook-relative). The heat is requested whenever `autoPick` is on, hooks on or off.

- [ ] **Step 1: Apply the change**

```diff
diff --git a/lib/useQueue.ts b/lib/useQueue.ts
index 9ba1e7e..7288757 100644
--- a/lib/useQueue.ts
+++ b/lib/useQueue.ts
@@ -6,8 +6,10 @@ import { activeCue, displayArtist, displayTitle, hasCue, playWindow, step } from
 import { useHook, setHook, readHook } from "./useHook";
 import { setPlayhead } from "./playhead";
 import { useDecks } from "./useDecks";
-import { fetchAutoCue } from "./autoCue";
+import { fetchAutoCue, fetchHeat } from "./autoCue";
 import { AutoCueBook } from "./autoCues";
+import { activeFull, applyPlayFull, startPlayFull } from "./playFull";
+import type { PlayFull } from "./playFull";
 
 /** Queue state, keyboard, Media Session, and dead-track recovery — everything
  *  every page shares. The markup is where the pages actually differ.
@@ -15,7 +17,9 @@ import { AutoCueBook } from "./autoCues";
  *  `autoPick` is opt-in: only playlist pages pass it. The main rotation and the
  *  forecast rooms are long sets and mixes, which are never auto-cut. With it on
  *  (and hooks on), tracks that have no hand-set cue get one from `lib/autoCue.ts`:
- *  see `AutoCueBook` for what is asked and when an answer may be used. */
+ *  see `AutoCueBook` for what is asked and when an answer may be used. The same
+ *  `autoPick` also fetches each song's replay `heat` (the set screen's bars), hooks
+ *  on or off. */
 export function useQueue(tracks: Track[], { autoPick = false }: { autoPick?: boolean } = {}) {
   const [index, setIndex] = useState(0);
   const [notice, setNotice] = useState<string | null>(null);
@@ -55,14 +59,28 @@ export function useQueue(tracks: Track[], { autoPick = false }: { autoPick?: boo
   // is THAT list the engine and the window maths below get. A hand-set cue is
   // never replaced, and a cue that arrives while its track is already playing is
   // held back (see AutoCueBook) so the song in your ears is not yanked.
-  const [book] = useState(() => new AutoCueBook(fetchAutoCue));
+  const [book] = useState(() => new AutoCueBook(fetchAutoCue, fetchHeat));
   const found = useSyncExternalStore(book.subscribe, book.snapshot, () => 0);
   const autoOn = autoPick && hook;
+
+  // Play full: the current song without the end of its hook, for this play only.
+  // It dies as soon as another track is current (adjusted during render, like the
+  // list reset below, so there is no frame with the old request still applied).
+  const [full, setFull] = useState<PlayFull | null>(null);
+  const activeF = activeFull(full, index, tracks);
+  if (full && !activeF) setFull(null);
+
   const effective = useMemo(
-    () => book.effective(tracks, track.yt, autoOn),
+    () => applyPlayFull(book.effective(tracks, track.yt, autoOn), index, activeF),
     // `found` is what changes when an answer lands: it is not read, it is the trigger.
     // eslint-disable-next-line react-hooks/exhaustive-deps
-    [book, found, tracks, track.yt, autoOn],
+    [book, found, tracks, track.yt, autoOn, index, activeF],
+  );
+  // The replay heat of the current song, or null (then the strip is decorative).
+  const heat = useMemo(
+    () => book.heatFor(track.yt),
+    // eslint-disable-next-line react-hooks/exhaustive-deps
+    [book, found, track.yt],
   );
   const live = effective[index] ?? effective[0];
   useEffect(() => {
@@ -74,6 +92,10 @@ export function useQueue(tracks: Track[], { autoPick = false }: { autoPick?: boo
     // the switch is read from storage here: hooks off must mean no requests.
     book.prefetch(tracks, index, autoPick && readHook(), now);
   }, [book, tracks, index, autoPick, hook, now]);
+  useEffect(() => {
+    // The bars do not depend on the hooks switch: ask whenever the page opted in.
+    book.prefetchHeat(tracks, index, autoPick);
+  }, [book, tracks, index, autoPick]);
 
   const win = playWindow(live, hook, yt.duration);
   const offset = win.cued ? win.start : 0;
@@ -82,6 +104,11 @@ export function useQueue(tracks: Track[], { autoPick = false }: { autoPick?: boo
   const duration = win.cued ? span : yt.duration;
   const { seek: seekVideo } = yt;
   const seek = useCallback((seconds: number) => seekVideo(seconds + offset), [seekVideo, offset]);
+  const mode = yt.mode;
+  const setPlayFull = useCallback(
+    (on: boolean) => setFull(on ? startPlayFull(tracks, index, mode, now()) : null),
+    [tracks, index, mode, now],
+  );
   // For the UI: the window that is playing, and whether a person or auto-pick set it.
   const cue = activeCue(live, hook, yt.duration, !hasCue(track));
 
@@ -222,5 +249,19 @@ export function useQueue(tracks: Track[], { autoPick = false }: { autoPick?: boo
      *  end not known yet. `auto` is true when auto-pick found it, false when a
      *  person set it. Seconds in the video's own time. */
     cue,
+    /** The list the engine is playing: hand-set cues, auto-picked cues folded in,
+     *  and the Play full change. For the setlist's IN times. */
+    effective,
+    /** The replay heat of the current track (up to 100 numbers 0..1), or null. */
+    heat,
+    /** Play full is on for the current track: it plays to its natural end. */
+    playFull: activeF !== null,
+    /** Turn Play full on for the current track (true) or off (false). It resets
+     *  by itself when the track changes. Nothing is stored. */
+    setPlayFull,
+    /** The live video in its own, absolute seconds. `elapsed` and `duration` above
+     *  are hook-relative (they span only the hook while one plays); the strip
+     *  shows the whole song, so it reads these. */
+    video: { elapsed: yt.elapsed, duration: yt.duration, seek: seekVideo },
   };
 }
```

- [ ] **Step 2: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output (the lint rule about setting state during render stays quiet: the reset follows the pattern already used for the list reset), then `# tests 201`, `# pass 201`, `# fail 0`. `Forecast` and `Room` keep compiling: they destructure only what they used.

- [ ] **Step 3: Commit**

```bash
git add lib/useQueue.ts
git commit -m "feat(queue): expose heat, Play full, the effective list and the absolute video clock"
```

### Task 2.7: `BarStrip`, `SetRow`, `CoverWash`

**Files:**
- Create: `components/BarStrip.tsx`, `components/SetRow.tsx`, `components/CoverWash.tsx`
- Modify: `app/globals.css` (between the `STREAM2` markers only)

**Interfaces:**
- Consumes: `lib/heat.ts` (Task 2.1), `fmt` from `lib/player.ts`, `Thumb` (Foundation), the CSS classes and Tailwind names from the contract table.
- Produces (exact):
  - `BarStrip({ videoId: string, heat: number[] | null, hook: HookWindow | null, elapsed: number, duration: number, onSeek: (seconds: number) => void })`: `role="slider"`, pointer drag (the seek is sent on release), keys Left/Right 5 s and Home/End (they `stopPropagation`), 88 bars (real when `heat` gives 88, else `seededBars`), IN and OUT flags only when `hook` is not null, a 3px playhead, times underneath. Seconds are the video's own.
  - `SetRow({ index: number, id: string, title: string, artist: string, tag: string, current: boolean, onPick: (index: number) => void })`: an `<li>` holding the whole-row button; the current row is a `card` with `data-current` and shows `Thumb`.
  - `CoverWash({ videoId: string })`: the faded, blurred, masked cover, `aria-hidden`, `-z-10`.

- [ ] **Step 1: Create `components/BarStrip.tsx`**

```tsx
"use client";

import { useMemo, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { fmt } from "@/lib/player";
import {
  BAR_COUNT,
  barStates,
  flagPercents,
  playheadPercent,
  seekFromKey,
  seekFromPointer,
  seededBars,
  toBars,
} from "@/lib/heat";
import type { BarState, HookWindow } from "@/lib/heat";

const TONE: Record<BarState, string> = {
  off: "bg-bar-off",
  on: "bg-bar-on",
  played: "bg-accent",
};

type Props = {
  /** Seeds the decorative pattern, and keys the bars to the song. */
  videoId: string;
  /** The replay heat of this song (up to 100 numbers 0..1), or null. */
  heat: number[] | null;
  /** The hook window in the video's own seconds. null = the whole song plays
   *  (hooks off, no hook, Play full): every bar counts and there are no flags. */
  hook: HookWindow | null;
  /** The live video's playhead and length, in the video's own seconds. */
  elapsed: number;
  duration: number;
  /** Absolute seconds in the video. The engine clamps. */
  onSeek: (seconds: number) => void;
};

/** The timeline: 88 bars, each as tall as its slice of the song is replayed, IN
 *  and OUT flags at the hook window's edges, a playhead, and the times beneath.
 *
 *  The bars are DECORATIVE whenever `heat` is null (a set over 15 minutes, no
 *  replay data, the request failed): the seeded pattern says nothing about the
 *  song. The bars are aria-hidden either way; what a screen reader gets is the
 *  slider, with its position as text.
 *
 *  Pointer: press, drag, release. The playhead follows the pointer while it is
 *  down and the seek happens once, on release, so a drag does not ask YouTube to
 *  seek 60 times a second. Keyboard (the strip is focusable): Left and Right
 *  move 5 s, Home and End jump. Those keys never reach the page's own handler,
 *  which would otherwise take Left and Right as previous and next track. */
export function BarStrip({ videoId, heat, hook, elapsed, duration, onSeek }: Props) {
  // Seconds under the pointer while it is down; null otherwise.
  const [drag, setDrag] = useState<number | null>(null);

  const heights = useMemo(() => {
    const real = heat ? toBars(heat, BAR_COUNT) : [];
    return real.length === BAR_COUNT ? real : seededBars(videoId, BAR_COUNT);
  }, [heat, videoId]);

  const shown = drag ?? elapsed;
  const states = barStates(BAR_COUNT, hook, shown, duration);
  const flags = flagPercents(hook, duration);
  const ready = Number.isFinite(duration) && duration > 0;

  const secondsAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return seekFromPointer(e.clientX - box.left, box.width, duration);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = seekFromKey(e.key, elapsed, duration);
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    onSeek(next);
  };

  return (
    <div className="mt-10">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Seek"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={ready ? Math.round(duration) : 0}
        aria-valuenow={ready ? Math.round(Math.min(elapsed, duration)) : 0}
        aria-valuetext={ready ? `${fmt(elapsed)} of ${fmt(duration)}` : "Not loaded yet"}
        aria-disabled={!ready}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          if (!ready) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag(secondsAt(e));
        }}
        onPointerMove={(e) => {
          if (drag !== null) setDrag(secondsAt(e));
        }}
        onPointerUp={(e) => {
          if (drag === null) return;
          onSeek(secondsAt(e));
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
        className="relative h-24 cursor-pointer touch-pan-y select-none rounded-sm"
      >
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex h-[72px] items-center gap-[2px]">
          {heights.map((h, i) => (
            <i
              key={i}
              className={`block flex-1 rounded-full transition-colors duration-200 ${TONE[states[i]]}`}
              style={{ height: `${Math.round(h * 100)}%` }}
            />
          ))}
        </div>

        {flags && hook && (
          <>
            <Flag pct={flags.start} label={`IN ${fmt(hook.start)}`} side={flags.start < 14 ? "right" : "left"} />
            <Flag pct={flags.end} label={`OUT ${fmt(hook.end)}`} side={flags.end > 86 ? "left" : "right"} />
          </>
        )}

        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-0 top-3.5 w-[3px] -translate-x-px rounded-full bg-fg ${
            drag !== null ? "shadow-glow" : "shadow-playhead"
          }`}
          style={{ left: `${playheadPercent(shown, duration)}%` }}
        />
      </div>

      <div aria-hidden="true" className="display mt-2 flex justify-between text-time text-fg-2">
        <span>{fmt(shown)}</span>
        <span>{ready ? fmt(duration) : "–:––"}</span>
      </div>
    </div>
  );
}

/** A 3px accent line at one edge of the hook window, with its label above it.
 *  `side` is which side of the line the label sits on (it flips near an edge of
 *  the strip so it never runs off). */
function Flag({ pct, label, side }: { pct: number; label: string; side: "left" | "right" }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 top-[22px] border-l-[3px] border-accent"
      style={{ left: `${pct}%` }}
    >
      <span
        className={`display absolute -top-[18px] whitespace-nowrap text-time text-accent ${
          side === "left" ? "right-2" : "left-2"
        }`}
      >
        {label}
      </span>
    </span>
  );
}
```

- [ ] **Step 2: Create `components/SetRow.tsx`**

```tsx
"use client";

import { Thumb } from "./Thumb";

type Props = {
  /** Position in the setlist, from 0. */
  index: number;
  /** The video id: its thumbnail is the cover on the current row. */
  id: string;
  title: string;
  artist: string;
  /** "IN 1:12" or "FULL" (see `inTag`). */
  tag: string;
  current: boolean;
  /** The whole row is the button. The current row toggles play and pause. */
  onPick: (index: number) => void;
};

/** One row of the setlist: index, title with the artist quietly after it, and
 *  where the hook comes in. The current row is a card: accent edge and wash,
 *  with the song's cover. */
export function SetRow({ index, id, title, artist, tag, current, onPick }: Props) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(index)}
        aria-current={current ? "true" : undefined}
        data-current={current ? "true" : undefined}
        className={`flex min-h-14 w-full items-center gap-3.5 px-3 py-2 text-left sm:gap-4 ${
          current ? "card my-1 py-1.5 pl-2 pr-3.5" : "border-b-2 border-line-soft"
        }`}
      >
        <span className={`display w-6 shrink-0 text-time ${current ? "text-accent" : "text-fg-3"}`}>
          {String(index + 1).padStart(2, "0")}
        </span>
        {current && <Thumb id={id} eager className="size-[38px] rounded-sm" />}
        <span className="min-w-0 flex-1 truncate text-sm text-fg">
          {title}
          <em className="ml-2 not-italic text-fg-3">{artist}</em>
        </span>
        <span className="display shrink-0 text-time text-fg-3">{tag}</span>
      </button>
    </li>
  );
}
```

- [ ] **Step 3: Create `components/CoverWash.tsx`**

```tsx
"use client";

/** The faded cover behind the title: the current song's thumbnail, blurred, at
 *  about 20% opacity, masked into the top-left corner (`.cover-wash` in
 *  globals.css). Decorative, so aria-hidden and an empty alt.
 *
 *  It sits BEHIND everything (`-z-10` inside the screen's stacking context) and
 *  on a phone it is the only thing under the tiles: nothing is ever drawn over
 *  a YouTube player. Hotlinked from i.ytimg.com, never stored. `maxresdefault`
 *  is the sharp one; older uploads have none, so `hqdefault` stands in. */
export function CoverWash({ videoId }: { videoId: string }) {
  return (
    <div
      aria-hidden="true"
      className="cover-wash pointer-events-none absolute left-0 top-0 -z-10 h-[46%] w-full lg:w-[64%]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={videoId}
        src={`https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`}
        alt=""
        decoding="async"
        draggable={false}
        onError={(e) => {
          const img = e.currentTarget;
          if (img.dataset.fallback) img.style.visibility = "hidden";
          else {
            img.dataset.fallback = "1";
            img.src = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
          }
        }}
        className="size-full scale-110 object-cover opacity-20 blur-2xl"
      />
    </div>
  );
}
```

- [ ] **Step 4: Add the wash CSS**

In `app/globals.css`, replace the two marker lines `/* STREAM2:START */` and `/* STREAM2:END */` (they are adjacent) with:

```css
/* STREAM2:START */
/* The faded cover behind the set's title: masked into the top-left corner. */
.cover-wash {
  -webkit-mask-image: radial-gradient(85% 90% at 0% 0%, black 0%, transparent 100%);
  mask-image: radial-gradient(85% 90% at 0% 0%, black 0%, transparent 100%);
}
.cover-wash img {
  animation: wash-in 0.8s var(--ease-out) both;
}
@keyframes wash-in {
  from { opacity: 0; }
  to { opacity: 0.2; }
}
/* STREAM2:END */
```

- [ ] **Step 5: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && python3 scripts/check-contrast.py | tail -1`
Expected: no tsc or eslint output, `OK: all token checks pass` (no raw hex was added).

- [ ] **Step 6: Commit**

```bash
git add components/BarStrip.tsx components/SetRow.tsx components/CoverWash.tsx app/globals.css
git commit -m "feat(set): bar strip, setlist row and cover wash"
```

### Task 2.8: `SetScreen`, the routes, and the browser checks

**Files:**
- Create: `components/SetScreen.tsx`, `app/room/[id]/page.tsx`
- Modify: `app/p/[code]/page.tsx`

**Interfaces:**
- Consumes: `useQueue` (Task 2.6), `BarStrip`/`SetRow`/`CoverWash` (Task 2.7), `Deck` from `components/Decks.tsx` (unchanged), `TopBar`, `HookSwitch`, `Pill`, `NavLink` (Foundation), `inTag`, `hookMinutes`, `songCount` (Task 2.2), `QUEUE`, `SLOW_RNB`.
- Produces: `SetScreen({ name: string, tracks: Track[], links?: NavLink[], editor?: ReactNode })`; the route `/room/[id]` (`dynamicParams = false`, only `slow-rnb`); `/p/[code]` renders `SetScreen` with the owner `PlaylistEditor` as `editor` (null for curated lists).

How the decks stay put (the technique, copied from `PlayerShell`): the two `Deck`s are rendered in one fixed container, always deck 0 then deck 1, with `key={id}` and the same component at the same position. Which one is on air changes only `className` (`row-start-1` or `row-start-2` in a grid, and the edge colour), never the tree, so an iframe is never moved and never reloads. In single mode deck 1 is not rendered. `Deck`'s own markup (`header`, the box, the player) is not changed.

- [ ] **Step 1: Create `components/SetScreen.tsx`**

```tsx
"use client";

import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import type { Track } from "@/lib/queue";
import { useQueue } from "@/lib/useQueue";
import { displayArtist, displayTitle } from "@/lib/player";
import { hookMinutes, inTag, songCount } from "@/lib/setlist";
import { BarStrip } from "./BarStrip";
import { CoverWash } from "./CoverWash";
import { Deck } from "./Decks";
import { HookSwitch } from "./HookSwitch";
import { Pill } from "./Pill";
import { SetRow } from "./SetRow";
import { TopBar } from "./TopBar";
import type { NavLink } from "./TopBar";

type Props = {
  /** The room's or playlist's name. It is the page's h1 (read by screen
   *  readers; the song is the big text) and names the setlist. */
  name: string;
  tracks: Track[];
  links?: NavLink[];
  /** The owner's playlist editor, shown below the set. */
  editor?: ReactNode;
};

/** The set: one screen for the built-in room and for any playlist.
 *
 *  Left: what is playing (overline, title, artist), the bar strip, three pills,
 *  then the setlist under both columns. Right (from `lg`): the two YouTube
 *  tiles, ON AIR with an accent edge and UP NEXT. On a phone the tiles stack
 *  under the pills, each 240 x 200, and the setlist follows.
 *
 *  THE RULE (same as the old PlayerShell): the two decks are rendered here,
 *  always deck 0 then deck 1, in one container, and are never moved. Which one
 *  is on air changes only the grid row they sit in (`row-start-*`) and the edge
 *  colour, so a swap is pure CSS and no iframe reloads. In single mode (iPhone,
 *  iPad) there is one tile.
 *
 *  Compliance, unchanged: both tiles always visible, at least 200 x 200 (the
 *  player inside has `min-h-[200px]`), controls on, nothing drawn over either.
 *  The cover wash is behind everything. */
export function SetScreen({ name, tracks, links = [], editor }: Props) {
  // Playlists and the built-in room are songs and sets: auto-pick finds each
  // song's hook and its replay heat. Sets over 15 minutes are never cut.
  const q = useQueue(tracks, { autoPick: true });
  const { decks, track, index, effective, heat, cue, hook, playFull, setPlayFull, playing, ready, notice, video } = q;

  // The hook window the strip shows; null = the whole song (hooks off, no hook, Play full).
  const win = cue && !playFull ? { start: cue.start, end: cue.end } : null;
  const minutes = hook ? hookMinutes(effective) : null;

  return (
    <div className="relative isolate min-h-dvh overflow-hidden">
      <CoverWash videoId={track.yt} />

      <TopBar step="2 / 2" links={links}>
        <HookSwitch />
      </TopBar>

      <main id="main" className="frame grid grid-cols-[minmax(0,1fr)] gap-x-10 pb-20 pt-4 lg:grid-cols-[minmax(0,1fr)_31%]">
        <h1 className="sr-only">{name}</h1>

        <section aria-label="Now playing" className="min-w-0 lg:col-start-1 lg:row-start-1">
          <p className="kicker mt-4">
            Now playing · {index + 1} of {tracks.length}
          </p>
          <h2 className="display mt-3 line-clamp-3 text-balance text-set">{displayTitle(track)}</h2>
          <p className="mt-2 text-fg-2">{displayArtist(track)}</p>
          <p role="status" aria-live="polite" className="mt-1 min-h-5 text-sm text-accent">
            {notice}
          </p>

          <BarStrip
            videoId={track.yt}
            heat={heat}
            hook={win}
            elapsed={video.elapsed}
            duration={video.duration}
            onSeek={video.seek}
          />

          <div className="mt-4 flex flex-wrap gap-2.5">
            <Pill variant="solid" onClick={q.toggle} disabled={!ready}>
              {playing ? "Pause" : "Play"}
            </Pill>
            <Pill variant="outline" onClick={() => q.skip(1)}>
              Next
              <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
            </Pill>
            <Pill
              variant="accent"
              aria-pressed={playFull}
              disabled={!cue && !playFull}
              onClick={() => setPlayFull(!playFull)}
              title="Let this song play to its end"
            >
              Play full
            </Pill>
          </div>
        </section>

        <div className="mt-8 grid min-w-0 content-start gap-3 lg:col-start-2 lg:row-start-1 lg:mt-5">
          {([0, 1] as const).map((id) => {
            if (id === 1 && decks.mode === "single") return null;
            const onAir = id === decks.live;
            return (
              <Deck
                key={id}
                hostRef={decks.hosts[id]}
                // Same cell column, the rows decide who is on top. Nothing else moves.
                className={`col-start-1 w-60 max-w-full lg:w-full ${onAir ? "row-start-1" : "row-start-2"}`}
                innerClassName={`overflow-hidden rounded-sm border-2 transition-colors duration-200 ${
                  onAir ? "border-accent" : "border-line"
                }`}
                flush
                header={
                  <p className="cap mb-2 flex gap-2 overflow-hidden">
                    <span className="shrink-0">{onAir ? "On air" : "Up next"}</span>
                    {!onAir && decks.next && (
                      <span className="min-w-0 truncate font-sans normal-case tracking-normal text-fg-2">
                        {displayTitle(decks.next)}
                      </span>
                    )}
                  </p>
                }
              />
            );
          })}
          <p className={`mt-1 text-xs text-fg-3 ${decks.mode === "single" ? "row-start-2" : "row-start-3"}`}>
            Plays through YouTube. With YouTube Premium there are no ads.
          </p>
        </div>

        <section aria-label={`${name} setlist`} className="mt-10 min-w-0 lg:col-span-2 lg:row-start-2">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="cap">Setlist · {songCount(tracks.length)}</h3>
            {minutes !== null && <span className="cap">{minutes} min with hooks</span>}
          </div>
          <ol className="mt-2">
            {tracks.map((t, i) => (
              <SetRow
                key={`${t.yt}-${i}`}
                index={i}
                id={t.yt}
                title={displayTitle(t)}
                artist={displayArtist(t)}
                tag={inTag(i === index && playFull ? {} : (effective[i] ?? t), hook)}
                current={i === index}
                onPick={q.pick}
              />
            ))}
          </ol>
        </section>

        {editor && <div className="mt-10 min-w-0 lg:col-span-2">{editor}</div>}
      </main>
    </div>
  );
}
```

- [ ] **Step 2: Create the route and switch `/p/[code]` to it**

```tsx
import type { Metadata } from "next";
import { SetScreen } from "@/components/SetScreen";
import { QUEUE, SLOW_RNB } from "@/lib/queue";

/** The built-in room. One id today; any other id is a 404 (`dynamicParams`). */
export function generateStaticParams() {
  return [{ id: SLOW_RNB.id }];
}

export const dynamicParams = false;

export const metadata: Metadata = {
  title: `${SLOW_RNB.name} · Lokey`,
  description: "Sessions, sets and slow ones. DJ sessions, radio sets and late-night singles.",
};

export default function RoomPage() {
  return <SetScreen name={SLOW_RNB.name} tracks={QUEUE} />;
}
```

```diff
diff --git a/app/p/[code]/page.tsx b/app/p/[code]/page.tsx
index 167c223..1b27cdf 100644
--- a/app/p/[code]/page.tsx
+++ b/app/p/[code]/page.tsx
@@ -1,6 +1,6 @@
 import type { Metadata } from "next";
 import { notFound } from "next/navigation";
-import { Room } from "@/components/Room";
+import { SetScreen } from "@/components/SetScreen";
 import { PlaylistEditor } from "@/components/PlaylistEditor";
 import { getPlaylist, markRefreshed } from "@/lib/store";
 import { refreshTracks } from "@/lib/resolveTrack";
@@ -36,11 +36,10 @@ export default async function PlaylistPage({
   }
 
   return (
-    <Room
-      title={playlist.title}
-      note={code}
+    <SetScreen
+      name={playlist.title}
       tracks={tracks.map(toTrack)}
-      back={{ href: "/playlists", label: "Playlists" }}
+      links={[{ href: "/playlists", label: "Playlists" }]}
       editor={
         playlist.curated ? null : (
           <PlaylistEditor
```

- [ ] **Step 3: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && python3 scripts/check-contrast.py | tail -1 && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, `OK: all token checks pass`, `# tests 201`, `# pass 201`, `# fail 0`.

Run: `./node_modules/.bin/next build 2>&1 | grep -E "rror|Compiled|room|/p/"`
Expected: `✓ Compiled successfully`, `├ ƒ /p/[code]`, `● /room/[id]`, `└ /room/slow-rnb`, no `rror` lines. (`/p/[code]` needs a database, so it cannot be rendered here; it builds and type-checks.)

- [ ] **Step 4: Check it in a real browser**

Write `naux-check.mjs` (Appendix A) to `/Users/apple/Corsw/inbox/lokey-checks/`, then:

```bash
mkdir -p /Users/apple/Corsw/inbox/lokey-checks/shots-set
./node_modules/.bin/next build > /dev/null 2>&1 && (./node_modules/.bin/next start -p 3320 > /tmp/lokey-3320.log 2>&1 & echo $! > /tmp/lokey-3320.pid)
sleep 3
node /Users/apple/Corsw/inbox/lokey-checks/naux-check.mjs http://localhost:3320 /Users/apple/Corsw/inbox/lokey-checks/shots-set
kill "$(cat /tmp/lokey-3320.pid)"
```

Expected (takes a couple of minutes: it plays YouTube): every line `PASS`, last line `ALL PASSED`. For each of `set@1440`, `set@2383` and `set@390` the checks are: two iframes; every iframe at least 200 by 200 (356 by 200 on the wide screens, 236 by 200 on the phone); no overlap between an iframe and any button, link, row or the other iframe; nothing drawn over a player (probes the centre and corners); no horizontal scroll and nothing past the right edge; the strip drag seeks to about 25%; ArrowRight seeks +5 s and does not skip the track; Home seeks to the start; the same iframe nodes and ancestry after Next (a swap); still at least 200 by 200 after the swap. Then, with an iPhone user agent at 390 by 844 (`set@iphone`): exactly one tile, at least 200 by 200, captioned "On air", and no "Up next" caption. Open `shots-set/set-1440.png`, `set-390.png` and `set-1440-swapped.png` with the Read tool: lime LOKEY and Hooks pill, huge caps title, bar strip with the played part lit, three pills, "ON AIR" tile with a lime edge over "UP NEXT", the setlist with the current row outlined in lime.

If a late-offset seek hangs in headless Chromium, that is the known environment limit; the script uses a short single, hooks off, and early offsets for that reason. A real failure is any `FAIL` line in the geometry, overlap, overflow or swap checks.

- [ ] **Step 5: Commit**

```bash
git add components/SetScreen.tsx "app/room/[id]/page.tsx" "app/p/[code]/page.tsx"
git commit -m "feat(set): the set screen for the built-in room and every playlist"
```

Then merge into `feat/lokey-v2` (this is the point where stream 4 phase B may start once stream 3 is merged too):

```bash
cd /Users/apple/Corsw/.wt/lokey/v2
git merge --no-ff feat/naux-set -m "merge feat/naux-set into lokey-v2"
```

Expected: `Merge made by the 'ort' strategy.`


---

# Stream 3: The picker

Worktree `/Users/apple/Corsw/.wt/lokey/naux-picker`, branch `feat/naux-picker`, created from `feat/lokey-v2` **after Wave 0** (so `lib/heat.ts` and `lib/setlist.ts` exist). It may touch only the files listed under "Stream 3" in "File structure"; in `app/globals.css` only between the `STREAM3` markers. It runs in parallel with streams 2 and 4.

### Task 3.1: Rooms, previews and the paste hand-off (`lib/rooms.ts`)

**Files:**
- Create: `lib/rooms.ts`, `lib/rooms.test.ts`

**Interfaces:**
- Consumes: `QUEUE`, `SLOW_RNB` (`lib/queue.ts`), `FORECAST` (`lib/forecast.ts`), `classifyLink`, `type StoredTrack` (`lib/playlists.ts`), `displayTitle`, `displayArtist` (`lib/player.ts`), `hookMinutes`, `songCount` (`lib/setlist.ts`, Wave 0). No React, no `server-only`, so both the server page and the client picker can import it, and `node --test` can load it.
- Produces (exact):
  - `type RoomId = "slow-rnb" | "curated" | "global" | "forecast" | "yours"`; `ROOMS: readonly { id: RoomId; name: string; blurb: string; href: string }[]` in that order; `playTarget(id: RoomId): string` (`/room/slow-rnb`, `/curated`, `/global`, `/forecast`, `/playlists`)
  - `type PreviewSong = { id: string; title: string; artist: string; start?: number; end?: number; tag?: string }`
  - `type ListRoomData = { count: number; covers: string[]; first: { title: string; songs: PreviewSong[] } | null }`; `summarizeLists(lists: { title: string; tracks: StoredTrack[] }[]): ListRoomData` (accepts `Playlist[]` from `lib/store.ts` and the JSON of `GET /api/playlists/[code]`)
  - `type YoursStatus = "empty" | "loading" | "ready" | "failed"`; `type Facts = { curated: ListRoomData | null; global: ListRoomData | null; yours: { count: number; status: YoursStatus; data: ListRoomData | null }; hydrated: boolean }`
  - `type CoverSpec = { kind: "thumb"; id: string } | { kind: "swatch"; scenery: string }`; `type RoomView = { id: RoomId; name: string; line: string; covers: CoverSpec[] }`; `roomViews(f: Facts): RoomView[]`
  - `type Preview = { id; name; description; seed; wash: string | null; songs: PreviewSong[]; loading: boolean }`; `previewFor(id: RoomId, f: Facts): Preview`
  - `pasteTarget(text: string): { href: string } | { error: string }` (`/playlists?link=<encoded>` for a YouTube video or playlist or a Spotify song; "That is not a YouTube or Spotify song link." otherwise)

- [ ] **Step 1: Write the failing test**

```ts
// node --test
import test from "node:test";
import assert from "node:assert/strict";
import { QUEUE } from "./queue.ts";
import { FORECAST } from "./forecast.ts";
import { ROOMS, pasteTarget, playTarget, previewFor, roomViews, summarizeLists } from "./rooms.ts";
import type { Facts, ListRoomData } from "./rooms.ts";

const stored = (v: string, extra: { s?: number; e?: number } = {}) => ({ v, t: `Song ${v}`, a: `Artist ${v}`, ...extra });
const LISTS = [
  { title: "Sunday Slow", tracks: [stored("aaaaaaaaaaa", { s: 40, e: 90 }), stored("bbbbbbbbbbb"), stored("ccccccccccc"), stored("ddddddddddd")] },
  { title: "Rainy", tracks: [stored("eeeeeeeeeee")] },
  { title: "Empty one", tracks: [] },
  { title: "Fourth", tracks: [stored("fffffffffff")] },
];

const NONE: Facts = { curated: null, global: null, yours: { count: 0, status: "empty", data: null }, hydrated: true };
const withFacts = (patch: Partial<Facts>): Facts => ({ ...NONE, ...patch });

// ── the table ──────────────────────────────────────────────────────────────

test("the rooms, in order, and where Play goes for each", () => {
  assert.deepEqual(ROOMS.map((r) => r.id), ["slow-rnb", "curated", "global", "forecast", "yours"]);
  assert.equal(ROOMS[0].name, "Slow R&B");
  assert.deepEqual(ROOMS.map((r) => playTarget(r.id)), ["/room/slow-rnb", "/curated", "/global", "/forecast", "/playlists"]);
});

// ── summarizeLists ─────────────────────────────────────────────────────────

test("summarizeLists: the count, the first track of the first three lists, the first list's first three songs", () => {
  const d = summarizeLists(LISTS);
  assert.equal(d.count, 4);
  assert.deepEqual(d.covers, ["aaaaaaaaaaa", "eeeeeeeeeee", "fffffffffff"], "an empty list has no cover and takes no slot");
  assert.equal(d.first?.title, "Sunday Slow");
  assert.deepEqual(d.first?.songs, [
    { id: "aaaaaaaaaaa", title: "Song aaaaaaaaaaa", artist: "Artist aaaaaaaaaaa", start: 40, end: 90 },
    { id: "bbbbbbbbbbb", title: "Song bbbbbbbbbbb", artist: "Artist bbbbbbbbbbb" },
    { id: "ccccccccccc", title: "Song ccccccccccc", artist: "Artist ccccccccccc" },
  ]);
});

test("summarizeLists: no lists is a zero, not a crash", () => {
  assert.deepEqual(summarizeLists([]), { count: 0, covers: [], first: null });
});

// ── the card lines ─────────────────────────────────────────────────────────

test("room lines: counts when known, a plain description when not", () => {
  const lines = (f: Facts) => Object.fromEntries(roomViews(f).map((r) => [r.id, r.line]));
  assert.deepEqual(lines(NONE), {
    "slow-rnb": "32 songs ready",
    curated: "Lists we made by hand",
    global: "Playlists people shared",
    forecast: "4 rooms that follow the weather",
    yours: "Nothing saved yet",
  });
  const six: ListRoomData = { count: 6, covers: [], first: null };
  const one: ListRoomData = { count: 1, covers: [], first: null };
  const zero: ListRoomData = { count: 0, covers: [], first: null };
  assert.equal(lines(withFacts({ curated: six })).curated, "6 lists");
  assert.equal(lines(withFacts({ curated: one })).curated, "1 list");
  assert.equal(lines(withFacts({ curated: zero })).curated, "No lists yet");
  assert.equal(lines(withFacts({ global: six })).global, "6 public playlists");
  assert.equal(lines(withFacts({ global: one })).global, "1 public playlist");
  assert.equal(lines(withFacts({ global: zero })).global, "None listed yet");
  assert.equal(lines(withFacts({ yours: { count: 2, status: "ready", data: null } })).yours, "2 saved playlists");
  assert.equal(lines(withFacts({ yours: { count: 1, status: "loading", data: null } })).yours, "1 saved playlist");
});

test("Yours says its description until the page has hydrated: no flash of 'Nothing saved yet'", () => {
  const f = withFacts({ hydrated: false });
  assert.equal(roomViews(f).find((r) => r.id === "yours")?.line, "Playlists you made or saved");
});

test("room covers: thumbnails from the first songs, scenery swatches for Forecast", () => {
  const rooms = roomViews(NONE);
  const by = (id: string) => rooms.find((r) => r.id === id)!;
  assert.deepEqual(by("slow-rnb").covers, QUEUE.slice(0, 3).map((t) => ({ kind: "thumb", id: t.yt })));
  assert.deepEqual(by("forecast").covers, FORECAST.slice(0, 3).map((r) => ({ kind: "swatch", scenery: r.id })));
  assert.deepEqual(by("curated").covers, [], "no database: no covers, the card still shows");
  const d = summarizeLists(LISTS);
  assert.deepEqual(roomViews(withFacts({ global: d })).find((r) => r.id === "global")?.covers, d.covers.map((id) => ({ kind: "thumb", id })));
  assert.deepEqual(roomViews(withFacts({ yours: { count: 4, status: "ready", data: d } })).find((r) => r.id === "yours")?.covers.length, 3);
});

// ── the preview ────────────────────────────────────────────────────────────

test("preview, Slow R&B: real data from the built-in queue, no minutes figure because no song has a hook", () => {
  const p = previewFor("slow-rnb", NONE);
  assert.equal(p.name, "Slow R&B");
  assert.equal(p.description, "Sessions, sets and slow ones · 32 songs");
  assert.equal(p.songs.length, 3);
  assert.equal(p.songs[0].id, QUEUE[0].yt);
  assert.equal(p.loading, false);
});

test("preview, a list room: the first list's first songs, or just its name and count with no database", () => {
  const d = summarizeLists(LISTS);
  const p = previewFor("curated", withFacts({ curated: d }));
  assert.equal(p.description, "4 lists · Starts with Sunday Slow");
  assert.equal(p.songs.length, 3);
  assert.equal(p.wash, "aaaaaaaaaaa");

  const none = previewFor("curated", NONE);
  assert.equal(none.description, "Lists we made by hand");
  assert.deepEqual(none.songs, []);
  assert.equal(none.loading, false);
});

test("preview, Forecast: the weather rooms with their taglines", () => {
  const p = previewFor("forecast", NONE);
  assert.equal(p.songs.length, FORECAST.length);
  assert.equal(p.songs[0].title, "Downpour");
  assert.equal(p.songs[0].tag, "");
  assert.match(p.description, /4 rooms/);
});

test("preview, Yours: loading while the first songs are fetched, then content, then name and count only on failure", () => {
  const d = summarizeLists(LISTS);
  assert.equal(previewFor("yours", withFacts({ yours: { count: 4, status: "loading", data: null } })).loading, true);
  const ready = previewFor("yours", withFacts({ yours: { count: 4, status: "ready", data: d } }));
  assert.equal(ready.loading, false);
  assert.equal(ready.songs.length, 3);
  const failed = previewFor("yours", withFacts({ yours: { count: 4, status: "failed", data: null } }));
  assert.equal(failed.loading, false);
  assert.deepEqual(failed.songs, []);
  assert.equal(previewFor("yours", NONE).description, "Playlists you make or import show up here.");
});

// ── paste a link ───────────────────────────────────────────────────────────

test("pasteTarget: a YouTube video, a YouTube playlist and a Spotify song go to the create flow; anything else says why", () => {
  const video = "https://youtu.be/dHU8B76kR_s";
  assert.deepEqual(pasteTarget(`  ${video} `), { href: `/playlists?link=${encodeURIComponent(video)}` });
  const list = "https://www.youtube.com/playlist?list=PLabcdefghijklmnopqrstuv";
  assert.deepEqual(pasteTarget(list), { href: `/playlists?link=${encodeURIComponent(list)}` });
  const spotify = "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC";
  assert.deepEqual(pasteTarget(spotify), { href: `/playlists?link=${encodeURIComponent(spotify)}` });
  for (const bad of ["", "hello", "https://example.com/x", "https://open.spotify.com/playlist/37i9dQZF1DX2UgsUIg75Vg"]) {
    assert.deepEqual(pasteTarget(bad), { error: "That is not a YouTube or Spotify song link." }, bad);
  }
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test lib/rooms.test.ts 2>&1 | grep -E "ERR_MODULE_NOT_FOUND|^# (tests|fail)"`
Expected: an `ERR_MODULE_NOT_FOUND` line naming `lib/rooms.ts`.

- [ ] **Step 3: Write the implementation**

```ts
// No React, no window, no server-only imports: `node --test` loads this file as
// it is, and lib/rooms.test.ts drives every function here. The picker (client)
// and app/page.tsx (server) both use it.
import { QUEUE, SLOW_RNB } from "./queue.ts";
import { FORECAST } from "./forecast.ts";
import { classifyLink } from "./playlists.ts";
import type { StoredTrack } from "./playlists.ts";
import { displayArtist, displayTitle } from "./player.ts";
import { hookMinutes, songCount } from "./setlist.ts";

/** The rooms on the picker, in order. "Paste a link" is not one: it is an
 *  action, not a place, and has its own card. */
export type RoomId = "slow-rnb" | "curated" | "global" | "forecast" | "yours";

export const ROOMS: readonly { id: RoomId; name: string; blurb: string; href: string }[] = [
  { id: "slow-rnb", name: SLOW_RNB.name, blurb: "Sessions, sets and slow ones", href: `/room/${SLOW_RNB.id}` },
  { id: "curated", name: "Curated lists", blurb: "Lists we made by hand", href: "/curated" },
  { id: "global", name: "Global", blurb: "Playlists people shared", href: "/global" },
  { id: "forecast", name: "Forecast rooms", blurb: "Pick the weather, we score it in lofi", href: "/forecast" },
  { id: "yours", name: "Yours", blurb: "Playlists you made or saved", href: "/playlists" },
];

/** Where Play goes. Slow R&B starts the set; the others open their own page. */
export function playTarget(id: RoomId): string {
  return ROOMS.find((r) => r.id === id)!.href;
}

// ── list rooms (Curated, Global, Yours) ─────────────────────────────────────

/** One song of a preview. `tag` overrides the "IN 1:12" / "FULL" tag. */
export type PreviewSong = { id: string; title: string; artist: string; start?: number; end?: number; tag?: string };

/** What the picker needs to know about a room made of lists, small enough to
 *  hand from the server page to the client. */
export type ListRoomData = {
  count: number;
  /** Video ids: the first song of each of the first three lists. */
  covers: string[];
  /** The first list, and its first three songs. */
  first: { title: string; songs: PreviewSong[] } | null;
};

/** `Playlist` (lib/store.ts) and the JSON of GET /api/playlists/[code] both fit. */
type ListLike = { title: string; tracks: StoredTrack[] };

export function summarizeLists(lists: ListLike[]): ListRoomData {
  const first = lists[0];
  return {
    count: lists.length,
    covers: lists.flatMap((l) => (l.tracks[0] ? [l.tracks[0].v] : [])).slice(0, 3),
    first: first
      ? {
          title: first.title,
          songs: first.tracks.slice(0, 3).map((t) => ({
            id: t.v,
            title: t.t,
            artist: t.a,
            ...(t.s !== undefined && { start: t.s }),
            ...(t.e !== undefined && { end: t.e }),
          })),
        }
      : null,
  };
}

// ── the cards and the preview ───────────────────────────────────────────────

export type YoursStatus = "empty" | "loading" | "ready" | "failed";

/** Everything the picker knows. `curated` and `global` are null when the server
 *  could not say (no database, or it failed): the cards then show a plain
 *  description instead of a count. `yours` comes from localStorage (the count)
 *  and a few lazy fetches (the songs). */
export type Facts = {
  curated: ListRoomData | null;
  global: ListRoomData | null;
  yours: { count: number; status: YoursStatus; data: ListRoomData | null };
  /** False on the server and the first client render. */
  hydrated: boolean;
};

export type CoverSpec = { kind: "thumb"; id: string } | { kind: "swatch"; scenery: string };
export type RoomView = { id: RoomId; name: string; line: string; covers: CoverSpec[] };

const thumbs = (ids: string[]): CoverSpec[] => ids.map((id) => ({ kind: "thumb", id }));
const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

function line(id: RoomId, f: Facts): string {
  const blurb = ROOMS.find((r) => r.id === id)!.blurb;
  switch (id) {
    case "slow-rnb":
      return `${QUEUE.length} songs ready`;
    case "curated":
      return !f.curated ? blurb : f.curated.count === 0 ? "No lists yet" : plural(f.curated.count, "list", "lists");
    case "global":
      return !f.global
        ? blurb
        : f.global.count === 0
          ? "None listed yet"
          : plural(f.global.count, "public playlist", "public playlists");
    case "forecast":
      return `${FORECAST.length} rooms that follow the weather`;
    case "yours":
      return !f.hydrated ? blurb : f.yours.count === 0 ? "Nothing saved yet" : plural(f.yours.count, "saved playlist", "saved playlists");
  }
}

function covers(id: RoomId, f: Facts): CoverSpec[] {
  switch (id) {
    case "slow-rnb":
      return thumbs(QUEUE.slice(0, 3).map((t) => t.yt));
    case "curated":
      return thumbs(f.curated?.covers ?? []);
    case "global":
      return thumbs(f.global?.covers ?? []);
    case "forecast":
      return FORECAST.slice(0, 3).map((r) => ({ kind: "swatch", scenery: r.id }));
    case "yours":
      return thumbs(f.yours.data?.covers ?? []);
  }
}

/** The five cards. */
export function roomViews(f: Facts): RoomView[] {
  return ROOMS.map((r) => ({ id: r.id, name: r.name, line: line(r.id, f), covers: covers(r.id, f) }));
}

export type Preview = {
  id: RoomId;
  name: string;
  /** One line: what it is, how many, how long with hooks when that is known. */
  description: string;
  /** Seeds the decorative bars. */
  seed: string;
  /** A video id whose thumbnail washes the panel, or null. */
  wash: string | null;
  /** At most three songs; Forecast lists its weather rooms instead. */
  songs: PreviewSong[];
  /** The songs are on their way (Yours, while its fetches run). */
  loading: boolean;
};

const fromTracks = (tracks: typeof QUEUE): PreviewSong[] =>
  tracks.slice(0, 3).map((t) => ({
    id: t.yt,
    title: displayTitle(t),
    artist: displayArtist(t),
    ...(t.start !== undefined && { start: t.start }),
    ...(t.end !== undefined && { end: t.end }),
  }));

function listPreview(
  id: "curated" | "global" | "yours",
  data: ListRoomData | null,
  f: Facts,
): Pick<Preview, "description" | "songs" | "wash" | "seed"> {
  const first = data?.first ?? null;
  const l = line(id, f);
  // Yours always knows its count (localStorage); the others only know theirs
  // when the server could say.
  const known = id === "yours" ? f.yours.count > 0 : data !== null;
  const description = !known
    ? id === "yours"
      ? "Playlists you make or import show up here."
      : ROOMS.find((r) => r.id === id)!.blurb
    : first
      ? `${l} · Starts with ${first.title}`
      : l;
  return { description, songs: first?.songs ?? [], wash: data?.covers[0] ?? null, seed: data?.covers[0] ?? id };
}

/** What the preview panel shows for the highlighted room. Slow R&B is real
 *  (the built-in queue). Curated and Global come from the server page. Yours is
 *  fetched lazily: `loading` until it lands, and only its name and count if the
 *  fetches fail. Forecast lists its weather rooms. */
export function previewFor(id: RoomId, f: Facts): Preview {
  const room = ROOMS.find((r) => r.id === id)!;
  const base = { id, name: room.name, loading: false };
  switch (id) {
    case "slow-rnb": {
      const minutes = hookMinutes(QUEUE);
      return {
        ...base,
        description: `${room.blurb} · ${songCount(QUEUE.length)}${minutes === null ? "" : ` · ${minutes} min with hooks`}`,
        seed: QUEUE[0].yt,
        wash: QUEUE[0].yt,
        songs: fromTracks(QUEUE),
      };
    }
    case "forecast":
      return {
        ...base,
        description: `Pick the weather, we score it in lofi · ${FORECAST.length} rooms`,
        seed: "forecast",
        wash: null,
        songs: FORECAST.map((r) => ({ id: r.tracks[0].yt, title: r.name, artist: r.tagline, tag: "" })),
      };
    case "curated":
      return { ...base, ...listPreview("curated", f.curated, f) };
    case "global":
      return { ...base, ...listPreview("global", f.global, f) };
    case "yours":
      return { ...base, ...listPreview("yours", f.yours.data, f), loading: f.yours.status === "loading" };
  }
}

// ── paste a link ────────────────────────────────────────────────────────────

/** Where a pasted link goes: the create flow on /playlists, which reads `?link=`
 *  and adds it. Anything that is not a YouTube video or playlist or a Spotify
 *  song says so in a sentence. */
export function pasteTarget(text: string): { href: string } | { error: string } {
  if (!classifyLink(text)) return { error: "That is not a YouTube or Spotify song link." };
  return { href: `/playlists?link=${encodeURIComponent(text.trim())}` };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test lib/rooms.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: `# tests 11`, `# pass 11`, `# fail 0`.

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, then `# tests 185`, `# pass 185`, `# fail 0` (the 174 left by Wave 0 plus 11).

- [ ] **Step 5: Commit**

```bash
git add lib/rooms.ts lib/rooms.test.ts
git commit -m "feat(picker): rooms, previews and the paste hand-off as pure functions"
```

### Task 3.2: `useYours`, `RoomCard`, `PreviewPanel`

**Files:**
- Create: `lib/useYours.ts`, `components/RoomCard.tsx`, `components/PreviewPanel.tsx`
- Modify: `app/globals.css` (between the `STREAM3` markers only)

**Interfaces:**
- Consumes: `summarizeLists`, `ListRoomData`, `YoursStatus`, `RoomView`, `CoverSpec`, `Preview` (Task 3.1), `Saved` (`lib/savedPlaylists.ts`), `barStates`, `seededBars` (Wave 0), `inTag` (Wave 0), `Thumb` (Foundation), the existing Forecast scenery CSS (`[data-bg="..."] .bg-base`), `GET /api/playlists/[code]`.
- Produces (exact): `useYours(saved: Saved[]): { status: YoursStatus; data: ListRoomData | null }` (fetches only the first three saved lists, only when something is saved, never throws: all fetches failing is `status: "failed"`); `RoomCard({ room: RoomView, selected: boolean, onSelect: () => void })` (a `label.card` around a native radio, so arrow keys and Space work; `data-selected` when selected; covers are `Thumb`s or scenery swatches); `PreviewPanel({ preview: Preview, className?: string })` (a `rounded-lg` panel: faded cover, name, one line, 56 decorative bars `aria-hidden`, then skeleton rows while `preview.loading`, else the songs with their tag, else nothing).

- [ ] **Step 1: Create `lib/useYours.ts`**

```ts
"use client";

import { useEffect, useState } from "react";
import type { StoredTrack } from "./playlists";
import type { Saved } from "./savedPlaylists";
import { summarizeLists } from "./rooms";
import type { ListRoomData, YoursStatus } from "./rooms";

type Fetched = { key: string; data: ListRoomData | null };

/** The covers and first songs of the picker's "Yours" room: one lazy fetch per
 *  saved playlist, for the first three only (GET /api/playlists/[code], the
 *  route that already exists). Nothing is fetched until there is something
 *  saved, and the picker never shows an error: if every fetch fails (no
 *  database, offline, a code that is gone) the room keeps its name and count.
 *
 *  `count` is how many are saved (localStorage), whatever the fetches do. */
export function useYours(saved: Saved[]): { status: YoursStatus; data: ListRoomData | null } {
  const codes = saved.slice(0, 3).map((p) => p.code).join(",");
  const [done, setDone] = useState<Fetched | null>(null);

  useEffect(() => {
    if (!codes) return;
    let alive = true;
    Promise.all(
      codes.split(",").map((code) =>
        fetch(`/api/playlists/${code}`)
          .then((res) => (res.ok ? (res.json() as Promise<{ title: string; tracks: StoredTrack[] }>) : null))
          .catch(() => null),
      ),
    ).then((lists) => {
      if (!alive) return;
      const got = lists.filter((l): l is NonNullable<typeof l> => l !== null && Array.isArray(l.tracks));
      setDone({ key: codes, data: got.length > 0 ? { ...summarizeLists(got), count: saved.length } : null });
    });
    return () => {
      alive = false;
    };
    // `saved.length` only feeds the count of an answer that is already in flight.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codes]);

  if (!codes) return { status: "empty", data: null };
  if (done?.key !== codes) return { status: "loading", data: null };
  return done.data ? { status: "ready", data: done.data } : { status: "failed", data: null };
}
```

- [ ] **Step 2: Create `components/RoomCard.tsx`**

```tsx
"use client";

import { ArrowRight, Check } from "lucide-react";
import type { CoverSpec, RoomView } from "@/lib/rooms";
import { Thumb } from "./Thumb";

/** The overlapped covers at the left of a card: song thumbnails, or (Forecast)
 *  swatches painted by the scenery CSS, so no colour lives in this file. With
 *  none yet (Yours before its fetches land) a single quiet square keeps the
 *  card's shape. Decorative: the name and count are right beside them. */
function Covers({ covers }: { covers: CoverSpec[] }) {
  const edge = "-ml-[11px] size-10 rounded-sm border-2 border-card first:ml-0";
  if (covers.length === 0) return <i aria-hidden="true" className="block size-10 shrink-0 rounded-sm bg-line-soft" />;
  return (
    <span aria-hidden="true" className="flex shrink-0">
      {covers.map((c) =>
        c.kind === "thumb" ? (
          <Thumb key={c.id} id={c.id} className={edge} />
        ) : (
          <i key={c.scenery} data-bg={c.scenery} className={`relative block shrink-0 overflow-hidden ${edge}`}>
            <i className="bg-base" />
          </i>
        ),
      )}
    </span>
  );
}

/** One room: covers, name in Anton, a quiet line of count or description, and a
 *  check when it is the selected one. A native radio inside a label, so the
 *  arrow keys move between rooms and Space selects, with nothing to wire. */
export function RoomCard({ room, selected, onSelect }: { room: RoomView; selected: boolean; onSelect: () => void }) {
  return (
    <label
      data-selected={selected ? "true" : undefined}
      className="card flex min-h-[62px] cursor-pointer items-center gap-3.5 py-2 pl-2.5 pr-3.5"
    >
      <input type="radio" name="room" value={room.id} checked={selected} onChange={onSelect} className="sr-only" />
      <Covers covers={room.covers} />
      <span className="min-w-0 flex-1">
        <span className="display block text-card-name">{room.name}</span>
        <span className="mt-1 block text-xs text-fg-3">{room.line}</span>
      </span>
      {selected ? (
        <Check size={22} strokeWidth={2.5} aria-hidden="true" className="shrink-0 text-accent" />
      ) : (
        <ArrowRight size={20} strokeWidth={2} aria-hidden="true" className="shrink-0 text-fg-3" />
      )}
    </label>
  );
}
```

- [ ] **Step 3: Create `components/PreviewPanel.tsx`**

```tsx
"use client";

import { useMemo } from "react";
import { barStates, seededBars } from "@/lib/heat";
import type { Preview } from "@/lib/rooms";
import { inTag } from "@/lib/setlist";

const BARS = 56;
/** The decorative strip's lit stretch, as fractions of its length (a stand-in for a hook window). */
const WINDOW = { start: 31.6, end: 49.1 };
const TONE = { off: "bg-bar-off", on: "bg-bar-on", played: "bg-accent" } as const;

/** How the highlighted room will look and play: a faded cover, its name, one
 *  line about it, a short bar strip, and its first songs with where each comes in.
 *
 *  The bars are DECORATIVE (a seeded pattern from `preview.seed`, aria-hidden):
 *  there is no song to read replay data from yet. Everything else is real.
 *  Rows are plain text; while Yours is still fetching they are skeletons, and
 *  if there is nothing to show the panel is just its name and line. */
export function PreviewPanel({ preview, className = "" }: { preview: Preview; className?: string }) {
  const bars = useMemo(() => {
    const heights = seededBars(preview.seed, BARS);
    const states = barStates(BARS, WINDOW, 0, 100);
    return heights.map((h, i) => ({ h, state: states[i] }));
  }, [preview.seed]);

  return (
    <section
      aria-label={`Preview of ${preview.name}`}
      className={`relative overflow-hidden rounded-lg border-2 border-line bg-card ${className}`}
    >
      {preview.wash && (
        <div aria-hidden="true" className="preview-wash pointer-events-none absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={preview.wash}
            src={`https://i.ytimg.com/vi/${preview.wash}/mqdefault.jpg`}
            alt=""
            decoding="async"
            draggable={false}
            className="size-full scale-110 object-cover opacity-25 blur-xl"
          />
        </div>
      )}
      <div className="relative p-4">
        <p className="cap">Preview</p>
        <h2 className="display mt-2 text-[1.75rem] leading-none">{preview.name}</h2>
        <p className="mt-1.5 text-xs text-fg-2">{preview.description}</p>

        <div aria-hidden="true" className="mb-1 mt-4 flex h-[38px] items-center gap-[2px]">
          {bars.map((b, i) => (
            <i key={i} className={`block flex-1 rounded-full ${TONE[b.state]}`} style={{ height: `${Math.round(b.h * 100)}%` }} />
          ))}
        </div>

        {preview.loading ? (
          <div aria-hidden="true" className="grid gap-1.5 pt-1">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-sm bg-line-soft" />
            ))}
          </div>
        ) : (
          preview.songs.length > 0 && (
            <ol>
              {preview.songs.map((s, i) => (
                <li
                  key={`${s.id}-${i}`}
                  className={`flex items-center gap-2.5 border-t-2 border-line-soft py-1.5 text-xs ${i === 0 ? "text-accent" : "text-fg"}`}
                >
                  <span className={`display w-[18px] shrink-0 text-sm ${i === 0 ? "text-accent" : "text-fg-3"}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {s.title}
                    <em className="ml-2 not-italic text-fg-3">{s.artist}</em>
                  </span>
                  <span className="display shrink-0 text-sm text-fg-3">{s.tag ?? inTag(s, true)}</span>
                </li>
              ))}
            </ol>
          )
        )}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Add the picker CSS**

In `app/globals.css`, replace the two marker lines `/* STREAM3:START */` and `/* STREAM3:END */` with:

```css
/* STREAM3:START */
/* The faded cover at the top of the preview panel, fading out downwards. */
.preview-wash {
  -webkit-mask-image: linear-gradient(to bottom, black 0%, transparent 78%);
  mask-image: linear-gradient(to bottom, black 0%, transparent 78%);
}
/* A room card with a radio inside shows the focus ring on the card. */
.card:has(input:focus-visible) {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}
/* STREAM3:END */
```

- [ ] **Step 5: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && python3 scripts/check-contrast.py | tail -1`
Expected: no tsc or eslint output, `OK: all token checks pass`. (The Forecast swatches use the scenery CSS through `data-bg`, so no colour literal enters a component.)

- [ ] **Step 6: Commit**

```bash
git add lib/useYours.ts components/RoomCard.tsx components/PreviewPanel.tsx app/globals.css
git commit -m "feat(picker): room cards, the preview panel and the lazy Yours fetch"
```

### Task 3.3: `PasteCard`, `RoomList`, `PickScreen`, the home page, and the browser checks

**Files:**
- Create: `components/PasteCard.tsx`, `components/RoomList.tsx`, `components/PickScreen.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: Task 3.1 and 3.2, `useSavedPlaylists` (`lib/savedPlaylists.ts`), `TopBar`, `HookSwitch`, `Pill`, `PillLink` (Foundation), `listCurated`, `listGlobal` (`lib/store.ts`, server only), `dbConfigured` (`lib/db.ts`).
- Produces: `PasteCard()` (a dashed card; open it, paste, Add; a bad link says why; a good one goes to `pasteTarget(...).href`); `RoomList({ rooms: RoomView[], selected: RoomId, onSelect: (id: RoomId) => void, preview: ReactNode })` (the radio group of room cards, the phone copy of the preview under the selected card, then `PasteCard`); `PickScreen({ curated: ListRoomData | null, global: ListRoomData | null })`; `app/page.tsx`, an hourly-revalidated server page that hands the two summaries to `PickScreen` (null when there is no database or the query fails: the home page is never taken down by a missing database).

- [ ] **Step 1: Create `components/PasteCard.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { pasteTarget } from "@/lib/rooms";
import { Pill } from "./Pill";

/** "Paste a link": the dashed card. Closed it is one button; open it is a field
 *  and Add. A good link goes to the create flow on /playlists (`?link=`), which
 *  adds it; anything else gets a sentence here and stays put. */
export function PasteCard() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-dashed="true"
        className="card flex min-h-[62px] w-full cursor-pointer items-center gap-3.5 py-2 pl-2.5 pr-3.5 text-left"
      >
        <i aria-hidden="true" className="block size-10 shrink-0 rounded-sm bg-line-soft" />
        <span className="min-w-0 flex-1">
          <span className="display block text-card-name">Paste a link</span>
          <span className="mt-1 block text-xs text-fg-3">YouTube or Spotify</span>
        </span>
        <Plus size={22} strokeWidth={2.5} aria-hidden="true" className="shrink-0 text-fg-3" />
      </button>
    );
  }

  return (
    <form
      data-dashed="true"
      className="card p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        const target = pasteTarget(text);
        if ("error" in target) setError(target.error);
        else router.push(target.href);
      }}
    >
      <label htmlFor="paste-room-link" className="cap">
        Paste a link
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="paste-room-link"
          className="input"
          autoFocus
          autoComplete="off"
          inputMode="url"
          placeholder="A YouTube or Spotify link"
          value={text}
          aria-invalid={error !== null}
          aria-describedby="paste-room-error"
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
        />
        <Pill type="submit" variant="solid" disabled={text.trim() === ""} className="shrink-0">
          Add
        </Pill>
      </div>
      <p id="paste-room-error" role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-fg">
        {error}
      </p>
    </form>
  );
}
```

- [ ] **Step 2: Create `components/RoomList.tsx`**

```tsx
"use client";

import type { ReactNode } from "react";
import type { RoomId, RoomView } from "@/lib/rooms";
import { PasteCard } from "./PasteCard";
import { RoomCard } from "./RoomCard";

/** The rooms as a radio group (single select), then the dashed "Paste a link"
 *  card, which is an action and not a room.
 *
 *  `preview` is the preview panel. Under 1024px it opens right under the
 *  selected card (this component renders it there, hidden from 1024px up);
 *  from 1024px the screen shows its own copy in the right column. Every grid
 *  track is `minmax(0, 1fr)`: a row of truncated text has a huge min-content
 *  width, and without that the column would grow past the screen. */
export function RoomList({
  rooms,
  selected,
  onSelect,
  preview,
}: {
  rooms: RoomView[];
  selected: RoomId;
  onSelect: (id: RoomId) => void;
  preview: ReactNode;
}) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2">
      <div role="radiogroup" aria-label="Rooms" className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {rooms.map((room) => (
          <div key={room.id} className="grid grid-cols-[minmax(0,1fr)] gap-2">
            <RoomCard room={room} selected={room.id === selected} onSelect={() => onSelect(room.id)} />
            {room.id === selected && <div className="min-w-0 lg:hidden">{preview}</div>}
          </div>
        ))}
      </div>
      <PasteCard />
    </div>
  );
}
```

- [ ] **Step 3: Create `components/PickScreen.tsx`**

```tsx
"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import { useSavedPlaylists } from "@/lib/savedPlaylists";
import { useYours } from "@/lib/useYours";
import { playTarget, previewFor, roomViews } from "@/lib/rooms";
import type { Facts, ListRoomData, RoomId } from "@/lib/rooms";
import { HookSwitch } from "./HookSwitch";
import { PillLink } from "./Pill";
import { PreviewPanel } from "./PreviewPanel";
import { RoomList } from "./RoomList";
import { TopBar } from "./TopBar";

const noop = () => () => {};

/** Screen one: "What are we playing?". Rooms on the left, how the highlighted
 *  one will look and play on the right (from 1024px; below that the preview
 *  opens under the selected card instead), and a footer with the Hooks switch
 *  and Play, which goes to the room's own page.
 *
 *  Slow R&B is selected on load. `curated` and `global` come from the server
 *  page (null when it could not say); Yours is read from localStorage and its
 *  covers fetched lazily. No error text anywhere: a room that cannot say more
 *  shows its name and a plain line. The list itself is `RoomList`. */
export function PickScreen({ curated, global }: { curated: ListRoomData | null; global: ListRoomData | null }) {
  const saved = useSavedPlaylists();
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const yours = useYours(saved);
  const [selected, setSelected] = useState<RoomId>("slow-rnb");

  const facts: Facts = { curated, global, yours: { count: saved.length, ...yours }, hydrated };
  const rooms = roomViews(facts);
  const preview = previewFor(selected, facts);

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar step="1 / 2">
        <HookSwitch />
      </TopBar>

      <main id="main" className="frame flex-1 pb-8 pt-4">
        <h1 className="display text-balance text-page">What are we playing?</h1>
        <p className="mt-2 text-fg-2">Pick a room.</p>

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_41%]">
          <RoomList
            rooms={rooms}
            selected={selected}
            onSelect={setSelected}
            preview={<PreviewPanel preview={preview} />}
          />

          <aside className="hidden min-w-0 lg:block">
            <PreviewPanel preview={preview} className="mt-2" />
          </aside>
        </div>
      </main>

      <div className="sticky bottom-0 z-20 border-t-2 border-line-soft bg-ink/95 backdrop-blur">
        <div className="frame flex items-center justify-between gap-4 py-3">
          <HookSwitch variant="toggle" />
          <PillLink href={playTarget(selected)} variant="solid" className="shrink-0">
            Play
            <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
          </PillLink>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Replace `app/page.tsx`**

```tsx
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
```

- [ ] **Step 5: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && python3 scripts/check-contrast.py | tail -1 && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, `OK: all token checks pass`, `# tests 185`, `# pass 185`, `# fail 0`.

Run: `./node_modules/.bin/next build 2>&1 | grep -E "rror|Compiled|○ /  "`
Expected: `✓ Compiled successfully` and the route table line `┌ ○ /                              1h      1y` (the home page is now incremental-static with an hour). No `rror` lines.

- [ ] **Step 6: Check it in a real browser**

Write `pick-check.mjs` (Appendix B) to `/Users/apple/Corsw/inbox/lokey-checks/`, then:

```bash
mkdir -p /Users/apple/Corsw/inbox/lokey-checks/shots-picker
./node_modules/.bin/next build > /dev/null 2>&1 && (./node_modules/.bin/next start -p 3330 > /tmp/lokey-3330.log 2>&1 & echo $! > /tmp/lokey-3330.pid)
sleep 3
node /Users/apple/Corsw/inbox/lokey-checks/pick-check.mjs http://localhost:3330 /Users/apple/Corsw/inbox/lokey-checks/shots-picker
kill "$(cat /tmp/lokey-3330.pid)"
```

Expected: every line `PASS`, last line `ALL PASSED`. For each of `pick@1440`, `pick@2383` and `pick@390`: Slow R&B is selected on load; Play goes to `/room/slow-rnb`; exactly one preview is visible; selecting Forecast rooms, Curated lists, Global, Yours and Slow R&B changes Play to `/forecast`, `/curated`, `/global`, `/playlists`, `/room/slow-rnb`; ArrowDown moves the selection; the footer switch and the header pill agree in both directions; a bad pasted link says "not a YouTube or Spotify"; a good one goes to `/playlists?link=<encoded>`; no horizontal scroll and nothing past the right edge. Open `shots-picker/pick-1440.png` and `pick-390.png` with the Read tool: huge "WHAT ARE WE PLAYING?", six rows (the Slow R&B one outlined in lime with a glow and a check, its covers real thumbnails, the Forecast one three scenery swatches, the Curated, Global and Yours ones a quiet square because there is no database here, and a dashed "Paste a link" row), the preview panel on the right at 1440 (under the selected card at 390) with its decorative bars and three songs tagged FULL, and the sticky footer with the Hooks switch and a lime PLAY pill.

(`/playlists?link=` does not add the link yet: that is stream 4, Task 4.2. The picker only has to navigate there.)

- [ ] **Step 7: Commit**

```bash
git add components/PasteCard.tsx components/RoomList.tsx components/PickScreen.tsx app/page.tsx
git commit -m "feat(picker): the room picker is the home page"
cd /Users/apple/Corsw/.wt/lokey/v2
git merge --no-ff feat/naux-picker -m "merge feat/naux-picker into lokey-v2"
```

Expected: `Merge made by the 'ort' strategy.` (stream 2 may have merged first; the two streams touch different files, and `app/globals.css` only between different markers, so this merge is clean.)


---

# Stream 4: The other pages, and the deletions

Worktree `/Users/apple/Corsw/.wt/lokey/naux-pages`, branch `feat/naux-pages`, created from `feat/lokey-v2` after Wave 0. It has two phases.

- **Phase A (Tasks 4.1 to 4.3)** restyles the pages and components that nothing else touches. It runs in parallel with streams 2 and 3.
- **Phase B (Tasks 4.4 to 4.6)** deletes everything the old design needed. It starts only after streams 2 and 3 are merged into `feat/lokey-v2`, because the old `Stage` and `Room` are imported by `app/page.tsx` and `app/p/[code]/page.tsx` until those streams replace them. It begins with `git merge feat/lokey-v2` inside this worktree.

It may touch only the files listed under "Stream 4" in "File structure"; in `app/globals.css` only between the `STREAM4` markers and in the legacy blocks the css scripts below delete. Every phase A task keeps the build green with the old components still present: the legacy alias block in the CSS keeps them readable.

For the browser checks write `pages-check.mjs` and `shot.mjs` (Appendix C, D) to `/Users/apple/Corsw/inbox/lokey-checks/`.

### Task 4.1: States, song lists, loading, not-found and error

**Files:**
- Create: `components/SongLists.tsx`
- Modify: `components/States.tsx`, `components/PlaylistIndex.tsx`, `app/p/[code]/loading.tsx`, `app/not-found.tsx`, `app/error.tsx`, `app/globals.css` (script below)

**Interfaces:**
- Consumes: `Pill`, `PillLink`, `TopBar` (Foundation), `songCount` (Wave 0), the `card` class, the Tailwind names from the contract.
- Produces (exact):
  - `EmptyState({ children: ReactNode, action?: ReactNode })`: one plain sentence in a `card`, at most one action. `ErrorState({ children: ReactNode })`: `role="alert"`, a plain sentence and a "Try again" pill that calls `router.refresh()`. `plainError(e: unknown, fallback: string): string`: unchanged. `Skeleton({ className?: string })`: a `.skeleton` block, `rounded-md` unless `className` names a radius. `SkeletonCards({ count?: number })`: the two-column card grid as skeletons.
  - `type SongList = { code: string; title: string; count: number }`; `SongLists({ lists: SongList[] })`: two columns (one on a phone) of cards, each a link to `/p/<code>` with the name in Anton and "N songs".
  - `PlaylistIndex` keeps its props (`heading, subtitle, rooms, empty, error?, nav, footer`); `nav` and `footer` now both appear in the top bar.
  - `.skeleton` and `@keyframes breathe` live in the `STREAM4` section of `app/globals.css`.

- [ ] **Step 1: Rewrite `components/States.tsx`**

The `Grooves` drawing is gone from the empty state (a plain sentence in a card replaces it).

```tsx
"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Pill } from "./Pill";

/** Empty: nothing is wrong, nothing is here yet. One plain sentence in a card,
 *  and at most one action. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="card p-5">
      <p className="max-w-[44ch] text-pretty text-fg-2">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Error: something failed, and it says so in a plain sentence. Never HTTP text,
 *  and never dressed up as an empty state. Announced to screen readers. */
export function ErrorState({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <div role="alert" className="card p-5">
      <p className="max-w-[44ch] text-pretty text-fg">{children}</p>
      <div className="mt-4">
        <Pill variant="outline" onClick={() => router.refresh()}>
          Try again
        </Pill>
      </div>
    </div>
  );
}

/** Turns whatever a failed request threw into a sentence a person can use.
 *  Our own errors (a plain `Error` with a message) are tidied into a sentence;
 *  browser and library errors ("Failed to fetch", JSON parse failures) are
 *  never shown. */
export function plainError(e: unknown, fallback: string): string {
  if (e instanceof TypeError) return "Can't reach Lokey. Check your connection and try again.";
  if (e instanceof Error && Object.getPrototypeOf(e) === Error.prototype && e.message.trim()) {
    const m = e.message.trim();
    const sentence = m.charAt(0).toUpperCase() + m.slice(1);
    return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
  }
  return fallback;
}

/** Loading: a block shaped like what it stands in for. `className` sets the
 *  size; it is a card's 16px radius unless `className` names a radius. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${/\brounded/.test(className) ? "" : "rounded-md"} ${className}`} />;
}

/** Loading for a list page: the two-column card grid, as skeleton cards. */
export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-[92px]" />
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Create `components/SongLists.tsx`**

```tsx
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
```

- [ ] **Step 3: Rewrite `components/PlaylistIndex.tsx`**

```tsx
import { ArrowRight } from "lucide-react";
import type { Playlist } from "@/lib/store";
import { EmptyState, ErrorState } from "./States";
import { PillLink } from "./Pill";
import { SongLists } from "./SongLists";
import { TopBar } from "./TopBar";

type Props = {
  heading: string;
  subtitle: string;
  rooms: Playlist[];
  /** What to say when the list is genuinely empty. */
  empty: string;
  /** When set, the list could not be loaded: shown as an error, never as `empty`. */
  error?: string;
  /** The page's two links: shown in the top bar, and the first is also the
   *  action of the empty state. */
  nav: { href: string; label: string };
  footer: { href: string; label: string };
};

/** The list page /curated and /global share: a big heading, one line under it,
 *  then the lists as cards (`SongLists`), or an empty or error card. */
export function PlaylistIndex({ heading, subtitle, rooms, empty, error, nav, footer }: Props) {
  return (
    <div className="min-h-dvh">
      <TopBar links={[nav, footer]} />

      <main id="main" className="frame pb-16 pt-4">
        <h1 className="display text-balance text-page">{heading}</h1>
        <p className="mt-2 max-w-[60ch] text-fg-2">{subtitle}</p>

        <div className="mt-8">
          {error ? (
            <ErrorState>{error}</ErrorState>
          ) : rooms.length === 0 ? (
            <EmptyState
              action={
                <PillLink href={nav.href} variant="outline">
                  {nav.label}
                  <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
                </PillLink>
              }
            >
              {empty}
            </EmptyState>
          ) : (
            <SongLists lists={rooms.map((r) => ({ code: r.code, title: r.title, count: r.tracks.length }))} />
          )}
        </div>
      </main>
    </div>
  );
}
```

`app/curated/page.tsx` and `app/global/page.tsx` do not change: they already pass these props.

- [ ] **Step 4: Rewrite the loading, not-found and error pages**

```tsx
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
```

```tsx
import { EmptyState } from "@/components/States";
import { PillLink } from "@/components/Pill";
import { TopBar } from "@/components/TopBar";

/** Wrong code, dead link: said in plain words, with one way out. */
export default function NotFound() {
  return (
    <div className="min-h-dvh">
      <TopBar links={[{ href: "/playlists", label: "Playlists" }]} />
      <main id="main" className="frame pb-16 pt-4">
        <h1 className="display text-balance text-page">Not here</h1>
        <div className="mt-8">
          <EmptyState
            action={
              <PillLink href="/playlists" variant="outline">
                Back to playlists
              </PillLink>
            }
          >
            That page doesn&apos;t exist, or the playlist was removed. Check the code and try again.
          </EmptyState>
        </div>
      </main>
    </div>
  );
}
```

```tsx
"use client";

import { Pill } from "@/components/Pill";
import { TopBar } from "@/components/TopBar";

/** Something threw while rendering. Plain words, one way to try again, and the
 *  error itself never reaches the screen. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main id="main" className="frame pb-16 pt-4">
        <h1 className="display text-balance text-page">Something went wrong</h1>
        <div role="alert" className="card mt-8 p-5">
          <p className="max-w-[44ch] text-pretty text-fg">Something went wrong loading that. Try again.</p>
          <div className="mt-4">
            <Pill variant="solid" onClick={reset}>
              Try again
            </Pill>
          </div>
        </div>
      </main>
    </div>
  );
}
```

- [ ] **Step 5: Move the skeleton rule**

Save this as `/Users/apple/Corsw/inbox/lokey-checks/css-4.1.py` and run it from the repo root: `python3 /Users/apple/Corsw/inbox/lokey-checks/css-4.1.py`. Expected: `ok: .skeleton now lives in the STREAM4 section`.

```python
# Task 4.1: the skeleton rule moves from the legacy block to the STREAM4 section.
p = "app/globals.css"
s = open(p).read()

marker = "/* STREAM4:START */\n/* STREAM4:END */"
assert marker in s, "the empty STREAM4 section is not there"
s = s.replace(
    marker,
    """/* STREAM4:START */
/* Loading: a block that breathes once per 1.6s. The caller sets the radius. */
.skeleton {
  background: var(--line-soft);
  animation: breathe 1.6s var(--ease-standard) infinite;
}
@keyframes breathe {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}
/* STREAM4:END */""",
)

# The legacy Loading block (the old .skeleton) goes, up to the Motion section.
a = s.index("/* ─── Loading ")
c = s.index("/* ─── Motion ")
s = s[:a] + s[c:]
open(p, "w").write(s)
print("ok: .skeleton now lives in the STREAM4 section")
```

- [ ] **Step 6: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && python3 scripts/check-contrast.py | tail -1 && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, `OK: all token checks pass`, `# tests 174`, `# pass 174`, `# fail 0`.

Run: `./node_modules/.bin/next build 2>&1 | grep -E "rror|Compiled"`
Expected: `✓ Compiled successfully`, no `rror` lines.

- [ ] **Step 7: Check it in a real browser**

```bash
mkdir -p /Users/apple/Corsw/inbox/lokey-checks/shots-pages
./node_modules/.bin/next build > /dev/null 2>&1 && (./node_modules/.bin/next start -p 3340 > /tmp/lokey-3340.log 2>&1 & echo $! > /tmp/lokey-3340.pid)
sleep 3
ONLY=curated,global,not-found node /Users/apple/Corsw/inbox/lokey-checks/pages-check.mjs http://localhost:3340 /Users/apple/Corsw/inbox/lokey-checks/shots-pages --skip-link
kill "$(cat /tmp/lokey-3340.pid)"
```

Expected: every line `PASS` and `ALL PASSED` (each page at 1440, 2383 and 390: an h1, no sideways overflow). Open `shots-pages/curated-1440.png` with the Read tool: huge "CURATED" heading, a card holding the plain sentence "Curated rooms can't load right now. Try again in a minute." and an outlined TRY AGAIN pill (there is no database here, so the page shows its error card, never HTTP text); `not-found-390.png` shows "NOT HERE" and one outlined pill.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat(pages): song-list cards, plain empty and error states, new loading, not-found and error pages"
```

### Task 4.2: The Playlists page, `IconButton`, `Switch`

**Files:**
- Create: `components/IconButton.tsx`
- Modify: `components/Playlists.tsx`, `components/Switch.tsx`

**Interfaces:**
- Consumes: `Pill`, `PillLink`, `TopBar` (Foundation), `EmptyState`, `plainError` (Task 4.1), `songCount`, `tracksFromLink`, `rememberPlaylist`, `useSavedPlaylists`, the `input` and `toggle` classes.
- Produces (exact): `IconButton({ label: string, ...buttonProps })`: a square 44px icon button whose `label` is both `aria-label` and `title`. `Switch({ checked, onChange, label, help? })`: same props as before, the track is the `toggle` class (`data-on={checked}`), the focus ring is drawn round the row. `Playlists()`: same two jobs (create from links, import by code) in the new look; it reads `?link=` once (the picker's "Paste a link" sends people here) inside a Suspense boundary and adds that link as a draft, so the page itself stays static. All the state logic (`add`, `create`, `importCode`, `copy`) is unchanged apart from `add` taking the text as a parameter (default: the field).

- [ ] **Step 1: Create `components/IconButton.tsx`**

```tsx
import type { ButtonHTMLAttributes } from "react";

/** A square 44px button that holds one icon (remove, copy). The label is both
 *  the accessible name and the tooltip, because an icon alone is not a name. */
export function IconButton({
  label,
  className = "",
  type = "button",
  children,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-fg-2 transition-colors hover:bg-line-soft hover:text-fg ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
```

- [ ] **Step 2: Rewrite `components/Switch.tsx`**

```tsx
"use client";

/** A real switch for a setting that takes effect at once ("Show in Global").
 *  The whole row is the label and the target (44px). A native checkbox with
 *  `role="switch"` underneath, so Space toggles it and screen readers say "on"
 *  or "off"; the drawn track is the `toggle` of globals.css. The focus ring is
 *  drawn round the row, because the checkbox itself is invisible. */
export function Switch({
  checked,
  onChange,
  label,
  help,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  /** One line under the label saying what it does. */
  help?: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start justify-between gap-4 rounded-sm py-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-fg">{label}</span>
        {help && <span className="block text-xs text-fg-3">{help}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only"
        />
        <span aria-hidden="true" className="toggle" data-on={checked} />
      </span>
    </label>
  );
}
```

- [ ] **Step 3: Rewrite `components/Playlists.tsx`**

```tsx
"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, CircleAlert, Copy, X } from "lucide-react";
import { EmptyState, plainError } from "./States";
import { IconButton } from "./IconButton";
import { Pill, PillLink } from "./Pill";
import { Switch } from "./Switch";
import { TopBar } from "./TopBar";
import { isShareCode, TITLE_MAX, TRACKS_MAX, type StoredTrack } from "@/lib/playlists";
import { tracksFromLink } from "@/lib/addTracks";
import { rememberPlaylist, useSavedPlaylists, type Saved } from "@/lib/savedPlaylists";
import { songCount } from "@/lib/setlist";

// Mounted after hydration: the saved list lives in localStorage, so the server
// and the first client render both see it empty. Without this the empty state
// would flash for returning visitors.
const noop = () => () => {};

const NOT_A_CODE = "That doesn't look like a code. Codes are 10 letters and digits, without I, L, O or U.";

/** A line of feedback under a field: a plain sentence with a small alert icon
 *  (so it does not depend on colour). Reserved height, so the page does not jump. */
function Problem({ children }: { children: string | null }) {
  return (
    <p role="status" aria-live="polite" className="mt-2 flex min-h-5 items-start gap-1.5 text-sm text-fg">
      {children && (
        <>
          <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
          {children}
        </>
      )}
    </p>
  );
}

/** The picker's "Paste a link" sends people here with `?link=`. Reading the
 *  query is the one thing on this page that has to wait for the browser, so it
 *  is its own little component inside a Suspense boundary: the rest of the page
 *  stays static. It hands the link over once. */
function LinkFromUrl({ onLink }: { onLink: (link: string) => void }) {
  const link = useSearchParams().get("link");
  const done = useRef(false);
  useEffect(() => {
    if (link && !done.current) {
      done.current = true;
      onLink(link);
    }
  }, [link, onLink]);
  return null;
}

export function Playlists() {
  const mine = useSavedPlaylists();
  const [draft, setDraft] = useState<StoredTrack[]>([]);
  const [title, setTitle] = useState("");
  const [listed, setListed] = useState(false);
  const [url, setUrl] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [created, setCreated] = useState<(Saved & { listed: boolean }) | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const hydrated = useSyncExternalStore(noop, () => true, () => false);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied((c) => (c === text ? null : c)), 2000);
    } catch {
      setError("Couldn't copy that. Select the code and copy it by hand.");
    }
  }

  async function add(text = url) {
    setError(null);
    setBusy(true);
    try {
      const { tracks, name } = await tracksFromLink(text);
      const room = TRACKS_MAX - draft.length;
      if (room <= 0) throw new Error(`${TRACKS_MAX} tracks is the limit.`);
      if (tracks.length > room) {
        setError(`Only the first ${room} fit — ${TRACKS_MAX} tracks is the limit.`);
      }
      setDraft((d) => [...d, ...tracks.slice(0, room)]);
      // A playlist brings its own name; don't overwrite one already typed.
      if (name && !title.trim()) setTitle(name.slice(0, TITLE_MAX));
      setUrl("");
    } catch (e) {
      setError(plainError(e, "Could not add that."));
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/playlists", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, tracks: draft, public: listed }),
      });
      const data = (await res.json()) as { code?: string; editToken?: string; error?: string };
      if (!res.ok || !data.code) throw new Error(data.error ?? "");
      const entry: Saved = { code: data.code, title, editToken: data.editToken, tracks: draft.length, listed };
      rememberPlaylist(entry);
      setCreated({ ...entry, listed });
      setDraft([]);
      setTitle("");
      setListed(false);
    } catch (e) {
      setError(plainError(e, "Could not save that."));
    } finally {
      setBusy(false);
    }
  }

  async function importCode() {
    setCodeError(null);
    const wanted = code.trim().toUpperCase();
    if (!isShareCode(wanted)) return setCodeError(NOT_A_CODE);

    setBusy(true);
    try {
      const res = await fetch(`/api/playlists/${wanted}`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { title: string; tracks?: unknown[]; public?: boolean };
      // no edit token: read-only
      rememberPlaylist({
        code: wanted,
        title: data.title,
        tracks: Array.isArray(data.tracks) ? data.tracks.length : undefined,
        listed: typeof data.public === "boolean" ? data.public : undefined,
      });
      setCode("");
    } catch {
      setCodeError("No playlist with that code.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh">
      <TopBar
        links={[
          { href: "/global", label: "Global" },
          { href: "/curated", label: "Curated" },
        ]}
      />
      <Suspense fallback={null}>
        <LinkFromUrl
          onLink={(link) => {
            setUrl(link);
            void add(link);
          }}
        />
      </Suspense>

      <main id="main" className="frame pb-16 pt-4">
        <h1 className="display text-balance text-page">Playlists</h1>
        <p className="mt-2 max-w-[60ch] text-fg-2">Paste YouTube or Spotify links, get a code, send it on. No sign-up.</p>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
          {/* New playlist */}
          <section aria-labelledby="new-h" className="min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="new-h" className="display text-card-name">
                New playlist
              </h2>
              {draft.length > 0 && (
                <span className="display text-time text-fg-3">
                  {draft.length} / {TRACKS_MAX}
                </span>
              )}
            </div>

            {created && (
              <div className="card mt-3 p-4">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-accent">
                  <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                  Saved
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="display text-2xl tracking-[0.08em]">{created.code}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    <Pill variant="outline" onClick={() => void copy(created.code)}>
                      <Copy size={16} strokeWidth={2} aria-hidden="true" />
                      {copied === created.code ? "Copied" : "Copy"}
                    </Pill>
                    <PillLink href={`/p/${created.code}`} variant="solid">
                      Open
                    </PillLink>
                  </span>
                </div>
                <p className="mt-3 text-xs text-fg-3">
                  Anyone with the code can listen{created.listed ? ", and it's listed in Global" : ""}. Editing rights live in this browser only — clear your
                  site data and they are gone for good, because there is no account to recover them from.
                </p>
              </div>
            )}

            <div className="mt-3 flex gap-2">
              <input
                id="paste-link"
                className="input"
                aria-label="YouTube or Spotify link"
                placeholder="Paste a YouTube or Spotify link"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void add();
                  }
                }}
              />
              <Pill variant="outline" onClick={() => void add()} disabled={busy || !url} aria-busy={busy} className="shrink-0">
                Add
              </Pill>
            </div>
            <Problem>{error}</Problem>

            {draft.length > 0 && (
              <>
                <ol className="mt-1">
                  {draft.map((t, i) => (
                    <li key={`${t.v}-${i}`} className="flex items-center gap-3 border-t-2 border-line-soft py-1.5">
                      <span className="display w-6 shrink-0 text-right text-time text-fg-3">{String(i + 1).padStart(2, "0")}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-fg">{t.t}</span>
                        <span className="block truncate text-xs text-fg-3">{t.a}</span>
                      </span>
                      <IconButton label={`Remove ${t.t}`} onClick={() => setDraft((d) => d.filter((_, j) => j !== i))}>
                        <X size={18} strokeWidth={2} aria-hidden="true" />
                      </IconButton>
                    </li>
                  ))}
                </ol>

                <div className="mt-4 flex gap-2">
                  <input
                    className="input"
                    aria-label="Playlist name"
                    placeholder="Name it"
                    maxLength={TITLE_MAX}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <Pill
                    variant="solid"
                    onClick={() => void create()}
                    disabled={busy || !title.trim() || draft.length === 0}
                    aria-busy={busy}
                    className="shrink-0"
                  >
                    Create
                  </Pill>
                </div>
                <Switch
                  checked={listed}
                  onChange={setListed}
                  label="Show in Global"
                  help="Anyone browsing Lokey can find it."
                />
              </>
            )}
          </section>

          {/* Yours, and the code row */}
          <section aria-labelledby="yours-h" className="min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="yours-h" className="display text-card-name">
                Yours
              </h2>
              {hydrated && mine.length > 0 && <span className="display text-time text-fg-3">{mine.length}</span>}
            </div>

            {hydrated &&
              (mine.length > 0 ? (
                <ul className="mt-3 grid gap-3">
                  {mine.map((p) => (
                    <li key={p.code} className="card flex items-center gap-1 pr-1.5">
                      <Link href={`/p/${p.code}`} className="min-w-0 flex-1 rounded-md px-4 py-3 hover:bg-line-soft">
                        <span className="display line-clamp-2 block text-card-name">{p.title}</span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-3">
                          <span className="display text-time tracking-[0.06em]">{p.code}</span>
                          {typeof p.tracks === "number" && <span>{songCount(p.tracks)}</span>}
                          {p.listed === true && <span>Public</span>}
                          {p.listed === false && <span>Private</span>}
                        </span>
                      </Link>
                      <IconButton label={`Copy code ${p.code}`} onClick={() => void copy(p.code)}>
                        {copied === p.code ? (
                          <Check size={18} strokeWidth={2.5} aria-hidden="true" className="text-accent" />
                        ) : (
                          <Copy size={18} strokeWidth={2} aria-hidden="true" />
                        )}
                      </IconButton>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-3">
                  <EmptyState
                    action={
                      <Pill variant="outline" onClick={() => document.getElementById("paste-link")?.focus()}>
                        Paste a link
                      </Pill>
                    }
                  >
                    Playlists you make or import show up here.
                  </EmptyState>
                </div>
              ))}

            <div className="mt-8">
              <label htmlFor="code-in" className="cap">
                Have a code?
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="code-in"
                  className="input uppercase tracking-[0.1em]"
                  placeholder="ABCDE12345"
                  maxLength={10}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void importCode();
                    }
                  }}
                />
                <Pill variant="outline" onClick={() => void importCode()} disabled={busy || !code} aria-busy={busy} className="shrink-0">
                  Import
                </Pill>
              </div>
              <Problem>{codeError}</Problem>
            </div>
          </section>
        </div>

        <p className="mt-10 max-w-[60ch] text-xs text-fg-3">
          Unlisted unless you switch on Show in Global. Otherwise a playlist exists only at its code.
        </p>
      </main>
    </div>
  );
}
```

- [ ] **Step 4: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, `# tests 174`, `# pass 174`, `# fail 0`.

Run: `./node_modules/.bin/next build 2>&1 | grep -E "rror|Compiled|playlists"`
Expected: `✓ Compiled successfully` and `└ ○ /playlists` (still static: the query is read in the client), no `rror` lines.

- [ ] **Step 5: Check it in a real browser**

```bash
./node_modules/.bin/next build > /dev/null 2>&1 && (./node_modules/.bin/next start -p 3340 > /tmp/lokey-3340.log 2>&1 & echo $! > /tmp/lokey-3340.pid)
sleep 3
ONLY=playlists node /Users/apple/Corsw/inbox/lokey-checks/pages-check.mjs http://localhost:3340 /Users/apple/Corsw/inbox/lokey-checks/shots-pages
kill "$(cat /tmp/lokey-3340.pid)"
```

Expected: every line `PASS`, `ALL PASSED`, including `playlists ?link= adds a draft row` and `playlists ?link= clears the field` (this adds a real YouTube link through `/api/resolve`, which needs the network). Open `shots-pages/playlists-1440.png`: huge "PLAYLISTS", NEW PLAYLIST with a field and an ADD pill on the left, YOURS with a card holding "Playlists you make or import show up here." and a PASTE A LINK pill, then HAVE A CODE? with a field and an IMPORT pill.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(pages): the Playlists page in the new look, reading ?link= from the picker"
```

### Task 4.3: The owner's editor: `PlaylistEditor` and `HookEditor`

**Files:**
- Modify: `components/PlaylistEditor.tsx`, `components/HookEditor.tsx`

**Interfaces:**
- Consumes: `Pill`, `IconButton` (Task 4.2), `Switch`, `plainError`, the `card`, `cap`, `input` classes.
- Produces: the same props and behaviour as before (`PlaylistEditor({ code, title, tracks, listed })` renders only with an edit token in `localStorage`; `HookEditor({ track, onChange })` only passes a cue that passes `cueProblem`), restyled: the editor is a `card` that opens under the set; the hook line reads "Hook 1:12 to 1:52" in accent or a quiet "Full song"; all buttons are pills.

These two render only for someone holding an edit token for a database-backed playlist, so they cannot be looked at here: the gate is the type check, the lint, and a reading of the diff against the old files. Only class names and markup change; `edit()`, `add()` and `save()` are character for character what they were.

- [ ] **Step 1: Rewrite `components/HookEditor.tsx`**

```tsx
"use client";

import { useState } from "react";
import { ChevronDown, CircleAlert } from "lucide-react";
import { cueProblem, type StoredTrack } from "@/lib/playlists";
import { fmt, fmtWindow, parseClock } from "@/lib/player";
import { usePlayhead } from "@/lib/playhead";
import { Pill } from "./Pill";

type Cue = { s?: number; e?: number };

const show = (n: number | undefined) => (n === undefined ? "" : fmt(n));

/** One track's hook, edited by hand: a start and an end as m:ss.
 *
 *  Collapsed it is one line that says what the window is: "Hook 1:12 to 1:52"
 *  in accent when one is set, a quiet "Full song" when not. "Set … to now"
 *  appears only when this track is the one the player has loaded; for any other
 *  row there is no playhead to take, so it is typed entry only.
 *
 *  Nothing reaches `onChange` until both boxes parse and pass the same rule the
 *  API applies (`cueProblem`), so the list never holds a cue the server would
 *  throw away. The message says why, and the boxes keep what was typed. */
export function HookEditor({ track, onChange }: { track: StoredTrack; onChange: (cue: Cue) => void }) {
  const head = usePlayhead();
  const live = head?.videoId === track.v ? head : null;

  const [start, setStart] = useState(show(track.s));
  const [end, setEnd] = useState(show(track.e));
  const [problem, setProblem] = useState<string | null>(null);

  function edit(nextStart: string, nextEnd: string) {
    setStart(nextStart);
    setEnd(nextEnd);
    const s = nextStart.trim() === "" ? undefined : parseClock(nextStart);
    const e = nextEnd.trim() === "" ? undefined : parseClock(nextEnd);
    if (s === null) return setProblem("Start: type it as m:ss, like 1:12.");
    if (e === null) return setProblem("End: type it as m:ss, like 1:52.");
    const bad = cueProblem(s, e);
    setProblem(bad);
    if (!bad) onChange({ ...(s !== undefined && { s }), ...(e !== undefined && { e }) });
  }

  const now = () => fmt(Math.floor(live?.now() ?? 0));
  const range = fmtWindow({ start: track.s, end: track.e });

  return (
    <details className="group w-full">
      <summary
        className={`inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm [&::-webkit-details-marker]:hidden ${
          range ? "text-accent" : "text-fg-3 hover:text-fg"
        }`}
      >
        <span>Hook</span>
        <span className="display text-time">{range ?? "Full song"}</span>
        <ChevronDown size={14} strokeWidth={2} aria-hidden="true" className="transition-transform group-open:rotate-180" />
      </summary>

      <div className="flex flex-wrap items-end gap-2 pb-1 pt-2">
        <label className="flex w-28 flex-col gap-1 text-xs text-fg-2">
          Start
          <input
            value={start}
            onChange={(ev) => edit(ev.target.value, end)}
            autoComplete="off"
            placeholder="0:00"
            aria-invalid={problem !== null}
            className="input"
          />
        </label>
        <label className="flex w-28 flex-col gap-1 text-xs text-fg-2">
          End
          <input
            value={end}
            onChange={(ev) => edit(start, ev.target.value)}
            autoComplete="off"
            placeholder="to the end"
            aria-invalid={problem !== null}
            className="input"
          />
        </label>
        {live && (
          <>
            <Pill variant="outline" onClick={() => edit(now(), end)}>
              Set start to now
            </Pill>
            <Pill variant="outline" onClick={() => edit(start, now())}>
              Set end to now
            </Pill>
          </>
        )}
        {(start !== "" || end !== "") && (
          <Pill variant="outline" onClick={() => edit("", "")}>
            Clear
          </Pill>
        )}
      </div>

      <p role="status" aria-live="polite" className="flex min-h-5 items-start gap-1.5 pb-1 pt-1.5 text-xs text-fg">
        {problem && (
          <>
            <CircleAlert size={14} strokeWidth={1.75} aria-hidden="true" className="mt-px shrink-0" />
            {problem}
          </>
        )}
      </p>
    </details>
  );
}
```

- [ ] **Step 2: Rewrite `components/PlaylistEditor.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, ChevronDown, X } from "lucide-react";
import { plainError } from "./States";
import { Switch } from "./Switch";
import { IconButton } from "./IconButton";
import { Pill } from "./Pill";
import { TITLE_MAX, TRACKS_MAX, withCue, type StoredTrack } from "@/lib/playlists";
import { tracksFromLink } from "@/lib/addTracks";
import { useSavedPlaylists } from "@/lib/savedPlaylists";
import { HookEditor } from "./HookEditor";

type Props = { code: string; title: string; tracks: StoredTrack[]; listed: boolean };

/** Renders only for whoever holds the edit token for this playlist — which is
 *  to say, only in the browser that created it. Everyone else, including anyone
 *  with the share code, sees nothing at all. It sits below the set.
 *
 *  The token is sent in a header rather than the url: query strings leak into
 *  `Referer`, server logs and analytics, and a capability that leaks is a
 *  capability you have given away. */
export function PlaylistEditor({
  code,
  title: initialTitle,
  tracks: initialTracks,
  listed: initialListed,
}: Props) {
  const saved = useSavedPlaylists();
  const token = saved.find((p) => p.code === code)?.editToken;

  const router = useRouter();
  const [tracks, setTracks] = useState(initialTracks);
  const [title, setTitle] = useState(initialTitle);
  const [listed, setListed] = useState(initialListed);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  if (!token) return null;

  const dirty =
    title !== initialTitle ||
    listed !== initialListed ||
    JSON.stringify(tracks) !== JSON.stringify(initialTracks);

  async function add() {
    setNote(null);
    setBusy(true);
    try {
      const { tracks: found } = await tracksFromLink(url);
      const room = TRACKS_MAX - tracks.length;
      if (room <= 0) throw new Error(`${TRACKS_MAX} tracks is the limit.`);
      if (found.length > room) setNote(`Only the first ${room} fit.`);
      setTracks((t) => [...t, ...found.slice(0, room)]);
      setUrl("");
    } catch (e) {
      setNote(plainError(e, "Could not add that."));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setNote(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/playlists/${code}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", "x-edit-token": token! },
        body: JSON.stringify({ title, tracks, public: listed }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Save failed.");
      setNote("Saved.");
      router.refresh();
    } catch (e) {
      setNote(plainError(e, "Couldn't save that."));
    } finally {
      setBusy(false);
    }
  }

  const isSaved = note === "Saved.";

  return (
    <details className="group card p-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
        <span className="cap">Edit · yours</span>
        <ChevronDown size={18} strokeWidth={2} aria-hidden="true" className="text-fg-2 transition-transform group-open:rotate-180" />
      </summary>

      <div className="mt-3 flex gap-2">
        <input
          className="input"
          aria-label="Add a YouTube or Spotify link"
          placeholder="Add a YouTube or Spotify link"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void add();
            }
          }}
        />
        <Pill variant="outline" onClick={() => void add()} disabled={busy || !url} aria-busy={busy} className="shrink-0">
          Add
        </Pill>
      </div>

      <input
        className="input mt-2"
        aria-label="Playlist name"
        value={title}
        maxLength={TITLE_MAX}
        onChange={(e) => setTitle(e.target.value)}
      />

      <Switch checked={listed} onChange={setListed} label="Show in Global" help="Anyone browsing Lokey can find it." />

      <ol className="mt-1">
        {tracks.map((t, i) => (
          <li key={`${t.v}-${i}`} className="flex flex-wrap items-center gap-3 border-t-2 border-line-soft py-1.5">
            <span className="display w-6 shrink-0 text-right text-time text-fg-3">{String(i + 1).padStart(2, "0")}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-fg">{t.t}</span>
            <IconButton label={`Remove ${t.t}`} onClick={() => setTracks((list) => list.filter((_, j) => j !== i))}>
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </IconButton>
            <HookEditor
              track={t}
              onChange={(cue) => setTracks((list) => list.map((x, j) => (j === i ? withCue(x, cue) : x)))}
            />
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Pill
          variant="solid"
          onClick={() => void save()}
          disabled={busy || !dirty || tracks.length === 0 || !title.trim()}
          aria-busy={busy}
        >
          Save changes
        </Pill>
        <span role="status" aria-live="polite" className={`flex items-center gap-1.5 text-sm ${isSaved ? "text-accent" : "text-fg"}`}>
          {note &&
            (isSaved ? (
              <Check size={16} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" />
            ))}
          {note}
        </span>
      </div>
    </details>
  );
}
```

- [ ] **Step 3: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, `# tests 174`, `# pass 174`, `# fail 0`.

Run: `git diff -w HEAD -- components/HookEditor.tsx | grep -E "^[-+].*(function edit|setProblem|cueProblem|parseClock|onChange\()"`
Expected: no output (the hook editor's logic lines are untouched; only `className` values and markup differ).

Run: `git diff -w HEAD -- components/PlaylistEditor.tsx | grep -E "^[-+].*(async function|tracksFromLink|fetch\(|setNote|setTracks|x-edit-token)"`
Expected: exactly two lines, one `-` and one `+`: the remove button's `onClick={() => setTracks((list) => list.filter((_, j) => j !== i))}` line, re-expressed as an `IconButton` (`add()` and `save()` are untouched).

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat(pages): restyle the owner's playlist and hook editors"
```

Now wait until streams 2 and 3 are merged into `feat/lokey-v2`. Then:

```bash
cd /Users/apple/Corsw/.wt/lokey/naux-pages
git merge feat/lokey-v2 -m "merge lokey-v2 (set screen and picker) into naux-pages"
```

Expected: `Merge made by the 'ort' strategy.` with no conflicts (the streams touched different files; `app/globals.css` differs only between different markers). Run `pnpm install --frozen-lockfile` only if `git diff HEAD~1 --stat -- pnpm-lock.yaml` shows a change (it should not).

### Task 4.4: Delete the old screen

**Files:**
- Delete: `components/Stage.tsx`, `components/PlayerShell.tsx`, `components/Room.tsx`, `components/TrackList.tsx`, `components/Wave.tsx`, `components/Ambient.tsx`, `components/Art.tsx`, `components/SiteChrome.tsx`, `components/Grooves.tsx`, `lib/wave.ts`, `lib/wave.test.ts`

**Interfaces:**
- Consumes: the merged streams 2 and 3 (nothing imports these any more: `app/page.tsx` renders `PickScreen`, `/p/[code]` renders `SetScreen`, Task 4.1 to 4.2 moved every page off `SiteChrome`, `States` no longer draws `Grooves`).
- Produces: a tree without them. `NowPlaying`, `Cover`, `Eq`, `HookStrip` and `Mark` stay until Task 4.5, because the old Forecast still uses them.

- [ ] **Step 1: Prove they are unused**

Run: `git grep -nE "from \"[./@a-z]*/(Stage|Room|PlayerShell|TrackList|Wave|Ambient|Art|SiteChrome|Grooves)\"|lib/wave|from \"@/lib/wave\"" -- app components lib`
Expected: only the lines inside the files being deleted themselves (`Stage` importing `PlayerShell`, `PlayerShell` importing `Ambient`, `Wave`, `TrackList`, `SiteChrome`, `Room` importing `PlayerShell`, `Wave` importing `lib/wave`), and nothing from `app/`, `PickScreen`, `SetScreen`, `Forecast`, `Playlists`, `States` or `PlaylistIndex`. If anything else shows up, stop: a stream was not merged.

- [ ] **Step 2: Delete them**

```bash
git rm components/Stage.tsx components/PlayerShell.tsx components/Room.tsx components/TrackList.tsx components/Wave.tsx components/Ambient.tsx components/Art.tsx components/SiteChrome.tsx components/Grooves.tsx lib/wave.ts lib/wave.test.ts
```

- [ ] **Step 3: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && python3 scripts/check-contrast.py | tail -1 && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, `OK: all token checks pass`, `# tests 205`, `# pass 205`, `# fail 0` (the merged branch has 212; the seven wave tests go with `lib/wave.ts`).

Run: `./node_modules/.bin/next build 2>&1 | grep -E "rror|Compiled"`
Expected: `✓ Compiled successfully`, no `rror` lines.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "refactor: delete the old stage, shell, wave, ambient wash and their helpers"
```

### Task 4.5: Forecast, `Transport`, `Decks`, `YouTubePlayer`, `Backdrop`

**Files:**
- Modify: `components/Forecast.tsx`, `components/Transport.tsx`, `components/Decks.tsx`, `components/YouTubePlayer.tsx`, `components/Backdrop.tsx`, `lib/backdrops.ts`, `app/globals.css` (script below)
- Delete: `components/NowPlaying.tsx`, `components/Cover.tsx`, `components/Eq.tsx`, `components/HookStrip.tsx`, `components/Mark.tsx`

**Interfaces:**
- Consumes: `TopBar`, `Pill` (Foundation), `Deck` (unchanged signature), `useQueue` (unchanged use), `FORECAST`, the Forecast scenery CSS.
- Produces (exact): `Seek({ elapsed: number, duration: number, onSeek: (seconds: number) => void, id: string })` (the `times`, `inlineTimes` and `hook` props go with the old shell); `Controls({ playing, ready, onPrev, onNext, onToggle })` as pills; `Decks({ decks: DecksView, className? })` with an accent edge on the live tile and `UpNext({ track, className? })` as a caption (the public props of `Deck`, `Decks`, `UpNext`, `DecksView` are unchanged, so `SetScreen` is unaffected); `YouTubePlayer` keeps `min-h-[200px]`, `z-[110]`, controls on, and uses `bg-card` and `rounded-sm`; `Backdrop` and the scrim strings in `lib/backdrops.ts` use `ink` instead of the old canvas colour. Forecast keeps its scenery and its idle-fade chrome, and shows: the new `TopBar`, a "Forecast" kicker over the room name, the two tiles (never faded), four weather pills, an inline title, artist and `m:ss / m:ss` line (replacing `NowPlaying`), the seek bar, the transport pills.

- [ ] **Step 1: Rewrite `Forecast.tsx` and `Transport.tsx`**

```tsx
"use client";

import { useState } from "react";
import { FORECAST } from "@/lib/forecast";
import { BACKDROPS, SCRIMS, backdropFor } from "@/lib/backdrops";
import { useQueue } from "@/lib/useQueue";
import { useIdle } from "@/lib/useIdle";
import { displayArtist, displayTitle, fmt } from "@/lib/player";
import { Backdrop } from "./Backdrop";
import { Decks } from "./Decks";
import { Pill } from "./Pill";
import { TopBar } from "./TopBar";
import { Seek, Controls } from "./Transport";

/** Forecast: pick the weather, it gets scored in lofi. Its scenery (the
 *  gradients and the footage) is the one place Lokey has colour besides the
 *  accent, and it keeps its own layout: only the header and the buttons are the
 *  new kit (`TopBar`, `Pill`, `Decks` with its accent edge). */
export function Forecast() {
  const [roomIndex, setRoomIndex] = useState(0);
  const room = FORECAST[roomIndex];

  const { decks, ready, playing, elapsed, duration, index, track, notice, skip, toggle, seek } =
    useQueue(room.tracks);

  // Chrome gets out of the way once it's playing and you've stopped touching
  // anything. The player itself is deliberately NOT part of this: fading it out
  // would make it "a player not displayed in the screen the user is viewing",
  // which is the exact thing the policy forbids.
  const idle = useIdle(4000);
  const hidden = idle && playing;
  const chrome = `transition-opacity duration-1000 ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`;

  return (
    <div className="text-fg">
      <Backdrop
        id={room.id}
        sources={backdropFor(BACKDROPS[room.id] ?? [], index)}
        scrim={SCRIMS[room.id] ?? "from-ink/40 via-transparent to-ink/75"}
      />

      <div className="flex min-h-dvh flex-col">
        <div className={chrome}>
          <TopBar links={[{ href: "/", label: "Rooms" }]} />
        </div>

        <main id="main" className="frame flex flex-1 flex-col justify-center py-6">
          <div className="mx-auto w-full max-w-2xl">
            <div className={`${chrome} mb-4`}>
              <p className="kicker">Forecast</p>
              <h1 className="display mt-2 text-set">{room.name}</h1>
            </div>

            <Decks decks={decks} />

            <div className={`${chrome} mt-6`}>
              <div role="group" aria-label="Weather" className="flex flex-wrap gap-2">
                {FORECAST.map((r, i) => (
                  <Pill key={r.id} variant="outline" aria-pressed={i === roomIndex} onClick={() => setRoomIndex(i)}>
                    {r.name}
                  </Pill>
                ))}
              </div>

              <div className="mt-5 flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="display truncate text-card-name">{displayTitle(track)}</p>
                  <p className="truncate text-sm text-fg-2">{displayArtist(track)}</p>
                </div>
                <span className="display shrink-0 text-time text-fg-2">
                  {fmt(elapsed)} / {duration ? fmt(duration) : "–:––"}
                </span>
              </div>

              <div className="mt-2">
                <Seek id="seek-forecast" elapsed={elapsed} duration={duration} onSeek={seek} />
              </div>

              <div className="mt-1 flex justify-center">
                <Controls
                  playing={playing}
                  ready={ready}
                  onPrev={() => skip(-1)}
                  onNext={() => skip(1)}
                  onToggle={toggle}
                />
              </div>
            </div>
          </div>
        </main>

        <p role="status" aria-live="polite" className="min-h-5 text-center text-sm text-fg-2">
          {notice}
        </p>

        <footer className={`${chrome} frame flex min-h-12 items-center justify-between gap-4 text-sm text-fg-2`}>
          <span>{room.tagline}</span>
          <a href="https://scenestudio.corsw.com" className="inline-flex min-h-11 items-center hover:text-fg">
            Scene
          </a>
        </footer>
      </div>
    </div>
  );
}
```

```tsx
"use client";

import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { fmt } from "@/lib/player";
import { Pill } from "./Pill";

type SeekProps = {
  elapsed: number;
  duration: number;
  onSeek: (seconds: number) => void;
  /** Unique per instance — two seek bars on one page would collide. */
  id: string;
};

/** A native range input over a drawn 4px track with an accent fill. The input
 *  supplies the 44px hit area, the thumb and the keyboard; the drawn track is
 *  inset by the thumb radius so the fill ends exactly under the thumb. A
 *  3-minute single and a 4-hour set both land here, so the max comes from the
 *  player rather than anything hard-coded. Forecast uses it; the set screen has
 *  the bar strip instead. */
export function Seek({ elapsed, duration, onSeek, id }: SeekProps) {
  const value = Math.min(elapsed, duration || 0);
  const pct = duration > 0 ? (value / duration) * 100 : 0;

  return (
    <div className="w-full">
      <label className="sr-only" htmlFor={id}>
        Seek within track
      </label>
      <div className="grid min-w-0 items-center">
        <div aria-hidden="true" className="col-start-1 row-start-1 mx-2 h-1 overflow-hidden rounded-full bg-bar-off">
          <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <input
          id={id}
          type="range"
          min={0}
          max={Math.max(duration, 1)}
          step={1}
          value={value}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-valuetext={`${fmt(value)} of ${duration ? fmt(duration) : "unknown length"}`}
          className="seek col-start-1 row-start-1"
        />
      </div>
    </div>
  );
}

type ControlsProps = {
  playing: boolean;
  ready: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToggle: () => void;
};

/** Previous, play/pause, next, as pills: play is the solid one. Every one has an
 *  accessible name, because an icon alone is not one. */
export function Controls({ playing, ready, onPrev, onNext, onToggle }: ControlsProps) {
  return (
    <div className="flex items-center gap-2">
      <Pill variant="outline" onClick={onPrev} aria-label="Previous track" title="Previous track">
        <SkipBack size={18} strokeWidth={2} aria-hidden="true" />
      </Pill>
      <Pill
        variant="solid"
        onClick={onToggle}
        disabled={!ready}
        aria-label={playing ? "Pause" : "Play"}
        title={playing ? "Pause" : "Play"}
      >
        {playing ? (
          <Pause size={18} strokeWidth={2} fill="currentColor" aria-hidden="true" />
        ) : (
          <Play size={18} strokeWidth={2} fill="currentColor" aria-hidden="true" />
        )}
      </Pill>
      <Pill variant="outline" onClick={onNext} aria-label="Next track" title="Next track">
        <SkipForward size={18} strokeWidth={2} aria-hidden="true" />
      </Pill>
    </div>
  );
}
```

- [ ] **Step 2: Restyle `Decks`, `YouTubePlayer`, `Backdrop` and the scrims**

Apply these diffs (`git apply`, or make the same edits by hand):

```diff
diff --git a/components/Decks.tsx b/components/Decks.tsx
index 6dd5049..2b6e9e3 100644
--- a/components/Decks.tsx
+++ b/components/Decks.tsx
@@ -23,8 +23,7 @@ export type DecksView = {
  *  `className`, `innerClassName` and the optional children and caption change.
  *
  *  Compliance, same as YouTubePlayer: never hidden, never under 200 x 200,
- *  nothing drawn over it (the live deck's wave is the one accepted exception and
- *  arrives as `children`), controls on. */
+ *  nothing drawn over it, controls on. */
 export function Deck({
   hostRef,
   className = "",
@@ -38,14 +37,14 @@ export function Deck({
   hostRef: RefObject<HTMLDivElement | null>;
   /** The tile: where it sits in the page. */
   className?: string;
-  /** The box around the player: how wide it is, and what the wave is placed against. */
+  /** The box around the player: its width and its edge. */
   innerClassName?: string;
   playerClassName?: string;
   flush?: boolean;
   /** A row above the box (the idle deck's "Up next" line). It is inserted
    *  before the box, which stays where it is, so the iframe is not touched. */
   header?: ReactNode;
-  /** Over or under the picture, inside the box (the live deck's wave). */
+  /** Inside the box, after the player. Nothing may be drawn over the picture. */
   children?: ReactNode;
   /** Under the box. */
   caption?: ReactNode;
@@ -63,21 +62,23 @@ export function Deck({
 }
 
 /** The idle deck's header row: what is warming up behind the live one. An
- *  "Up next" overline and the title on one line, truncated. */
+ *  "Up next" caption and the title on one line, truncated. */
 export function UpNext({ track, className = "" }: { track: Track | null; className?: string }) {
   return (
-    <p className={`flex h-8 items-center gap-2 overflow-hidden ${className}`}>
-      <span className="shrink-0 text-overline uppercase text-ink-3">Up next</span>
-      {track && <span className="min-w-0 truncate text-label text-ink-2">{displayTitle(track)}</span>}
+    <p className={`cap mb-2 flex items-center gap-2 overflow-hidden ${className}`}>
+      <span className="shrink-0">Up next</span>
+      {track && (
+        <span className="min-w-0 truncate font-sans normal-case tracking-normal text-fg-2">{displayTitle(track)}</span>
+      )}
     </p>
   );
 }
 
 /** Both players in one column, live first: for a page with its own layout
- *  (Forecast). The listening shell does not use this; it places each `Deck`
- *  itself. Tile 0 is always first in the markup and tile 1 second, `order-*`
- *  does the rest, so the iframes stay where they are when the decks swap.
- *  In single mode (iPhone, iPad) there is one tile and it looks like it always did. */
+ *  (Forecast). `SetScreen` places each `Deck` itself. Tile 0 is always first in
+ *  the markup and tile 1 second, `order-*` does the rest, so the iframes stay
+ *  where they are when the decks swap. The live tile has the accent edge. In
+ *  single mode (iPhone, iPad) there is one tile. */
 export function Decks({ decks, className = "" }: { decks: DecksView; className?: string }) {
   const { hosts, mode, live, next } = decks;
   return (
@@ -90,6 +91,8 @@ export function Decks({ decks, className = "" }: { decks: DecksView; className?:
             key={id}
             hostRef={hosts[id]}
             className={onAir ? "order-1 w-full" : "order-2 w-60 max-w-full"}
+            innerClassName={`overflow-hidden rounded-sm border-2 transition-colors duration-200 ${onAir ? "border-accent" : "border-line"}`}
+            flush
             header={onAir ? null : <UpNext track={next} />}
           />
         );
```

```diff
diff --git a/components/YouTubePlayer.tsx b/components/YouTubePlayer.tsx
index 1cf4746..d90aece 100644
--- a/components/YouTubePlayer.tsx
+++ b/components/YouTubePlayer.tsx
@@ -28,8 +28,8 @@ export function YouTubePlayer({
     <div
       // z-[110] stays above anything the page might layer later (toasts,
       // sheets, a scrim). Nothing is drawn over the player: the RMF prohibition
-      // on covering it is not negotiable. `bg-well` is the loading state.
-      className={`relative z-[110] aspect-video min-h-[200px] w-full overflow-hidden bg-well [&_iframe]:absolute [&_iframe]:inset-0 [&_iframe]:size-full ${flush ? "" : "rounded-control"} ${className}`}
+      // on covering it is not negotiable. `bg-card` is the loading state.
+      className={`relative z-[110] aspect-video min-h-[200px] w-full overflow-hidden bg-card [&_iframe]:absolute [&_iframe]:inset-0 [&_iframe]:size-full ${flush ? "" : "rounded-sm"} ${className}`}
     >
       <div ref={hostRef} />
     </div>
```

```diff
diff --git a/components/Backdrop.tsx b/components/Backdrop.tsx
index f2d1160..cd1f3ef 100644
--- a/components/Backdrop.tsx
+++ b/components/Backdrop.tsx
@@ -12,9 +12,8 @@ type Props = {
 /** Gradient base → media → scrim. Forecast only.
  *
  *  This is the weather footage, which is the product on /forecast. It is not
- *  decoration for the rest of the app: Stage, playlists, the lists and the room
- *  pages sit on the plain canvas. The scrim colour is the Night canvas, so the
- *  page must render inside a `.dark` scope (Forecast does).
+ *  decoration for the rest of the app: the picker, the set, the lists and the
+ *  playlists sit on the plain ink. The scrim colour is the ink.
  *
  *  The gradient base is not a placeholder, it is the design. It is what shows
  *  while media loads, when a url dies, when there is no artwork at all, and
@@ -25,10 +24,10 @@ export function Backdrop({
   id,
   sources = [],
   image,
-  scrim = "from-canvas/55 via-canvas/40 to-canvas/85",
+  scrim = "from-ink/55 via-ink/40 to-ink/85",
 }: Props) {
   return (
-    <div aria-hidden="true" data-bg={id} className="fixed inset-0 -z-10 overflow-hidden bg-canvas">
+    <div aria-hidden="true" data-bg={id} className="fixed inset-0 -z-10 overflow-hidden bg-ink">
       <div className="bg-base" />
 
       {image ? (
```

```diff
diff --git a/lib/backdrops.ts b/lib/backdrops.ts
index 0fd56ca..dc1f2d4 100644
--- a/lib/backdrops.ts
+++ b/lib/backdrops.ts
@@ -79,9 +79,9 @@ export const BACKDROPS: Record<string, string[]> = {
 
 /** Brighter footage needs more floor under the type. */
 export const SCRIMS: Record<string, string> = {
-  "golden-hour": "from-canvas/65 via-canvas/50 to-canvas/85",
+  "golden-hour": "from-ink/65 via-ink/50 to-ink/85",
   // grey-white fog is the brightest thing on the site
-  fog: "from-canvas/60 via-canvas/45 to-canvas/85",
+  fog: "from-ink/60 via-ink/45 to-ink/85",
 };
 
 /** The clip for a given position in the queue, plus the next one as its
```

- [ ] **Step 3: Delete what the old Forecast needed**

```bash
git rm components/NowPlaying.tsx components/Cover.tsx components/Eq.tsx components/HookStrip.tsx components/Mark.tsx
```

- [ ] **Step 4: Move the seek rules**

Save as `/Users/apple/Corsw/inbox/lokey-checks/css-4.5.py` and run `python3 /Users/apple/Corsw/inbox/lokey-checks/css-4.5.py` from the repo root. Expected: `ok: .seek now lives in the STREAM4 section`.

```python
# Task 4.5: Forecast's seek bar and the reduced-motion rule for its footage move into
# the STREAM4 section; the legacy seek block goes.
p = "app/globals.css"
s = open(p).read()

seek = '''/* Forecast's seek bar: a drawn track sits under the range input (Transport.tsx),
   the input supplies the 44px hit area and the thumb. */
input[type="range"].seek {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 44px;
  margin: 0;
  background: transparent;
  cursor: pointer;
}
.seek::-webkit-slider-runnable-track {
  height: 44px;
  background: transparent;
}
.seek::-moz-range-track {
  height: 44px;
  background: transparent;
}
.seek::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  margin-top: 15px;
  border: 0;
  border-radius: 9999px;
  background: var(--text);
}
.seek::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border: 0;
  border-radius: 9999px;
  background: var(--text);
}
.seek:focus-visible {
  outline: none;
}
.seek:focus-visible::-webkit-slider-thumb {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}
.seek:focus-visible::-moz-range-thumb {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}
.seek:disabled {
  cursor: not-allowed;
}

/* Forecast's footage is off under reduced motion; the gradient base stays. */
@media (prefers-reduced-motion: reduce) {
  .bg-video { display: none; }
}
'''
end = "/* STREAM4:END */"
assert end in s, "the STREAM4 section is not there"
s = s.replace(end, seek + end)

# The legacy seek block (from its comment up to the Loading or Motion section) goes.
a = s.index("/* The seek bar is a native range input")
b = s.index("/* ─── Motion ")
s = s[:a] + s[b:]
open(p, "w").write(s)
print("ok: .seek now lives in the STREAM4 section")
```

- [ ] **Step 5: Run the gates**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && python3 scripts/check-contrast.py | tail -1 && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, `OK: all token checks pass`, `# tests 205`, `# pass 205`, `# fail 0`.

Run: `./node_modules/.bin/next build 2>&1 | grep -E "rror|Compiled"`
Expected: `✓ Compiled successfully`, no `rror` lines.

- [ ] **Step 6: Check it in a real browser**

```bash
./node_modules/.bin/next build > /dev/null 2>&1 && (./node_modules/.bin/next start -p 3340 > /tmp/lokey-3340.log 2>&1 & echo $! > /tmp/lokey-3340.pid)
sleep 3
ONLY=forecast node /Users/apple/Corsw/inbox/lokey-checks/pages-check.mjs http://localhost:3340 /Users/apple/Corsw/inbox/lokey-checks/shots-pages --skip-link
kill "$(cat /tmp/lokey-3340.pid)"
```

Expected: every line `PASS`, `ALL PASSED`, including `forecast@... two tiles, each at least 200 x 200` (668 by 376 and 236 by 200 on the wide screens, 354 by 200 and 236 by 200 on the phone). Open `shots-pages/forecast-1440.png`: the rain footage fills the page behind, the live tile has a lime edge, "UP NEXT" is a quiet caption over the second tile, four outlined weather pills with the active one lime, a huge room name, and the lime LOKEY in the top bar. (The footage is hotlinked from Pixabay; if it does not load, the room's gradient base shows, which is the designed fallback.)

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(forecast): the new header, pills and tile edge; delete NowPlaying, Cover, Eq, HookStrip and Mark"
```

### Task 4.6: Remove the legacy layer, update the README, final sweep

**Files:**
- Modify: `app/globals.css` (script below), `public/sw.js`, `README.md` (script below)

**Interfaces:**
- Consumes: Tasks 4.1 to 4.5 (nothing may use a legacy class or variable any more).
- Produces: `app/globals.css` without the `LEGACY` block and the old utilities (`btn*`, `chip`, `badge`, `field`, `navlink`, `num`, `eq`, the old keyframes and reduced-motion extras, the `.dark` leftovers); what stays is the head (tokens, kit, base), the three per-stream sections, and the Forecast scenery. The service worker's cache is named `lokey-v2`. The README describes the new UI.

- [ ] **Step 1: Prove nothing uses the legacy layer**

Run:

```bash
git grep -nE "text-ink-[123]|bg-canvas|bg-surface|bg-well|bg-overlay|border-hairline|border-control|text-danger|(text|bg|border)-secondary|(text|bg)-accent-strong|rounded-control|rounded-card|rounded-sheet|\bbtn(-[a-z]+)?\b|\bchip\b|\bbadge(-[a-z]+)?\b|\bnavlink\b|text-(title|heading|body|body-sm|label|caption|overline|code|display)\b|shadow-[12]\b|on-accent|on-secondary|text-ink-disabled" -- app components lib ':!*.test.ts'
git grep -nE "var\(--(canvas|surface|overlay|well|hairline|control|ink-[123]|secondary|focus|danger|scrim)" -- app
git grep -nE "from \"[./@a-z]*/(Stage|Room|PlayerShell|TrackList|Wave|Ambient|NowPlaying|Cover|Eq|HookStrip|Grooves|Mark|SiteChrome|ThemeSwitch|Art)\"|lib/wave|geist" -- app components lib package.json
```

Expected: all three print nothing (each `git grep` exits 1). Any hit is a component still on the old classes: fix that component first.

- [ ] **Step 2: Delete the legacy CSS**

Save as `/Users/apple/Corsw/inbox/lokey-checks/css-4.6.py` and run `python3 /Users/apple/Corsw/inbox/lokey-checks/css-4.6.py` from the repo root. Expected: `ok: legacy CSS removed, 448 lines left`.

```python
# Task 4.6: the legacy token aliases and every legacy utility go. What stays is the
# new head, the per-stream sections, and the Forecast scenery.
p = "app/globals.css"
s = open(p).read()

a = s.index("/* LEGACY:START")
b = s.index("/* LEGACY:END */") + len("/* LEGACY:END */\n\n")
s = s[:a] + s[b:]

a = s.index("/* ─── Type ")
b = s.index("/* ─── Scenery (Forecast only)")
s = s[:a] + s[b:]
open(p, "w").write(s)
print("ok: legacy CSS removed,", len(s.splitlines()), "lines left")
```

- [ ] **Step 3: Rename the service worker's cache**

```diff
diff --git a/public/sw.js b/public/sw.js
index f87af1a..3408611 100644
--- a/public/sw.js
+++ b/public/sw.js
@@ -9,7 +9,8 @@
 // multi-megabyte background videos would fill a user's storage quota to
 // deliver a page that still has no sound.
 
-const CACHE = "lokey-v1";
+// v2: the NAUX-style UI. A new name makes the old shell cache of the previous design go.
+const CACHE = "lokey-v2";
 const SHELL = ["/", "/forecast"];
 
 self.addEventListener("install", (event) => {
```

- [ ] **Step 4: Update the README**

Save as `/Users/apple/Corsw/inbox/lokey-checks/readme-edit.py` and run `python3 /Users/apple/Corsw/inbox/lokey-checks/readme-edit.py` from the repo root. Expected: `ok: README updated`.

````python
# Task 4.6: README.md for the NAUX-style UI. Run from the repo root. Every edit asserts
# that the text it replaces is there, so it fails loudly if the README has moved on.
p = "README.md"
s = open(p).read()


def rep(old, new):
    global s
    assert old in s, "README text not found: " + old[:70]
    s = s.replace(old, new, 1)


rep('''Two rooms, two players, one of them audible.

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
  `{start, end}` seconds, or `{none: true}`. See [Auto-pick](#auto-pick).''',
    '''Two players, one of them audible, in the look of naux.party: near-black, one
lime accent, huge condensed caps, big rounded cards, and a bar strip as the
timeline.

- **`/`** — "What are we playing?": the rooms, each with its own covers, and a
  preview of the highlighted one (its first songs, with where each comes in).
  Play goes to the room.
- **`/room/slow-rnb`** — the set: one rotation of slow R&B, led by DJ sessions
  and sets (Noise Complaints' *A Late Night R&B Experience*, The Lot Radio, Boiler
  Room, Soulection, NTS). The song's name in huge caps, the bar strip, three
  buttons, the setlist, and the two YouTube tiles.
- **`/p/<code>`** — the same screen for any playlist.
- **`/forecast`** — pick the weather, it gets scored in lofi: Downpour, Golden
  Hour, Fog, Small Hours.
- **`/curated`** — rooms put together by hand.
- **`/playlists`** — paste YouTube or Spotify song links, get a 10-character
  share code, send it on. No sign-up, no accounts. Unlisted unless you tick
  *Show in Global*. `?link=` pre-fills the first link (the picker's "Paste a
  link" sends people here).
- **`/global`** — playlists people chose to list. Opt-in per playlist, noindex.
- **`GET /api/peak?v=<id>`** — auto-pick: a song's most-replayed moment as
  `{start, end}` seconds, or `{none: true}`, and beside it `heat`, the replay
  curve the strip draws. See [Auto-pick](#auto-pick).''')

rep('''- Tailwind CSS v4, semantic tokens only
- Geist Sans / Geist Mono
- lucide-react for icons (named imports)''',
    '''- Tailwind CSS v4, tokens only (no raw hex outside the token file)
- Anton (display) and Inter, through `next/font/google`
- lucide-react for icons (named imports)''')

rep('''pnpm test        # node:test — time formatting, index wrapping, title/artist rules, hook cues''',
    '''pnpm test        # node:test — time formatting, hook cues, auto-pick, the bar strip's maths, the picker's rooms''')

a = s.index("## Design\n")
b = s.index("## How it fits together")
s = s[:a] + '''## Design

[`DESIGN.md`](DESIGN.md) is the design system: the NAUX values (ink `#070707`,
lime `#C8FF00`, Anton and Inter, 2px edges at 16% white, radii 12 / 16 / 20,
glow only on the selected card and the playhead), the token table and the kit
(`frame`, `display`, `card`, `pill`, `input`, `toggle`; `Pill`, `TopBar`,
`HookSwitch`). Dark only. The table in that file and the tokens in
`app/globals.css` must match, and every contrast pair is checked:

```bash
python3 scripts/check-contrast.py   # contrast, the 50% floor of --text-3, doc/CSS parity, no raw hex in code
```

Only `/forecast` keeps footage (it is the product there). Everywhere else the
page is the plain ink, and the players and the covers are the only pictures.

''' + s[b:]

a = s.index("## How it fits together")
b = s.index("Backdrops (Forecast only) are **hotlinked from Pixabay")
s = s[:a] + '''## How it fits together

`lib/useQueue.ts` holds everything the set and Forecast share — queue position,
keyboard, Media Session, auto-picked hooks, the replay heat of the current song
(`heat`) and Play full (`playFull`, `setPlayFull`: the current song without the
end of its hook, for this play only, nothing stored). `components/SetScreen.tsx`
is the set (the built-in room and every playlist); `components/PickScreen.tsx`
is the picker; `lib/heat.ts`, `lib/rooms.ts`, `lib/setlist.ts` and
`lib/playFull.ts` are the pure parts, all unit-tested. `components/Transport.tsx`
carries Forecast's seek bar and buttons.

''' + s[b:]

rep('''Track covers (the dock, the queue) and the stage's ambient wash are the video's
own thumbnail, **hotlinked from `i.ytimg.com`, never stored** (the same place
the Media Session artwork already comes from). They are plain `<img>`s with an
empty `alt`; a failed load shows the canvas, nothing else. The wash is a still,
blurred copy sitting *behind* the player, never over it.''',
    '''Covers (the picker's cards, the current setlist row) and the faded wash behind
the set's title are the video's own thumbnail, **hotlinked from `i.ytimg.com`,
never stored** (the same place the Media Session artwork already comes from).
They are plain `<img>`s with an empty `alt`; a failed load shows the card's
fill, nothing else. The wash is blurred and sits *behind* everything, never over
a player.''')

rep('''- **Hand-set on purpose.** No replay-heatmap scraping and no audio analysis:
  a person picks the moment, so a cue is a decision, not a guess. Whether to
  scrape for suggestions later is a separate call, not made here.''',
    '''- **Hand-set wins.** A person's cue is a decision; auto-pick only fills in
  songs that have none (see [Auto-pick](#auto-pick)).
- **Play full.** The set's third button lets the current song run to its
  natural end: it drops the end of that song's effective cue (the start stays,
  so a playing song is not restarted) and resets when the track changes. In
  single mode (iPhone, iPad) the engine hands the end to YouTube at load time,
  so lifting it reloads at the playhead (`lib/playFull.ts`, `resumeAt`).''')

rep('''  Both decks are direct children of `<main>` in `components/PlayerShell.tsx`,
  always deck 0 then deck 1. When they swap, only classes change (grid area,
  width, which one holds the wave): an iframe is never moved in the DOM, because
  that reloads it.''',
    '''  Both decks are rendered by `components/SetScreen.tsx` in one container, always
  deck 0 then deck 1. When they swap, only classes change (the grid row they sit
  in, the accent edge): an iframe is never moved in the DOM, because that
  reloads it.''')

rep('''The live deck is the stage, contain-fitted
  and never cropped. The idle deck is an "Up next" tile, always at least 200 wide
  and 200 tall: in the queue rail's reserved top slot from `xl` (300 wide), in its
  own row from `lg`, after the dock on a phone. Nothing is drawn over either one
  except the live deck's decorative wave (the accepted risk below), controls on.''',
    '''Both are tiles in the right
  column of the set (31% wide, an "On air" tile with an accent edge over an "Up
  next" tile), stacked under the buttons on a phone, each always at least 200
  wide and 200 tall. Nothing is drawn over either one, controls on. On iPhone and
  iPad there is one tile.''')

a = s.index("**Accepted risk: the centre wave (owner, 2026-12-14).**")
b = s.index("**Background playback (screen off)")
s = s[:a] + '''**The wave is gone (2026-12-14).** Earlier builds drew a decorative wave over the
middle band of the live player, an overlay the RMF prohibits, accepted by the
owner for this hobby project. The NAUX-style UI removed it: nothing is drawn
over either player any more, so that risk no longer applies to the UI. The
other accepted risks (overlapping playback in the two decks, reading the replay
graph from the watch page, the hobby-project status) stand and are documented
here and under "Auto-pick".

''' + s[b:]

rep('''  above every layer in the design system (a toast, a sheet, a scrim), and why
  the header and dock around it are solid bars, not overlays. The player is
  fitted by *contain*, never cropped, so YouTube's own controls stay visible.''',
    '''  above every layer (a toast, a sheet, a scrim), and why the set puts its text
  and buttons beside and below the tiles, never on them. The player keeps its
  16:9 box (with a 200px floor), never cropped, so YouTube's own controls stay
  visible.''')

rep('''- **Wiring.** `useQueue(tracks, { autoPick: true })`, passed by playlist pages
  only (the home rotation and Forecast are long sets and never ask). With hooks
  on it asks about the current track and the next two, once each, never for a
  track with a hand-set cue, and feeds the player the list with those cues folded
  in (`lib/autoCues.ts`). `useQueue` returns `cue: {start, end, auto} | null` for
  the current track.''',
    '''- **Wiring.** `useQueue(tracks, { autoPick: true })`, passed by the set screen
  (the built-in room and every playlist; sets over 15 minutes are never cut, so
  the long sessions play whole and the singles get hooks). Forecast does not ask.
  With hooks on it asks about the current track and the next two, once each,
  never for a track with a hand-set cue, and feeds the player the list with those
  cues folded in (`lib/autoCues.ts`). `useQueue` returns `cue: {start, end, auto}
  | null` for the current track.
- **The heat.** The same response carries `heat`: up to 100 numbers 0 to 1, two
  decimals, the replay curve (`lib/peak.ts`, `heatOf`). The set's bar strip draws
  it (`lib/heat.ts`: `toBars` resamples to 88 bars and scales by the tallest bar
  after the first 5%, because the start is inflated). A curve with no hook still
  answers `{none: true, heat}`; a song over 15 minutes, a live page or a page
  with no heatmap answers with no `heat`, and the strip then draws a quiet
  decorative pattern from the video id (`seededBars`, aria-hidden, says nothing
  about the song). The heat is cached with the cue in `lokey:peak:<id>`, same key
  and expiry (an entry written before heat existed is still good, it just has no
  bars), and `useQueue` exposes it as `heat` for the current track. It is fetched
  whenever the page opted in, hooks on or off, and for hand-set songs too (their
  cue wins the window, the bars still draw).''')

open(p, "w").write(s)
print("ok: README updated")
````

- [ ] **Step 5: Run every gate**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint && python3 scripts/check-contrast.py | tail -1 && node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"`
Expected: no tsc or eslint output, `OK: all token checks pass`, `# tests 205`, `# pass 205`, `# fail 0`.

Run: `./node_modules/.bin/next build 2>&1 | grep -E "rror|Compiled|○|ƒ|●"`
Expected: `✓ Compiled successfully`, then the route table: `┌ ○ /  1h 1y`, `○ /_not-found`, the six `ƒ /api/...` handlers, `○ /apple-icon`, `○ /curated 1h 1y`, `○ /forecast`, `○ /global 1h 1y`, `○ /icon`, `● /icons/[size]`, `○ /manifest.webmanifest`, `ƒ /p/[code]`, `○ /playlists`, `● /room/[id]`. No `rror` lines.

- [ ] **Step 6: Check every page in a real browser**

```bash
./node_modules/.bin/next build > /dev/null 2>&1 && (./node_modules/.bin/next start -p 3340 > /tmp/lokey-3340.log 2>&1 & echo $! > /tmp/lokey-3340.pid)
sleep 3
node /Users/apple/Corsw/inbox/lokey-checks/pages-check.mjs http://localhost:3340 /Users/apple/Corsw/inbox/lokey-checks/shots-pages
kill "$(cat /tmp/lokey-3340.pid)"
```

Expected: every line `PASS`, `ALL PASSED` (five pages at three sizes, the Forecast tiles, and the `?link=` hand-off).

- [ ] **Step 7: Commit, then merge into `feat/lokey-v2`**

```bash
git add -A
git commit -m "chore: remove the legacy token aliases and utilities; README for the NAUX-style UI"
cd /Users/apple/Corsw/.wt/lokey/v2
git merge --no-ff feat/naux-pages -m "merge feat/naux-pages into lokey-v2"
```

Expected: `Merge made by the 'ort' strategy.` Do not push.


---

# Integration

### Task 5.1: Integration and verification

**Files:** none are created or changed here, except fixes that a check below shows to be needed (each as its own small commit on `feat/lokey-v2`).

**Interfaces:**
- Consumes: the four streams, merged into `feat/lokey-v2` in this order: Foundation, Wave 0, `feat/naux-set`, `feat/naux-picker`, `feat/naux-pages`.
- Produces: `feat/lokey-v2` green on every gate and every browser check, with screenshots to look at. Pushing and merging to `main` are the owner's; stop at a green branch and say so.

- [ ] **Step 1: Check what is merged**

```bash
cd /Users/apple/Corsw/.wt/lokey/v2
git status --short
git log --oneline --merges -8
git branch --merged feat/lokey-v2 | grep naux
```

Expected: `git status --short` prints nothing; the merge log shows, newest first, `merge feat/naux-pages into lokey-v2`, `merge feat/naux-picker into lokey-v2`, `merge feat/naux-set into lokey-v2`, `merge Wave 0 (heat and setlist helpers) into lokey-v2`, `merge feat/naux-foundation into lokey-v2`; the branch list names all four `feat/naux-*` branches. If any is missing, merge it now (in that order) before going on.

- [ ] **Step 2: Sync dependencies and run every gate**

```bash
pnpm install --frozen-lockfile
./node_modules/.bin/tsc --noEmit
./node_modules/.bin/eslint
python3 scripts/check-contrast.py | tail -1
node --test lib/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"
./node_modules/.bin/next build 2>&1 | grep -E "rror|Compiled|○|ƒ|●"
```

Expected: `pnpm install` finishes without changing the lockfile; `tsc` and `eslint` print nothing; `OK: all token checks pass`; `# tests 205`, `# pass 205`, `# fail 0`; the build prints `✓ Compiled successfully` and exactly the routes of Task 4.6 step 5 (`┌ ○ /` with `1h 1y`, `○ /curated`, `○ /global` with `1h 1y`, `○ /forecast`, `○ /playlists`, `● /room/[id]`, `ƒ /p/[code]`, the API handlers) and no `rror` lines.

Also confirm the constraints that are greps, not tests:

```bash
git grep -nE "#[0-9A-Fa-f]{6}" -- app components lib ':!app/globals.css' ':!lib/theme.ts' ':!*.test.ts'
git grep -n "prefers-reduced-motion" -- app/globals.css
grep -n "geist" package.json pnpm-lock.yaml
```

Expected: the first prints nothing (no raw hex outside the token file and `lib/theme.ts`); the second prints two matches (the kit's rule and the Forecast footage rule); the third prints nothing.

- [ ] **Step 3: Write the three browser scripts**

Write Appendix A, B and C to `/Users/apple/Corsw/inbox/lokey-checks/` as `naux-check.mjs`, `pick-check.mjs` and `pages-check.mjs` (they may already be there from the streams; rewrite them from the appendix so they match). `PW_NODE_MODULES` and `CHROME_PATH` override the Playwright and Chromium locations.

- [ ] **Step 4: Run the real-browser checks**

```bash
mkdir -p /Users/apple/Corsw/inbox/lokey-checks/shots-final
./node_modules/.bin/next build > /dev/null 2>&1 && (./node_modules/.bin/next start -p 3350 > /tmp/lokey-3350.log 2>&1 & echo $! > /tmp/lokey-3350.pid)
sleep 3
C=/Users/apple/Corsw/inbox/lokey-checks
S=$C/shots-final
node $C/pick-check.mjs  http://localhost:3350 $S 2>&1 | tail -3
node $C/pages-check.mjs http://localhost:3350 $S 2>&1 | tail -3
node $C/naux-check.mjs  http://localhost:3350 $S 2>&1 | tail -3
kill "$(cat /tmp/lokey-3350.pid)"
```

Expected: each script ends with `ALL PASSED`. Between them they cover, at 1440 by 900, 2383 by 1380 and 390 by 844:
- the set (`naux-check.mjs`, about 35 checks): two iframes, each at least 200 by 200 (356 by 200 wide, 236 by 200 on the phone); no overlap with any button, link, row or the other tile; nothing drawn over a player; no sideways overflow; the strip drag seeks to about 25%; ArrowRight seeks +5 s without skipping the track; Home seeks to the start; the same iframe nodes and ancestry after Next (a swap) and still at least 200 by 200; and with an iPhone user agent exactly one tile with "On air" and no "Up next".
- the picker (`pick-check.mjs`): the selection, Play targets, preview visibility, keyboard, Hooks switch and pill agreeing, paste validation and hand-off, no overflow.
- the other pages (`pages-check.mjs`): Playlists, Curated, Global, Forecast (two tiles, each at least 200 by 200) and the 404 page render without overflow, and `/playlists?link=` adds a draft.

- [ ] **Step 5: Look at the screenshots**

Open these with the Read tool (they are in `shots-final/`) and compare each with the spec: `pick-1440.png`, `pick-390.png`, `set-1440.png`, `set-1440-swapped.png`, `set-2383.png`, `set-390.png`, `set-iphone.png`, `playlists-1440.png`, `curated-1440.png`, `forecast-1440.png`, `forecast-390.png`, `not-found-390.png`. Things to see: LOKEY in lime Anton at the top left of every page; huge condensed caps for titles; cards with 2px faint edges and 16px radii; the selected room outlined in lime with a soft glow; the preview panel; the bar strip with its played part lit and, on a song with a hook, the IN and OUT flags; the three pills; the two tiles at the right (or stacked on a phone) with the on-air tile edged in lime; and no tile ever covered.

- [ ] **Step 6: Say what was not verified**

Report, as the last lines of the final message and in the PR description: real devices, screen readers, audibility, Safari and iOS were not verified (the iPhone check is a user-agent check in Chromium, which proves the one-tile layout, not Safari behaviour); `/p/[code]` and the owner editor render only with a database and an edit token, so they were type-checked and built but not looked at; late start offsets (about 59 s and later) hang in headless Chromium, so playback checks use early offsets with hooks off.

- [ ] **Step 7: Hand off**

If a check failed, fix it with a test where logic is involved and a small commit on `feat/lokey-v2`, then rerun from step 2. When everything is green, stop. The owner pushes and merges. Afterwards `~/Corsw/bin/sweep-worktrees` lists the `naux-*` worktrees as safe to remove and `--apply` removes them.

---

# Appendix A: `naux-check.mjs` (the set)

```bash
node /Users/apple/Corsw/inbox/lokey-checks/naux-check.mjs <base-url> <shots-dir> [pagesJSON]
```

```js
// Real-browser checks for the NAUX-style set screen. Usage:
//   node naux-check.mjs <base-url> <shots-dir> [pagesJSON]
// pagesJSON defaults to [["/room/slow-rnb","set"]]. Exit code 1 on any failed check.
// Per size (1440 x 900, 2383 x 1380, 390 x 844): both tiles at least 200 x 200, nothing over or
// overlapping them, no sideways overflow, strip drag and keyboard seeks, the same iframe nodes
// after a swap. Then an iPhone user agent: one tile.
import { createRequire } from "node:module";
// Where playwright-core lives and which Chromium to drive: this Mac's defaults, overridable.
const PW = process.env.PW_NODE_MODULES ?? "/Users/apple/.npm/_npx/e41f203b7505f1fb/node_modules/";
const require = createRequire(PW);
const { chromium } = require("playwright-core");
const exe =
  process.env.CHROME_PATH ??
  "/Users/apple/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";

const [base, shots, pagesArg] = process.argv.slice(2);
const pages = JSON.parse(pagesArg || '[["/room/slow-rnb","set"]]');
const sizes = [[1440, 900, "1440"], [2383, 1380, "2383"], [390, 844, "390"]];
// Nothing may stick out past the right edge, and the page must not scroll sideways.
// Text clipped by an ancestor that itself fits (truncation, a masked wash) is not overflow.
const edgeCheck = () => ({
  over: document.documentElement.scrollWidth - innerWidth,
  past: [...document.querySelectorAll("main *, header *")]
    .filter((e) => {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.right <= innerWidth + 1) return false;
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const o = getComputedStyle(a).overflowX;
        if ((o === "hidden" || o === "clip") && a.getBoundingClientRect().right <= innerWidth + 1) return false;
      }
      return true;
    })
    .map((e) => e.tagName + "." + String(e.className).slice(0, 40)),
});

const browser = await chromium.launch({ executablePath: exe });
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " " + detail : ""}`);
};

for (const [w, h, tag] of sizes) {
  for (const [path, name] of pages) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.goto(base + path, { waitUntil: "load" });
    const label = `${name}@${tag}`;
    // The player API is ready when Play is enabled.
    await page.waitForFunction(() => {
      const b = [...document.querySelectorAll("button")].find((x) => /^(Play|Pause)$/.test((x.textContent || "").trim()));
      return b && !b.disabled;
    }, null, { timeout: 40000 }).catch(() => {});
    await page.waitForTimeout(800);
    const play = page.getByRole("button", { name: /^(Play|Pause)$/ }).first();
    if (!(await play.isDisabled())) await play.click();
    await page.waitForTimeout(6000);
    await page.mouse.move(2, 2);

    // 1. Both tiles at least 200 x 200, visible; 2. nothing over or beside-overlapping them.
    const geo = await page.evaluate(() => {
      const R = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
      const frames = [...document.querySelectorAll("iframe")];
      const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      const rects = frames.map(R);
      const others = [...document.querySelectorAll("button, a, [role=slider], input, h1, h2, h3, li")]
        .filter((e) => !frames.some((f) => f.contains(e)))
        .map((e) => ({ tag: e.tagName, text: (e.textContent || "").trim().slice(0, 24), ...R(e) }))
        .filter((r) => r.w > 0 && r.h > 0);
      const overlaps = [];
      rects.forEach((a, i) => {
        others.forEach((o) => { if (hit(a, o)) overlaps.push(`iframe${i} x ${o.tag}:${o.text}`); });
        rects.forEach((b, j) => { if (j > i && hit(a, b)) overlaps.push(`iframe${i} x iframe${j}`); });
      });
      // Anything drawn over a player? Probe its centre and corners (inset 6px).
      const covered = frames.map((f, i) => {
        const r = f.getBoundingClientRect();
        const pts = [[.5, .5], [.1, .1], [.9, .1], [.1, .9], [.9, .9]].map(([fx, fy]) => [r.left + r.width * fx, r.top + r.height * fy]);
        return pts.filter(([x, y]) => { const t = document.elementFromPoint(x, y); return t && t !== f && !f.contains(t) && !t.contains(f); }).length;
      });
      return { rects: rects.map((r) => ({ w: Math.round(r.w), h: Math.round(r.h) })), overlaps, covered, overflowX: document.documentElement.scrollWidth - innerWidth };
    });
    check(`${label} two iframes`, geo.rects.length === 2, JSON.stringify(geo.rects));
    check(`${label} every iframe >= 200x200`, geo.rects.every((r) => r.w >= 200 && r.h >= 200), JSON.stringify(geo.rects));
    check(`${label} no overlap`, geo.overlaps.length === 0, geo.overlaps.join(" | "));
    check(`${label} nothing drawn over a player`, geo.covered.every((n) => n === 0), JSON.stringify(geo.covered));
    const edge = await page.evaluate(edgeCheck);
    check(`${label} no horizontal scroll, nothing past the right edge`, edge.over <= 0 && edge.past.length === 0, JSON.stringify(edge));
    await page.screenshot({ path: `${shots}/${name}-${tag}.png` });

    // 3. The strip. Headless Chromium can hang on late start offsets, so this uses a
    //    short single ("Trust", 2:45) with hooks off, and seeks early in it.
    const hooksPill = page.getByRole("button", { name: "Hooks", exact: true }).first();
    if ((await hooksPill.count()) && (await hooksPill.getAttribute("aria-pressed")) === "true") await hooksPill.click();
    const row = page.getByRole("button", { name: /^\d+\s*Trust/ }).first();
    if (await row.count()) {
      await row.click();
      await page.waitForTimeout(5000);
    }
    const slider = page.getByRole("slider", { name: "Seek" });
    if (await slider.count()) {
      const val = () => slider.evaluate((e) => ({ now: Number(e.getAttribute("aria-valuenow")), max: Number(e.getAttribute("aria-valuemax")) }));
      let v = await val();
      if (v.max > 0 && v.max < 600) {
        await slider.scrollIntoViewIfNeeded(); // clicking a row far down the setlist scrolled the page
        const box = await slider.boundingBox();
        const y = box.y + box.height * 0.7;
        await page.mouse.move(box.x + box.width * 0.1, y);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.2, y, { steps: 4 });
        await page.mouse.move(box.x + box.width * 0.25, y, { steps: 4 });
        await page.mouse.up();
        await page.waitForTimeout(900);
        v = await val();
        check(`${label} strip drag seeks to ~25%`, Math.abs(v.now - v.max * 0.25) <= Math.max(4, v.max * 0.03), `${v.now}/${v.max}`);
        await slider.focus();
        const before = v.now;
        const kicker = await page.locator(".kicker").first().textContent();
        await page.keyboard.press("ArrowRight");
        await page.waitForTimeout(700);
        v = await val();
        check(`${label} ArrowRight seeks +5 s`, v.now - before >= 3 && v.now - before <= 9, `${before} -> ${v.now}`);
        check(`${label} ArrowRight did not skip the track`, (await page.locator(".kicker").first().textContent()) === kicker);
        await page.keyboard.press("Home");
        await page.waitForTimeout(700);
        v = await val();
        check(`${label} Home seeks to the start`, v.now <= 3, String(v.now));
      } else check(`${label} strip has a duration under 10 min after picking Trust`, false, JSON.stringify(v));
    } else check(`${label} strip exists`, false);

    // 4. Swap: the same nodes, same ancestry, no reload, after Next.
    if (geo.rects.length === 2) {
      await page.evaluate(() => {
        const fr = [...document.querySelectorAll("iframe")];
        window.__loads = [0, 0];
        window.__refs = fr.map((f, i) => {
          f.addEventListener("load", () => window.__loads[i]++);
          const chain = [];
          for (let e = f.parentElement; e && e.tagName !== "MAIN"; e = e.parentElement) chain.push(e);
          return { f, chain };
        });
      });
      await page.getByRole("button", { name: /^Next/ }).click();
      await page.waitForTimeout(5500);
      const same = await page.evaluate(() => {
        const fr = [...document.querySelectorAll("iframe")];
        return window.__refs.map((r, i) => {
          const chain = [];
          for (let e = fr[i].parentElement; e && e.tagName !== "MAIN"; e = e.parentElement) chain.push(e);
          return { sameNode: fr[i] === r.f, sameChain: chain.length === r.chain.length && chain.every((e, j) => e === r.chain[j]), reloads: window.__loads[i] };
        });
      });
      check(`${label} same iframe nodes after a swap`, same.length === 2 && same.every((s) => s.sameNode && s.sameChain), JSON.stringify(same));
      const geo2 = await page.evaluate(() => [...document.querySelectorAll("iframe")].map((f) => { const r = f.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }));
      check(`${label} still >= 200x200 after a swap`, geo2.every((r) => r.w >= 200 && r.h >= 200), JSON.stringify(geo2));
      await page.screenshot({ path: `${shots}/${name}-${tag}-swapped.png` });
    }
    await ctx.close();
  }
}
// iPhone and iPad cannot crossfade, so the set shows ONE tile there (single mode). The
// engine picks that mode from the user agent, so an iPhone user agent is enough to see it.
for (const [path, name] of pages) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    hasTouch: true,
  });
  const page = await ctx.newPage();
  await page.goto(base + path, { waitUntil: "load" });
  await page.waitForFunction(() => document.querySelectorAll("iframe").length >= 1, null, { timeout: 40000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const tiles = await page.evaluate(() => [...document.querySelectorAll("iframe")].map((f) => { const r = f.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }));
  check(`${name}@iphone exactly one tile, at least 200 x 200`, tiles.length === 1 && tiles[0].w >= 200 && tiles[0].h >= 200, JSON.stringify(tiles));
  check(`${name}@iphone says ON AIR and has no UP NEXT tile`, (await page.getByText("On air", { exact: true }).count()) === 1 && (await page.getByText("Up next", { exact: false }).count()) === 0);
  await page.screenshot({ path: `${shots}/${name}-iphone.png` });
  await ctx.close();
}

await browser.close();
console.log(failed ? `${failed} FAILED` : "ALL PASSED");
process.exit(failed ? 1 : 0);
```

# Appendix B: `pick-check.mjs` (the picker)

```bash
node /Users/apple/Corsw/inbox/lokey-checks/pick-check.mjs <base-url> <shots-dir>
```

```js
// Real-browser checks for the picker. Usage: node pick-check.mjs <base-url> <shots-dir>
import { createRequire } from "node:module";
// Where playwright-core lives and which Chromium to drive: this Mac's defaults, overridable.
const PW = process.env.PW_NODE_MODULES ?? "/Users/apple/.npm/_npx/e41f203b7505f1fb/node_modules/";
const require = createRequire(PW);
const { chromium } = require("playwright-core");
const exe =
  process.env.CHROME_PATH ??
  "/Users/apple/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const [base, shots] = process.argv.slice(2);

// Nothing may stick out past the right edge, and the page must not scroll sideways.
// Text clipped by an ancestor that itself fits (truncation, a masked wash) is not overflow.
const edgeCheck = () => ({
  over: document.documentElement.scrollWidth - innerWidth,
  past: [...document.querySelectorAll("main *, header *")]
    .filter((e) => {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.right <= innerWidth + 1) return false;
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const o = getComputedStyle(a).overflowX;
        if ((o === "hidden" || o === "clip") && a.getBoundingClientRect().right <= innerWidth + 1) return false;
      }
      return true;
    })
    .map((e) => e.tagName + "." + String(e.className).slice(0, 40)),
});

const browser = await chromium.launch({ executablePath: exe });
let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " " + detail : ""}`); };

for (const [w, h, tag] of [[1440, 900, "1440"], [2383, 1380, "2383"], [390, 844, "390"]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.goto(base + "/", { waitUntil: "load" });
  await page.waitForTimeout(800);
  const label = `pick@${tag}`;
  const play = page.getByRole("link", { name: /^Play/ });
  check(`${label} Slow R&B is selected on load`, (await page.getByRole("radio", { name: /Slow R&B/ }).isChecked()) === true);
  check(`${label} Play goes to the room`, (await play.getAttribute("href")) === "/room/slow-rnb");
  // exactly one preview is visible (the other copy is display:none)
  const visible = await page.locator('section[aria-label^="Preview of"]').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width > 0).length);
  check(`${label} one preview visible`, visible === 1, String(visible));

  for (const [name, href] of [["Forecast rooms", "/forecast"], ["Curated lists", "/curated"], ["Global", "/global"], ["Yours", "/playlists"], ["Slow R&B", "/room/slow-rnb"]]) {
    await page.getByRole("radio", { name: new RegExp(name) }).check({ force: true });
    check(`${label} ${name} -> Play ${href}`, (await play.getAttribute("href")) === href);
  }
  // keyboard: focus the group, arrow down moves the selection
  await page.getByRole("radio", { name: /Slow R&B/ }).focus();
  await page.keyboard.press("ArrowDown");
  check(`${label} ArrowDown selects the next room`, await page.getByRole("radio", { name: /Curated lists/ }).isChecked());

  // the Hooks switch in the footer and the pill in the header agree
  const pill = page.getByRole("button", { name: "Hooks", exact: true });
  const toggle = page.getByRole("switch");
  await toggle.click();
  check(`${label} footer switch turns hooks off, pill follows`, (await pill.getAttribute("aria-pressed")) === "false" && (await toggle.getAttribute("aria-checked")) === "false");
  await pill.click();
  check(`${label} pill turns hooks on, switch follows`, (await toggle.getAttribute("aria-checked")) === "true");

  // paste a link
  await page.getByRole("button", { name: /^Paste a link/ }).click();
  const field = page.getByLabel("Paste a link");
  await field.fill("hello");
  await page.getByRole("button", { name: "Add" }).click();
  check(`${label} a bad link says why`, (await page.getByRole("status").filter({ hasText: "not a YouTube or Spotify" }).count()) === 1);
  await field.fill("https://youtu.be/dHU8B76kR_s");
  await page.getByRole("button", { name: "Add" }).click();
  await page.waitForURL(/\/playlists\?link=/, { timeout: 10000 }).catch(() => {});
  check(`${label} a good link goes to the create flow`, page.url().includes("/playlists?link=" + encodeURIComponent("https://youtu.be/dHU8B76kR_s")), page.url());

  await page.goto(base + "/", { waitUntil: "load" });
  await page.waitForTimeout(500);
  const sw = await page.evaluate(edgeCheck);
  check(`${label} no horizontal scroll, nothing past the right edge`, sw.over <= 0 && sw.past.length === 0, JSON.stringify(sw));
  await page.screenshot({ path: `${shots}/pick-${tag}.png` });
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} FAILED` : "ALL PASSED");
process.exit(failed ? 1 : 0);
```

# Appendix C: `pages-check.mjs` (the other pages)

```bash
[ONLY=playlists,forecast] node /Users/apple/Corsw/inbox/lokey-checks/pages-check.mjs <base-url> <shots-dir> [--skip-link]
```

```js
// Real-browser checks for the pages that are not the set or the picker. Usage:
//   [ONLY=name,name] node pages-check.mjs <base-url> <shots-dir> [--skip-link]
// For each page at three sizes (all five, or the ones named in ONLY): it renders, nothing sticks out past the right
// edge, and there is a screenshot. Plus: /playlists?link= adds the link as a draft
// (skip that part with --skip-link, for builds from before Task 4.2).
import { createRequire } from "node:module";
const PW = process.env.PW_NODE_MODULES ?? "/Users/apple/.npm/_npx/e41f203b7505f1fb/node_modules/";
const require = createRequire(PW);
const { chromium } = require("playwright-core");
const exe =
  process.env.CHROME_PATH ??
  "/Users/apple/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";

const [base, shots] = process.argv.slice(2);
const ALL = [["/playlists", "playlists"], ["/curated", "curated"], ["/global", "global"], ["/forecast", "forecast"], ["/this-page-does-not-exist", "not-found"]];
// ONLY=curated,global limits the run to those pages (useful while the others are not moved yet).
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
const PAGES = ALL.filter(([, name]) => !only || only.includes(name));
const SIZES = [[1440, 900, "1440"], [2383, 1380, "2383"], [390, 844, "390"]];

// Nothing may stick out past the right edge, and the page must not scroll sideways.
// Text clipped by an ancestor that itself fits (truncation, a masked wash) is not overflow.
const edgeCheck = () => ({
  over: document.documentElement.scrollWidth - innerWidth,
  past: [...document.querySelectorAll("main *, header *")]
    .filter((e) => {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.right <= innerWidth + 1) return false;
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const o = getComputedStyle(a).overflowX;
        if ((o === "hidden" || o === "clip") && a.getBoundingClientRect().right <= innerWidth + 1) return false;
      }
      return true;
    })
    .map((e) => e.tagName + "." + String(e.className).slice(0, 40)),
});

const browser = await chromium.launch({ executablePath: exe });
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " " + detail : ""}`);
};

for (const [w, h, tag] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  for (const [path, name] of PAGES) {
    await page.goto(base + path, { waitUntil: "load" });
    await page.waitForTimeout(900);
    if (name === "forecast") {
      // Forecast has its own layout: both tiles, at least 200 x 200, once the player API has built them.
      await page.waitForFunction(() => document.querySelectorAll("iframe").length === 2, null, { timeout: 30000 }).catch(() => {});
      const tiles = await page.evaluate(() => [...document.querySelectorAll("iframe")].map((f) => { const r = f.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }));
      check(`forecast@${tag} two tiles, each at least 200 x 200`, tiles.length === 2 && tiles.every((t) => t.w >= 200 && t.h >= 200), JSON.stringify(tiles));
    }
    const edge = await page.evaluate(edgeCheck);
    check(`${name}@${tag} no horizontal scroll, nothing past the right edge`, edge.over <= 0 && edge.past.length === 0, JSON.stringify(edge));
    check(`${name}@${tag} has a heading`, (await page.locator("h1").count()) >= 1);
    await page.screenshot({ path: `${shots}/${name}-${tag}.png` });
  }
  await ctx.close();
}

// The picker's "Paste a link" lands here with ?link=: the link is added as a draft.
if (!process.argv.includes("--skip-link")) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const link = "https://youtu.be/dHU8B76kR_s";
  await page.goto(`${base}/playlists?link=${encodeURIComponent(link)}`, { waitUntil: "load" });
  await page.waitForTimeout(4000);
  check("playlists ?link= adds a draft row", (await page.locator("main ol li").count()) === 1);
  check("playlists ?link= clears the field", (await page.getByLabel("YouTube or Spotify link").inputValue()) === "");
  await ctx.close();
}

await browser.close();
console.log(failed ? `${failed} FAILED` : "ALL PASSED");
process.exit(failed ? 1 : 0);
```

# Appendix D: `shot.mjs` (screenshots and overflow of a few pages)

```bash
node /Users/apple/Corsw/inbox/lokey-checks/shot.mjs <base-url> <shots-dir> <width> <height> <path> [<path> ...]
```

```js
// Screenshots of some pages at one size, and how far each overflows sideways.
//   node shot.mjs <base-url> <shots-dir> <width> <height> <path> [<path> ...]
// Writes <shots-dir>/<path with slashes as _>-<width>.png ("/" becomes "_-<width>.png").
import { createRequire } from "node:module";
// Where playwright-core lives and which Chromium to drive: this Mac's defaults, overridable.
const PW = process.env.PW_NODE_MODULES ?? "/Users/apple/.npm/_npx/e41f203b7505f1fb/node_modules/";
const require = createRequire(PW);
const { chromium } = require("playwright-core");
const exe =
  process.env.CHROME_PATH ??
  "/Users/apple/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const [base, out, w, h, ...paths] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: exe });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h } });
const page = await ctx.newPage();
for (const p of paths) {
  await page.goto(base + p, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  const name = p.replace(/[^a-z0-9]+/gi, "_") || "home";
  await page.screenshot({ path: `${out}/${name}-${w}.png` });
  console.log(p, "overflowX", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
}
await browser.close();
```


---

# Self-Review

Run against the spec after the plan was written, and the plan's code was built and run once as a whole before it was written down (every file in the code steps comes from a tree where `tsc`, `eslint`, the 205 tests, the contrast check, `next build` and the three Playwright scripts all passed; the diffs were applied to a clean checkout of `a83a57f` in plan order with `git apply --check`, all 20 cleanly; the CSS scripts were replayed on the foundation head and reproduce the final `app/globals.css`).

**1. Spec coverage**

| Spec section | Where it is built |
|---|---|
| 1 Goal, non-goals | The whole plan; non-goals (sign-in, funnel, per-occasion themes, light theme, drag-to-reorder, share images, paste-a-list matcher, device QA) have no task. |
| 2 Owner choices (NAUX values, picker, set, real bars) | Tasks 1.1, 3.3, 2.8, 2.4 to 2.7. |
| 3 Tokens, type, radii, motion, focus, contrast, colour exceptions | 1.1 (CSS, `DESIGN.md`, the check that scans for raw hex), 1.2 (Anton, Inter, `display: swap`), 4.6 (legacy removed). |
| 4.1 Pick: rooms table, covers, count lines, Play targets, preview, footer, no error text | 3.1 (`ROOMS`, `playTarget`, `roomViews`, `previewFor`, `summarizeLists`), 3.2 (cards, preview panel, lazy Yours), 3.3 (`RoomList`, `PickScreen`, footer with the Hooks switch and Play, `app/page.tsx`). |
| 4.2 The set: overline, title, artist, strip, three pills, setlist, right column, note, iPhone one tile, editor below, cover wash | 2.7 (`BarStrip`, `SetRow`, `CoverWash`), 2.8 (`SetScreen`, routes), 2.3 and 2.6 (Play full), checked in 2.8 and 5.1 (including the iPhone user agent). |
| 4.3 Phone | 2.8 (tiles stacked, each 240 by 200), 3.3 (preview under the selected card), the Hooks pill stays in `TopBar` (1.3). |
| 4.4 Other pages | 4.1 (song lists, skeleton cards, plain sentences, not-found, error), 4.2 (Playlists), 4.5 (Forecast chrome only). |
| 5 Bar strip and heat: bars, states, fallback, plumbing, pure code, seek | 2.1 (`toBars`, `barStates`, `seekFromPointer`, `seededBars`, keys, flags), 2.4 (`/api/peak` + `heat`), 2.5 (cache with the same keys and expiry, the cue book), 2.6 (`useQueue.heat`), 2.7 (pointer and keyboard on a `role="slider"`). |
| 6 Architecture: kept as is, new and restyled components, removed list, routes, per-track Play full, icons and manifest | The engine files are only given extra tests (2.3). New components: 1.3, 2.7, 2.8, 3.2, 3.3, 4.1, 4.2. Restyled: 1.3 (`HookSwitch`), 4.1 to 4.5. Removed: 1.2 (`ThemeSwitch`, Geist, day theme), 4.4, 4.5, 4.6. Routes: 2.8, 3.3. Play full: 2.3, 2.6. Icons, manifest, `themeColor`: 1.2. |
| 7 YouTube rules and risk | 2.8 (grid placement technique), 4.5 (`YouTubePlayer` keeps the floor and `z-[110]`), 4.6 (README: the wave is gone, the other risks stay), geometry, overlap and same-node checks in Appendix A and Task 5.1. |
| 8 Testing | Unit: 2.1, 2.2, 2.3, 2.4, 2.5, 3.1. Existing suite stays green (153 at the start, 205 at the end, the 7 wave tests removed with `lib/wave.ts`). Gates in every task and 5.1. Real browser: Appendix A, B, C and 5.1. Not verifiable here: stated in 5.1 step 6. |
| 9 Build plan | The four streams, in the merge order of "File structure". |
| 10 Open questions | Lime (default); "Slow R&B"; Play on Curated, Global and Yours goes to their index page (`playTarget`). |

**2. Placeholder scan.** The plan contains no "TBD", "TODO", "implement later", "fill in details", "add appropriate error handling", "handle edge cases", "similar to Task N" or "write tests for the above" (checked with a case-insensitive search), every code step carries the real code, and every command has its expected output. The only open-ended wording is deliberate and explained: Task 4.3 cannot be seen in a browser (it needs a database and an edit token), so its gate is the type check, the lint and a diff reading.

**3. Type and name consistency.** Checked by searching the plan for each shared name: `Pill`, `PillLink`, `pillClass`, `PillVariant`, `TopBar`, `NavLink`, `HookSwitch` (`variant`, no `tracks`), `Thumb` (`id`, `className`, `eager`), `SLOW_RNB`, `BAR_COUNT`, `HookWindow`, `BarState`, `toBars`, `seededBars`, `barStates(n, hook, playhead, duration)`, `seekFromPointer(x, width, duration)`, `seekFromKey(key, current, duration, step?)`, `flagPercents`, `playheadPercent`, `inTag`, `hookMinutes`, `songCount`, `PlayFull`, `startPlayFull`, `activeFull`, `applyPlayFull`, `heatOf`, `analyseHtml`, `peakBody`, `PeakBody`, `Peak`, `asHeat`, `fetchPeak`, `fetchHeat`, `AutoCueBook#prefetchHeat`/`heatFor`, the `useQueue` additions (`effective`, `heat`, `playFull`, `setPlayFull`, `video`), `BarStrip` props (`videoId, heat, hook, elapsed, duration, onSeek`), `SetRow` props, `SetScreen` props (`name, tracks, links?, editor?`), `RoomId`, `ROOMS`, `ListRoomData`, `Facts`, `RoomView`, `CoverSpec`, `Preview`, `PreviewSong`, `summarizeLists`, `previewFor`, `roomViews`, `playTarget`, `pasteTarget`, `useYours`, `RoomList` props, `EmptyState`, `ErrorState`, `Skeleton`, `SkeletonCards`, `SongLists`, `IconButton`, `Switch`. Each is defined once in the task that produces it, with the exact signature in that task's Interfaces block, and used under the same spelling in the tasks that consume it; because every code block is the tested tree's own text, TypeScript has already confirmed the code agrees with the prose. The one rename made while checking: the strip's window prop is `hook` (not `window`, which shadows the global) in `BarStrip`, `barStates` and `flagPercents`.

**Gaps found and fixed in review.** `RoomList` was on the spec's component list and was missing from the first cut of Task 3.3: it is now its own file. `hookMinutes` first summed only the songs that had a hook and printed "1 MIN WITH HOOKS" on a 32-song set after three songs had auto hooks; it now returns a figure only when every song has a whole hook. The Forecast backdrop disappeared behind a background set on `html` (a fixed, negative-z element paints under the body's own background when `html` has one): the token file sets no background on `html`. A grid column in `SetScreen` and `RoomList` grew to the width of an unbreakable truncated row and clipped the title behind `overflow: hidden`: every track is `minmax(0, 1fr)`, and the Playwright overflow check now measures every element's right edge instead of trusting `scrollWidth`, which an `overflow: hidden` root hides.
