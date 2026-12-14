# Lokey: NAUX-style UI (v3)

Date: 2026-12-14. Branch: `feat/lokey-v2` (worktree `.wt/lokey/v2`). Status: draft for owner review.

## 1. Goal

Rebuild Lokey's screens in the visual language of naux.party: near-black, one lime accent, huge condensed caps, big rounded outlined cards, pill buttons, and a bar strip as the timeline. Keep everything underneath (hooks, crossfade, auto-pick, playlists, codes, Global, Curated, Forecast, the two-deck YouTube engine).

The owner dropped the Setlist design system (zinc tokens, Geist, amber and green, DESIGN.md v2) and the centred-video stage. They want it minimal: fewer things on each screen.

### Non-goals

- Sign-in, accounts, NAUX's five-step funnel, per-occasion accent themes (the accent is one variable, so this stays cheap later).
- A light theme. NAUX is dark only and so is Lokey from now on.
- Drag-to-reorder in the set, share/OG images, the Amazon paste-a-list matcher, real-device QA.

## 2. What the owner chose (from the mockups)

- **Visual language: NAUX's own values**, read from its stylesheet: ink `#070707`, lime `#C8FF00`, Anton for display, Inter for body, 2px borders at about 16% white, radii 12 / 16 / 20, glow only on the selected card and the playhead.
- **Screen 1, "What are we playing?":** a list of rooms, each with its own covers, and a preview panel showing how the highlighted room will look and play. One step, not five.
- **Screen 2, the set:** the song name in huge caps, a bar strip (IN and OUT flags, played part lit, drag to seek), three buttons (Pause, Next, Play full), the setlist below, two small video tiles top right (On air, Up next), a faint cover glow behind the title.
- The bars come from real replay data where we have it (see section 5).

Mockups: `.superpowers/brainstorm/.../content/naux-minimal-v2.html` (scratchpad of this session).

## 3. Design tokens

One dark theme. CSS variables in `app/globals.css`, Tailwind v4 `@theme`.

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

- **Type:** Anton (display: titles, card names, buttons, indexes, times, flags; always uppercase) and Inter 400/500/600 (everything else). Both through `next/font/google` with `display: swap`. Display sizes by `clamp()`: page title 40 to 72px, set title 34 to 56px, card name 20 to 24px, buttons 17 to 20px.
- **Radii:** 12 pills and buttons, 16 cards and rows, 20 the preview panel.
- **Motion:** 200ms for border and background on selection, press scale 0.97 on buttons, playhead glow. No spinners. `prefers-reduced-motion` removes the glow transition and the press scale.
- **Focus:** 3px solid accent outline, 2px offset, on every interactive element. Targets at least 44px.
- **Contrast:** lime on ink is about 16:1; `--text-3` on ink is about 5.6:1. A small script (`scripts/check-contrast.py`, adapted from the existing one) checks the pairs in the table.
- **Colour exceptions:** the Forecast scenery gradients and the YouTube thumbnails.

## 4. Screens

### 4.1 Pick (`/`)

Header: wordmark LOKEY in accent Anton, step "1 / 2", the Hooks pill. Heading "WHAT ARE WE PLAYING?", subline "Pick a room."

Two columns from 1024px (list on the left, preview on the right, 41% wide). One column below.

Rooms (single select, the first is selected on load):

| Room | Count line | Covers | Play goes to |
|---|---|---|---|
| Slow R&B | "32 songs ready" | first 3 of the built-in queue | the set at `/room/slow-rnb` |
| Curated lists | "N lists" | first track of the first 3 curated lists | `/curated` |
| Global | "N public playlists" | first track of the newest 3 | `/global` |
| Forecast rooms | "5 rooms that follow the weather" | 3 colour swatches (their scenery colours) | `/forecast` |
| Yours | "N saved playlists" | from saved playlists | `/playlists` |
| Paste a link | "YouTube or Spotify" | none (dashed card) | opens an inline field, then the existing create flow |

Preview panel (the highlighted room): faded cover glow, room name, one-line description with song count and total minutes with hooks, a short bar strip, the first three songs with their IN times. Slow R&B is real (built-in data). Curated, Global and Yours load their first three songs lazily with one request each (existing playlist GET); until it lands, the panel shows its name and count only. With no database the DB-backed rooms show name and count only. No error text on the picker. Bars in the preview are decorative (seeded pattern, `aria-hidden`).

Footer (sticky): Hooks switch with its one line ("songs start at their best part") and the Play button.

### 4.2 The set (`/room/slow-rnb`, `/p/[code]`)

One component, `SetScreen`, for the built-in queue and for any playlist. Step "2 / 2".

Left column, top to bottom:
1. Overline "NOW PLAYING · 1 OF 32" in accent Inter 600.
2. Title: current song, Anton, clamped, at most three lines.
3. Artist, `--text-2`.
4. **Bar strip** (section 5): 88 bars, 72px tall, flags above with "IN 1:12" and "OUT 1:52", playhead, below it the elapsed time on the left and the length on the right.
5. Buttons: Pause or Play (accent fill), Next arrow (outline), Play full (accent outline). Play full removes the end of the current song's hook and lets it run to its natural end. It is for this play only, nothing is stored.
6. Setlist: header "SETLIST · 32 songs" and "41 MIN WITH HOOKS". Rows: index, title, artist quietly after it, then "IN 1:12", or "FULL". The current row is outlined in accent with its cover. Whole row clicks to play.

Right column (31%): "ON AIR" tile (accent edge) and "UP NEXT" tile, the NAUX line "Plays through YouTube. With YouTube Premium there are no ads." On iPhone and iPad (single-deck mode, no crossfade) only the "ON AIR" tile shows. The owner's playlist editor (existing `PlaylistEditor`, restyled) sits below the set for owners only.

Faded cover glow: the current song's thumbnail, blurred, about 20% opacity, masked into the top-left corner, behind the title. Hotlinked from `i.ytimg.com`, never stored.

### 4.3 Phone (under 1024px)

Pick: one column. The preview panel moves under the selected card (not a separate panel). Set: title, strip, buttons, then the two tiles stacked (each 240 by 200), then the setlist. The Hooks pill stays in the header.

### 4.4 Other pages

`/curated`, `/global`, `/playlists` use NAUX's song-lists look: big heading, two-column cards with name and count. `/playlists` keeps its two jobs (create and import by code) in that look. Loading is skeleton cards. Errors and empties are plain sentences inside a card, never HTTP text. `/forecast` keeps its scenery and Night look; only its header and buttons change. `not-found` and `error` in the same style.

## 5. The bar strip and heat data

**What the bars are.** One bar per slice of the song. Height is how often that slice is replayed (YouTube's "Most replayed"), normalised after ignoring the first 5% (the start is inflated), so the song's structure is visible: the chorus is tall. NAUX does the same.

**States per bar:** outside the hook window `rgba(255,255,255,.12)`; inside the window and not played `rgba(255,255,255,.7)`; inside and played accent. Hooks off or Play full: the whole bar set counts as the window. Flags are 3px accent lines at the window edges. The playhead is a 3px white line with a soft glow (an accent glow while dragging).

**Fallback.** When there is no heat (a DJ set over 15 minutes, no replay data, the request failed) the strip shows a quiet decorative pattern from a seeded hash of the video id, in the same states. It is `aria-hidden` and visually identical in structure. The code comment says it is decorative.

**Plumbing.** `/api/peak` already reads the 100 replay buckets and reduces them to `{start, end}`. It will also return `heat`: up to 100 numbers 0 to 1, two decimals. `lib/peak.ts` already has the normalised buckets. `lib/autoCue.ts` caches `heat` with the cue (same keys, same expiry). `useQueue` exposes `heat` for the current track next to `cue`. The strip prefetch rides the existing auto-pick prefetch (current plus next two). Hand-set cues still win for the window; heat still draws.

**Pure code (unit-tested, no DOM):** `toBars(heat, n)` resamples and normalises; `barStates(n, window, playhead, duration)` returns the class per bar; `seekFromPointer(x, width, duration)` maps a pointer to seconds; a seeded fallback generator.

**Seek.** Pointer down, move, up on the strip seeks to the pointer's time (absolute seconds in the video; the engine already clamps). Keyboard: the strip is `role="slider"` with `aria-valuenow`, `aria-valuetext` ("1:12 of 3:48"), Left and Right move 5 seconds, Home and End jump.

## 6. Architecture

Kept as is: `lib/deckEngine.ts`, `lib/useDecks.ts`, `lib/useQueue.ts`, `lib/autoCues.ts`, `lib/peak.ts`, `lib/playlists.ts`, `lib/store.ts`, the API routes, the DB schema (no migration).

**New components:** `SetScreen`, `BarStrip`, `PickScreen`, `RoomList`, `RoomCard`, `PreviewPanel`, `TopBar`, `CoverWash`, `Pill` (button), `SongLists` (card grid), `SetRow`.

**Restyled:** `Decks` tiles (same markup, new edge), `PlaylistEditor`, `HookEditor`, `HookSwitch` (becomes the Hooks pill), `Playlists`, `PlaylistIndex`, `States`, `Switch`, error and not-found.

**Removed:** `Stage`, `PlayerShell`, `NowPlaying`, `TrackList`, `Wave`, `Ambient`, `ThemeSwitch`, `Cover` (folded into `SetRow`), `lib/wave.ts` and its test, the day theme, Geist, the old tokens and `DESIGN.md` v2 (replaced by a short `DESIGN.md` of section 3).

**Routes:** `/` becomes the picker. New `app/room/[id]/page.tsx` for the built-in queue (`slow-rnb`). `/p/[code]`, `/curated`, `/global`, `/playlists`, `/forecast` stay.

**Per-track Play full.** `useQueue` gets `playFull` and `setPlayFull` for the current track. It removes the end of the effective cue for that track only (the start stays, so a playing track is not restarted). Reset when the track changes.

**Icons and manifest.** `lib/theme.ts` becomes ink `#070707` and accent `#C8FF00`; the mark is drawn lime on ink; `themeColor` is `#070707`.

## 7. YouTube rules and risk

- Both tiles are always visible, at least 200 by 200, nothing drawn over either, controls on, iframes never reparented (the swap is CSS grid placement only). All unchanged and re-checked.
- The wave over the live video is **gone**, so the overlay risk accepted on 2026-12-14 no longer applies to the UI. Overlapping playback (two decks), reading the replay graph from the watch page, and the hobby-project risk stay as accepted and documented in the README.
- Covers and the glow are hotlinked from `i.ytimg.com` and never stored.

## 8. Testing

- Unit (`node --test`): `toBars`, `barStates` (window, played, hooks off, Play full), `seekFromPointer` (edges, clamping), seeded fallback (deterministic, bounded), `/api/peak` response shape with `heat`, `autoCue` caching `heat`, `playFull` logic.
- Existing suite stays green (153 tests today).
- Gates: `tsc`, `eslint`, plain `next build`, contrast script.
- Real browser (the agents' Playwright and `chrome-headless-shell`): screenshots at 1440 by 900, 2383 by 1380, 390 by 844; iframe checks (both at least 200 by 200, no overlap with rows, buttons or each other, same node and parent after a swap, no reload); the strip seeks on drag; keyboard seek; no horizontal scroll.
- Not verifiable here and stated as such: real devices, screen readers, audibility, Safari and iOS.

## 9. Build plan outline

Four streams in separate worktrees off `feat/lokey-v2`, merged back in this order:
1. **Foundation:** tokens, fonts, `TopBar`, `Pill`, global CSS, removal of the old chrome and day theme, `lib/theme.ts`, icons, manifest, contrast script, short `DESIGN.md`.
2. **Set screen and heat:** `SetScreen`, `BarStrip`, `SetRow`, `CoverWash`, route `/room/[id]`, `/api/peak` plus `heat`, `autoCue`, `useQueue.heat` and `playFull`, the pure functions and tests, `/p/[code]` on `SetScreen`.
3. **Picker:** `PickScreen`, `RoomList`, `RoomCard`, `PreviewPanel`, the lazy preview fetches, the hooks footer.
4. **Other pages:** `Playlists`, `PlaylistIndex`, `/curated`, `/global`, `/forecast` chrome, errors, loading, `Decks`, editors, README.

## 10. Open questions for the owner

1. **Accent colour.** Lime to match NAUX, or Lokey's old amber? One variable; default is lime.
2. **Name the built-in room.** "Slow R&B" is a working name for the existing queue ("Slow R&B, sessions & sets").
3. **Curated, Global and Yours go to an index page after Play.** Acceptable, or should Play start the first playlist straight away?
