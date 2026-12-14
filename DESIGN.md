# Design System: Lokey, "Setlist" v2

Version 2.0 · 2026-12-14 · Derived from Oraiv's "Scorebook" (`clients/oraiv/design-system/DESIGN.md`) by Corsw, in the section structure of the Stitch design-taste skill

Lokey is a listening room for slow R&B: one rotation of DJ sessions, radio sets and late-night singles, plus Forecast (pick the weather, it gets scored in lofi) and shareable playlists made from pasted links. This file is the single source of truth for every screen. Section 11 holds the tokens as Tailwind v4 CSS, and `app/globals.css` uses them verbatim.

**What v2 fixes.** v1 read as clunky: a giant italic headline eating half the screen, 48 px inputs with a heavy double focus ring, tall rows, big paddings, a huge drawing in the empty state, a heavy "now playing" slab. v2 takes the feel of Oraiv's app screens instead: compact, number-forward, mono timecodes, hairlines not boxes, small precise chips, calm surfaces. Page titles are 24 px Geist. (v2.1 polish: an ambient wash behind the stage, covers on the now-playing block and the queue, a 72 px dock, a framed stage, a calmer wave, and Archivo retired.)

**Two accents, on purpose.** The Stitch skill says "maximum 1 accent colour". Lokey deliberately goes past that, at the owner's request: **Cue Amber** is primary (actions, attention) and **Pitch Green** is secondary (playback state and data), the pairing Oraiv itself used (lime accent plus Pitch Green status). The rules in §2 keep it disciplined: green is never a button, amber is never a state, one amber fill per view, and the two fills never touch.

---

## 1. Visual Theme & Atmosphere

**A well-run booth.** Plain zinc surfaces, small precise type, hairlines instead of boxes, and numbers that stay put. Calm until something is playing; then a green glyph, a green row in the queue and a thin line across the picture say so.

**Taste dials:** Density **6** "Daily App Balanced" (dock and rows are compact), Variance **5** (the shell is asymmetric: picture left, queue right; form pages are left-aligned two-column), Motion **5** "Fluid CSS" (press, hover, one decorative wave, one EQ glyph).

- **Compact, number-forward.** Every timecode, duration, count, track number and share code is Geist Mono, tabular, so nothing jitters while the clock runs.
- **Hairlines, not boxes.** Lists are rows with a hairline on top. A card exists only where grouping is real (the "Saved" note after creating a playlist).
- **Green means playing, amber means do.** Pitch Green marks what is playing and what is data (the now-playing row, the seek fill, the hook window, the leading wave line, Public). Cue Amber marks what you can press and what needs attention (the one primary, the focus ring, warnings).
- **The screen is the player.** On the home page and a playlist the YouTube player fills the stage between a solid header and a solid dock, fitted by contain so YouTube's own controls are never cropped. The only thing laid over it is the decorative wave, in a middle band, and only while a track plays (§8).
- **The stage has an ambient wash.** Contain-fitting leaves bare bands above and below the video. They are filled from the track itself: a still, heavily blurred copy of its own thumbnail, behind the player (never over it), edge-faded into the canvas colour, quieter in Day (§8, Exceptions).
- **The footage is a feature, not wallpaper.** Weather video lives on `/forecast` only.
- **Two lighting conditions**, built from the same semantic tokens:
  - **Night (dark)** is the default: evenings, headphones, lights down.
  - **Day (light)** for the commute and the window seat.
  - The app follows the system; a System / Night / Day segmented control (in the dock from `lg`, in the footer below it) overrides it. `/forecast` is always Night, because its text sits on footage.

---

## 2. Color Palette & Roles

Neutrals are the **Zinc** family only. Never mix in Slate or Gray. Never pure black `#000000`. Saturation of every accent stays under 80 %. Components use **semantic tokens only**, never palette names or hex values. `scripts/check-contrast.py` verifies every pair below.

### Night (dark, default)

- **Night Stage** (#09090B) `canvas`: page canvas
- **Booth Surface** (#141417) `surface`: dock, bars, cards
- **Raised Overlay** (#1F1F23) `overlay`: sheets, menus, toasts (none built yet)
- **Pit Well** (#0E0E11) `well`: input fills, the player's loading state, segmented track, row hover
- **Hairline** (#27272A) `hairline`: row separators, bar edges, the unplayed track
- **Control Edge** (#71717A) `control`: input and secondary-button borders (3:1 on every surface)
- **Chalk White** (#FAFAFA) `ink-1`: primary text
- **Steel** (#A1A1AA) `ink-2`: secondary text, artists
- **Ash** (#8A8A93) `ink-3`: timecodes, counts, captions (4.5:1)
- **Disabled Ink** (#52525B) `ink-disabled`: disabled labels only

### Day (light)

- **Chalk Canvas** #FAFAFA · **Paper Surface** #FFFFFF · **Paper Overlay** #FFFFFF plus Shadow 2 · **Pit Well** #F4F4F5 · **Hairline** #E4E4E7 · **Control Edge** #86868F
- **Studio Ink** #18181B `ink-1` · **Steel** #52525B `ink-2` · **Ash** #6B6B74 `ink-3` · **Disabled Ink** #A1A1AA

### Primary: Cue Amber (actions and attention)

A warm stage light: hue 36°, saturation 77 %, no gradient, no glow.

- **Cue Amber** (#E6A23C) `accent`: the one primary fill, with **On-Amber Ink** (#09090B) `on-accent` (9.1:1). Same value in both themes. In Day the fill carries a 1 px inner edge (`accent-edge`) so it holds on white.
- **Brass** (#8A5A14) `accent-strong`: amber text, icons and marks in Day (5.4:1 on every surface). In Night `accent-strong` is Cue Amber itself (7.5:1).
- **Cue Wash** (#FCF2DF Day, #241B0C Night) `accent-wash`: a warning row. Ink-1, Steel and Ash hold 4.5:1 on it.
- **Focus ring** `focus`: Cue Amber in Night (7.5:1), Brass in Day (5.2:1 on every surface and wash). One 2 px outline, 1 px off the element. Nothing else.

### Secondary: Pitch Green (playback state and data)

Taken from Oraiv's Pitch Green and tuned to sit beside amber without going muddy (Oraiv's lime would turn yellow-green next to it): hue 150°, saturation 43 %.

- **Pitch Green** (#4CB782) `secondary`: a fill, with **On-Green Ink** (#09090B) `on-secondary` (8.0:1). The leading wave line, the "on" track of a switch. Same value in both themes.
- **Forest** (#1B7347 Day, #4CB782 Night) `secondary-strong`: green text, icons and marks: the now-playing bar, tag and EQ glyph, the seek fill, the hook window, the Public chip, the saved check, a selected chip. 5.3:1 on every Day surface, 6.6:1 on Night.
- **Green Wash** (#E7F4EC Day, #0F2419 Night) `secondary-wash`: the current queue row, the Public and hook chips, a selected chip. Ink-1 15.6:1, Steel 6.4:1, Ash 4.7:1, Forest 5.2:1 or better.

### Roles

| Green (secondary) | Amber (primary) |
|---|---|
| Now-playing bar, tag and EQ glyph | The one primary button per view (Play, Create) |
| Current row in the queue (wash plus 3 px bar) | Focus ring |
| Seek and progress fill | The single accent arc in a groove drawing |
| Hook window on the hook strip, the hook chip | Warnings (a track that will not embed) |
| The leading wave line | The amber hook line in the wave, only when the track has a hook window |
| Public chip, "Saved" check, selected chip | Selected-tab underline (no tabs yet) |
| The "on" side of a switch | |

**Rules.**
- **Never two filled amber elements in a view.** Never an amber fill and a green fill touching.
- Green is never a button and amber is never a state.
- Neutral states stay neutral: **Paused** is a pause mark in Ash, **Up next** is an overline in Ash, **Private** is a neutral outline, **Unavailable** is a dashed outline in Steel. No colour for them.
- In Day, the fills (amber 2.1:1, green 2.4:1 on the page) are never the only signal: the ink label, the edge or a Forest border carries them. Text, lines and icons on a light surface use Brass or Forest, never the fill colours.

### Status

Success is the green family (Forest text, a check). **Danger** (#C42B30 Day, #E5868A Night) is text or an outline with an alert icon, never a fill on a plain action. There is no Live or Paused status in Lokey.

### Opacity and scrims

Three opacity steps only: 8 %, 16 %, 64 %. One scrim (`scrim`, rgba(9,9,11,0.64)) for a future sheet, and the dark under-stroke of the wave. **Scenery exception:** the Forecast footage keeps a bottom-weighted fade from the Night canvas (40 to 88 %) under its text; it lives in `components/Backdrop.tsx`, `lib/backdrops.ts` and the `[data-bg]` rules at the end of `globals.css`, and is the only gradient in the app.

---

## 3. Typography Rules

- **Sans: Geist** (variable, SIL OFL, from the `geist` package), weights 400, 500, 600. **Page titles are Geist 600 at 24 px**, tracked -0.02em. Hierarchy comes from weight and colour, not size. The wordmark "Lokey" is Geist 600, sentence case.
- **Mono: Geist Mono**, tabular (`num`), for every timecode, duration, count, track number and share code.
- **Geist only.** Archivo italic carried the "Now playing" tag in v2. The tag is now a state glyph (the words live in its label) and "Up next" is a plain overline, so Archivo is retired and no longer loaded. Page titles are Geist 600 at 24 px, the wordmark Geist 600 at 17 px.
- **Banned:** Inter, any serif, Geist at weight 800 or 900, all-caps paragraphs, text under 12 px, centred hero lines, headline type over 28 px inside the app.

| Role | Class | Size / line | Weight | Use |
|---|---|---|---|---|
| Title | `text-title` | 24 / 1.2 | 600, -0.02em | The page's h1 |
| Heading | `text-heading` | 16 / 1.35 | 600 | Wordmark, section headings ("New playlist", "Yours") |
| Body | `text-body` | 15 / 1.5 | 400 | Running text; max 65ch |
| Body small | `text-body-sm` | 14 / 1.4 | 500 for titles | Row titles, helper text, subtitles |
| Label | `text-label` | 13 / 1.25 | 500 | Buttons, chips, links, theme control |
| Caption | `text-caption` | 12 / 1.35 | 500 | Artists, timecodes, counts, fine print. **12 px is the floor** |
| Overline | `text-overline` + `uppercase` | 12 / 1.2 | 600, +0.06em | A data label, 3 words at most |
| Code | `text-code` | 20 / 1.2 | mono 500 | The share code |
| Display | `text-display` | clamp(36, 5vw, 56) | 600 | Reserved for marketing; not used in the app |

Inputs are 16 px on every device (no iOS zoom on focus).

---

## 4. Component Stylings

Every interactive component ships default, hover, pressed, focus-visible, disabled and loading, in both themes. **Targets are 44 px to the finger, drawn smaller to the eye** (a pseudo-element pads the hit area), so the screen can be dense without being hard to hit.

- **Buttons** (`btn`): 8 px radius, flat, no shadow, no glow. 40 px tall to the eye (small 32), 13 px label. Pressed: scale 0.98 and 1 px down, 120 ms. Exactly **one primary per view**.
  - **Primary** (`btn-primary`): Cue Amber fill, On-Amber ink, weight 600. Play on the player pages, Create on `/playlists`.
  - **Secondary** (`btn-secondary`): surface fill, 1 px Control Edge, ink-1. Add, Import, Copy, Save changes, Try again.
  - **Ghost** (`btn-ghost`): no fill, hover shows Pit Well. Previous, next, remove, Open.
  - **Icon-only** (`btn-icon`, 40 px or 32 px small): 16 to 18 px icon, **always** an `aria-label`, and a `title` on the transport.
  - **Loading:** the label stays, a 2 px bar breathes along the bottom (`aria-busy`). **No spinners.**
- **Fields** (`field`): 44 px tall, Pit Well fill, 1 px Control Edge border, **8 px radius**, 16 px text, no shadow. Label above (or an `aria-label` where a heading names it), helper text in Ash, error text below in Danger with an alert icon in a polite live region. Focus is the global single outline, nothing more. No floating labels; placeholders are examples ("ABCDE12345").
- **Chips** (`chip`, `aria-pressed`): pill, 28 px to the eye, 13 px label, mono counts where they help ("All 24"). Selected: Green Wash fill, Forest border and text. Used for the four Forecast weather rooms.
- **Badges** (`badge`): a label, not a control. 22 px, pill, 12 px. Neutral outline by default; **green** (`badge-green`) for Public and the hook window ("Hook 1:12–1:52", mono); **dashed** for a track that is gone. Counts are mono ("32 tracks").
- **Switch** (`Switch`): for a setting that takes effect at once ("Show in Global"). A native `role="switch"` checkbox, 36 × 20 px track; the whole row is the 44 px label with a one-line helper under it. Off: Pit Well track, Control Edge border, Steel thumb. **On: Pitch Green track, a Forest edge and an On-Green thumb.**
- **Segmented control** (`ThemeSwitch`): for 2 or 3 options only. Pit Well track, surface thumb, native radios so arrow keys work, 28 px to the eye. The one instance is **System / Night / Day**.
- **Navigation:** the top bar is solid, **48 px** including its hairline: mark and wordmark left (a playlist's name follows as the h1 after a hairline), links right (13 px Steel, a mono clock before them from `lg`). Skip link first; every page has `<main id="main">`. No bottom bar, no drawer.
- **Queue rows and playlist rows:** see §8.
- **Cards** only where grouping is real: the "Saved" note after creating a playlist (surface, 12 px radius, hairline edge, Shadow 1 in Day).
- **Loading:** skeletons (`Skeleton`) match the final layout at the real row height (56 px rows, the 16:9 player, the wave strip), breathe once per 1.6 s, static under reduced motion. No spinners.
- **Empty:** a 96 px groove glyph, one line about what will appear, one action. Left-aligned. "Playlists you make or import show up here." with a Paste a link button.
- **Error:** inline, where the content would be: an alert icon in Danger, plain words, a Try again button. Never HTTP text, never library text ("Failed to fetch"): `plainError()` tidies our own messages and replaces everything else. **A failed load never renders as an empty state** (a missing database on `/curated` and `/global` is an error).
- **Overlays:** none built. If one is added: sheet 20 px top radius, Night Scrim, focus trap, Esc closes; **never over the player** (§8). No `alert()`, no `confirm()`.

---

## 5. Layout Principles

- **Grid first**, CSS Grid, never `calc()` percentage hacks (the one exception is the stage width, which has to equal the height that keeps the player 16:9).
- **The listening shell** (`PlayerShell`, the home page and a playlist):
  - **From `lg` (1024 px)** the page is exactly `100dvh`, three rows: header **48 px**, stage (the rest), dock **72 px**. Header and dock are solid bars with a hairline, so nothing sits over YouTube's own title bar or controls.
  - **Two decks, one rule.** There are two YouTube players (the live one, and the next track warming up behind it), and **both are always on screen**. They are direct children of `<main>`, always deck 0 then deck 1, and **never re-parented**: moving an iframe reloads it. Which one is live changes only the classes on it (grid area, width, the wave), so a swap is pure CSS. In single mode (iPhone, iPad) only deck 0 renders and the layout is the one-player layout.
  - **Stage (the live deck):** the real player, 16:9, centred, fitted by **contain**: `width: min(100%, (100dvh - 152px) * 16/9)` with a 16 px gutter, so it is as large as the height allows. **The frame:** 12 px radius and a 1 px hairline border (a border, not a shadow); no glow. The bare bands contain-fitting leaves are the ambient wash (§8). Never cropped, sized with CSS only. The wave lives inside the live deck's box, so it only ever draws over the live player.
  - **The idle deck:** from `xl` it fills the rail's reserved top slot: a 32 px header row ("Up next" overline, then the title on one line in Geist 13 px Steel, truncated) with a hairline under it, the player 300 px wide and 200 tall, and a hairline under that, 233 px in all inside a 240 px slot, over the rail's empty padding. Below `xl` the same header row sits above the 240 px tile. From `lg` to `xl` it is its own row between the dock and the queue, left-aligned, 240 px wide and at least 200 tall. Below `lg` it follows the dock, 240 wide. Never under 200 × 200, nothing drawn over it, controls on.
  - **Dock:** left, the now-playing bug; centre, previous, play, next, then the seek bar with a mono time either side; right, the **Hooks chip** (only when some track has a hook) and the theme control. Below `lg` the Hooks chip has a row of its own.
  - **From `xl` (1280 px)** a 300 px queue rail sits beside the stage, scrolling inside itself, with the idle deck above its list. Between `lg` and `xl` the queue sits below the idle deck.
  - **Below `lg`** it stacks: header, the live video (full width, 219 px tall at 390 px) with the wave in its own 96 px strip, the dock (cover and title block, one row of controls and seek, the Hooks chip), the idle deck, the queue, then a footer carrying the theme control.
  - **A playlist** uses the same shell. The owner's editor sits **below the player**: below the fold on desktop, after the queue on a phone. It renders nothing for anyone without the edit token.
- **Form and list pages** (`/playlists`, `/curated`, `/global`, 404): a **960 px column, left-aligned** flush with the wordmark, never a lone centred column. `/playlists` is two columns from `lg` (a 420 px form beside Yours); one column below `md`.
- **Density numbers:** header 48 · dock 72 · queue and list rows 56 · fields 44 · buttons 40 (small 32) · chips 28 · badges 22 · section gap 24 to 32 · page padding 16 (24 from `sm`).
- **Spacing scale (4 px base):** 4, 8, 12, 16, 20, 24, 32, 40, 48. Lay out with `gap`.
- **Radius scale:** **8 px controls, 12 px cards, 20 px sheets**, pill for chips and badges. Nothing else (the theme resets `--radius-*`).
- **Elevation:** Day: Shadow 1 on cards. Night: none; depth is the surface step plus a hairline. No glows.
- **Layers:** base 0, sticky 10, nav 20, overlay 30, modal 40, toast 50, **player 110, wave 111**.
- **No overlapping elements.** The only layered pairs are the seek bar's drawn track under its own range input, a switch's thumb on its track, and the wave over the video from `lg` (§8, Exceptions). Full-height pages use `min-h-dvh`, never `100vh`.

### Responsive rules

- Below 768 px every multi-column layout is one column, and **the page never scrolls horizontally**.
- Touch: 44 px minimum, 8 px between adjacent targets. Body 15 px, inputs 16 px.
- The player is 16:9 with a 200 px minimum height at every size. Usable at 320 px and 200 % zoom.

---

## 6. Motion & Interaction

- **Durations:** 120 ms (press, hover), 200 ms (small enters), 320 ms (page-level). **Easing:** `cubic-bezier(0.2, 0, 0, 1)`, exit `cubic-bezier(0.4, 0, 1, 1)`, authored `cubic-bezier(0.16, 1, 0.3, 1)`. Never linear.
- **Press:** scale 0.98 and 1 px down, one value everywhere.
- **Lists:** on first load only, list rows fade up 8 px, staggered 30 ms, capped at 8 rows. Re-renders never re-animate.
- **The perpetual loops** are exactly three, each tied to something happening: the **EQ glyph** while a track plays (three bars, 700 to 1100 ms), the **decorative wave** while a track plays (30 fps, over the video only while playing, §8), and the **2 px loading bar** on a busy button or a skeleton (1.6 s). Nothing moves by itself otherwise.
- **Reduced motion:** the EQ holds a fixed shape, the wave over the video is off (the phone strip keeps a still resting line), no stagger, no breathe, no smooth scroll, and the Forecast video becomes its gradient base.
- **Forecast:** its chrome fades out after 4 s of stillness while a track plays (1 s); any input brings it back. The player is never part of that fade.
- **Performance:** animate `transform` and `opacity`. No blur animations, no animation libraries. The wave is the one small canvas.

---

## 7. Anti-Patterns (Banned)

- **Clunk:** headline type over 28 px in the app; a hero line on any page; inputs taller than 44 px; a double focus ring; rows over 56 px; section gaps of 64 px or more; empty-state drawings over 120 px; a filled "now playing" slab.
- **The retired v1 look:** serif display faces, video or gradient backdrops outside `/forecast`, the grain overlay, scrims and glass panels, 10 px mono capitals as a label style, the emerald status dot, drop shadows on the player.
- **Colour:** purple; neon or outer glows; gradients (the Forecast fade excepted); pure black; raw palette classes or arbitrary colour values in components; **two filled amber elements in a view; an amber fill touching a green fill; green used as a button; amber used as a state.**
- **Type:** no Inter, no weight 900, no Archivo, no italic capitals.
- **Layout:** no per-row buttons inside a clickable row (the playlist row's copy button is a sibling, not nested); one primary per view; no overlap except the wave; no horizontal scroll on mobile; nothing drawn over the YouTube player except the wave.
- **Feedback:** no circular spinners, no `alert()` or `confirm()`, no empty state shown for an error, no HTTP or library text on screen.
- **Fake signals:** no waveform that claims to be the audio, no invented counts, dates or listeners, no placeholder names. A count, a Public chip or a hook window appears only when the data has it.
- **Filler:** no emoji as UI, no "Scroll to explore", no bouncing chevrons, no custom cursors, no AI clichés ("Elevate", "Seamless", "Unleash", "Next-gen").

---

## 8. Music Patterns, folded in from Oraiv

| Oraiv Scorebook | Lokey equivalent |
|---|---|
| Scorebug | Now-playing bug |
| Live ticker | None (a queue, not a ticker) |
| Match card | Playlist row, with the card's anatomy |
| Standings rows | Queue rows |
| Filter chips with mono counts | Chips and badges with mono counts |
| Segmented control | System / Night / Day |
| Status badges | A state glyph (Now playing green EQ, Paused pause mark), Up next overline, Unavailable, Hook chip |
| Point strip | Hook strip |
| Court lines | Groove lines |
| Share card | A future Open Graph image |

### Now-playing block (the scorebug)

One row of the room, in the dock and again, stacked, on a phone. **No fill, no box.**

1. A **cover**: the track's thumbnail (`mqdefault`, the clean 16:9 one), centre-cropped to a square, **48 px in the dock** (40 px on a phone), 8 px radius, a 1 px hairline edge. Hotlinked from i.ytimg.com, never stored.
2. Beside it, two lines. The **title** (Geist 500, 15 px, one line, truncated) with a **state glyph** before it: the EQ in Forest while playing, a pause mark in Ash when stopped. The glyph is the whole state; its label carries the words ("Now playing", "Paused", "Ready to play") for screen readers. There is no visible tag: v2's said "Up next" about a track that was already loaded.
3. Under it, the **artist** (Steel, 13 px) and, inline in the same row, the **hook chip** when the track has a hook window: a green wash badge with the window in mono ("Hook 1:12–1:52") and a small mono **auto** tag when the auto-pick found it. A short queue message ("That one won't embed. Skipping.") replaces this row in Brass with an alert icon for a few seconds, and is announced to screen readers.
4. A mono **timecode** `1:12 / 3:48` at the right of the title row on a phone; in the dock it gives way to the seek bar's own times.

### Queue rows (standings)

**56 px**, a hairline on top of each row. A small mono index (**right-aligned** in a fixed 20 px column), a **40 px cover** (lazy, 8 px radius, hairline edge), then the title (Geist 500) over the artist (Steel). **The whole row is the button**, with nothing inside it: click plays it, and the current row toggles. The current row is Green Wash with a 3 px Forest bar and the EQ glyph in place of its number. The list scrolls inside itself from `xl` and keeps the current row in view without moving the page (`TrackList`).

### Playlist rows (the match card, as a row)

A dense row, not a grid of equal cards. The whole row is the link. Left: the title (Geist 500) over a one-line caption of the first few artists, from the real tracks. Right: a **Public** chip (green, Globe icon) when it is listed, and a mono **"12 tracks"** badge. A date is not shown: the data has none. In **Yours** the second line is the mono code, the right side adds a **Private** chip when it is not listed, and a ghost copy button sits beside the row (a sibling of the link, not inside it).

### Seek bar and hook strip

- **Seek bar:** a native range input (44 px hit area, keyboard, `aria-valuetext` "1:12 of 3:48") over a drawn 4 px track. Unplayed: Hairline. Played: **Forest**. Thumb: ink-1, 14 px, the focus ring on the thumb.
- **Hook strip** (`HookStrip`, the point strip): a 6 px track with the hook window in Forest and mono timecodes under it (window left, length right). A picture of data, so it carries `role="img"` and "Hook 1:12 to 1:52 of 3:48". **Real window data only**, and no waveform. `Seek` takes an optional `hook`; below `lg` the strip sits under the bar, from `lg` the chip stands in.

### Hooks (the point strip's data, and where it is edited)

- **Hooks chip** (`HookSwitch`): a filter chip labelled "Hooks", `aria-pressed`, 28 px to the eye and 44 px to the finger, in the dock beside the theme control. **On is green** (a check, Green Wash, Forest text): it is playback state. Off is the neutral chip. It renders only when some track in the list has a hook, so rooms without hooks never show it.
- **Hook chip and strip:** the dock's bug carries a green badge "Hook 1:12–1:52" in mono, and below `lg` the strip under the seek bar shows the window inside the whole track. A hook found by the auto-pick (not set by a person) adds a small mono **auto** tag next to both. With hooks on, the seek bar *is* the hook (its length is the window), so the strip is shown only with hooks off.
- **Hook editor** (`HookEditor`, in the owner's playlist editor, one per track row): collapsed it is a small chip-like row, a **green wash chip "Hook 1:12 to 1:52" in mono** when a window is set and a neutral "Full song" outline when not. Open, it has two `field` inputs (44 px, 16 px text, mono: Start and End), `btn-secondary btn-sm` for "Set start to now" and "Set end to now" (only when that track is the one playing), a ghost Clear, and an inline Danger message with an alert icon when the times do not make a window ("End has to come after start."). Nothing reaches the playlist until both boxes are valid.

### Groove lines (the court lines)

Concentric record-groove arcs, six semicircles, 1.25 px strokes that stay 1.25 px at any size, in Control Edge, with **one amber arc, the hook**. **Only a small glyph (96 px) in empty states, and in share and Open Graph images. Never a giant drawing, never behind text, never wallpaper.**

### The centre wave (decorative)

A thin horizontal line that moves while a track plays (`Wave`, `lib/wave.ts`).

- **It is decorative, and the code and this file say so.** The YouTube player is a cross-origin iframe: the page **cannot read the song's audio**. The wave is driven only by play/pause and by a per-track seed from the video id, so each song looks different and the same song always looks the same. It carries no data and is `aria-hidden`.
- **Lines:** **1.5 px** strokes, each over a 3 px dark under-stroke (`scrim`) so it reads on any footage, and a slight translucency over the video so faces and text stay readable: two soft ink lines, **the leading Pitch Green line**, and **one amber line only when the current track has a hook window**. Colours come from a `.dark` scope, so they are the Night tokens whatever the page theme.
- **Where:** from `lg`, over the video, in the **middle band only**: the top 17 % and bottom 27 % stay clear, where YouTube draws its title bar and controls. `pointer-events: none`. Below `lg` it gets its own 96 px strip under the video, on a Night canvas.
- **Over the video it exists only while playing.** On pause it fades out (opacity) and **nothing is drawn**: a flat line across a paused picture reads as a glitch. Under reduced motion it stays off. In the phone strip, where nothing is underneath, it keeps a calm resting line when paused and under reduced motion.
- **Motion:** the height eases to 0 on pause and back on play, 0.35 s. 30 fps cap, device pixel ratio capped at 2. The loop **stops** when nothing plays and when the tab is hidden.
- **`intensity`** (0 to 1, default 1) scales the height, for a future replay heatmap; nothing passes it today. `waveAt(x, t, seed, amp)` is pure and bounded in [-1, 1], flat at 0 (`lib/wave.test.ts`).

### The ambient wash

The stage cell around the contain-fitted player is not left flat black. `Ambient` fills it with a **still, heavily blurred, slightly scaled copy of the current track's own thumbnail** (`hqdefault`, hotlinked from i.ytimg.com, loaded eagerly for the current track, `alt=""`), at about 45 % opacity in Night and 30 % in Day, edge-faded into the canvas colour with a mask and clipped to the stage cell. It sits **behind** the player (an earlier sibling in the same grid cell, under the player's z-110), never over it, and the player has no glow. When the track changes the new picture fades in over the old by **opacity only, 320 ms**. Static: no blur animation. Desktop only; on a phone the video fills the width and there is nothing to wash.

### Player compliance (non-negotiable)

The README's "Playback compliance" governs. The player is **always visible** on a page that plays, at least 200 × 200 px at every size, with its controls enabled, fitted by contain and never cropped. **Nothing is drawn over it except the wave.** The header and dock are solid bars above and below it, not overlays. It sits at `z-110` (the wave at 111), so an overlay added later cannot cover it; that also rules out a modal scrim on a player page.

### Exceptions to the rules carried over from Scorebook

Scorebook says "no fake waveforms", "no background wave canvases", "no blurred backgrounds" and "the only perpetual loop is the live dot". The listening shell breaks four of them, once, and only here:

1. **One decorative wave.** It is the one authored perpetual loop besides the EQ glyph. It is **decorative** (it cannot hear the song), capped at 30 fps, and **off when paused (it fades out and nothing is drawn), hidden, or under reduced motion**. A small canvas in the middle band of the stage, not a background.
2. **One thing over the player.** The wave is an overlay in front of the embedded player, which YouTube's Required Minimum Functionality discourages. **The owner accepted this risk on 2026-12-14** (a hobby project), alongside the planned crossfade and replay-heatmap reading. It is recorded in the README. To remove it, give `Wave` in `PlayerShell` its strip classes (`h-24 bg-canvas`) at every size.
3. **No waveform on the hook strip.** That rule stands; the wave is not data.
4. **An ambient wash.** The stage has a blurred picture behind the player, which "no blur", "no gradient" and "no backdrops outside `/forecast`" would otherwise forbid. It is **static**, comes from **the track's own thumbnail**, sits **behind** the player, never over it, fades into the canvas at its edges (a mask), and is quieter in Day. It is scenery for the empty bands, not decoration of the page, and it never reaches the rail, the dock or any other page.

### Forecast scenery

`/forecast` keeps footage (video and a gradient base) because picking the weather and watching it is the product. It renders inside a `.dark` scope, so Night tokens apply whatever the theme, and its chrome uses the same tokens as every other page. Chips are used for the four weather rooms because there are more than three options.

---

## 9. Iconography

Lucide (`lucide-react`), named imports only. Round caps and joins. **16 px at 1.75 stroke** in rows and chips, **18 px at 1.5** in transport buttons (Play and Pause also filled with `currentColor`), **12 to 14 px** inside badges and links. Icon colour follows text colour; Forest for the playing mark and a saved check, Danger for errors, Brass for warnings. Icon-only buttons carry an `aria-label`; decorative icons `aria-hidden`.

---

## 10. Brand & Content Rules

- **Mark: the door ajar.** A tall panel split by a narrow gap, the thin edge of the door swung past it. Two filled shapes, **single colour** (`currentColor`), 18 px in the header. **Wordmark:** "Lokey", Geist 600, sentence case.
- **Generated icons** (`app/icon.tsx`, `app/apple-icon.tsx`, `app/icons/[size]`): a Night canvas tile with the mark in Chalk White, inside the middle 80 %. Literals live in `lib/theme.ts` (icons and the manifest cannot read CSS variables); `scripts/check-contrast.py` fails if they drift.
- **PWA:** `theme_color` and `background_color` are the Night canvas #09090B. The browser `theme-color` meta follows the lighting, and the inline script keeps it in step.
- **Voice:** plain, direct, sentence case. Short sentences, active verbs. Keep Lokey's own lines: "Nothing here yet. The first curated room is on its way." "That one won't embed. Skipping." "YouTube or Spotify links · get a code · send it on". Timecodes `m:ss` through `fmt`, `–:––` when unknown; counts "12 tracks". Errors say what happened and what to do, with no codes. **Code errors are exact:** "That doesn't look like a code. Codes are 10 letters and digits, without I, L, O or U." for malformed input, "No playlist with that code." for a lookup that finds nothing.

---

## 11. Tokens (Tailwind CSS v4)

Pasted verbatim from `app/globals.css`. `@theme` with `--color-*: initial` and `--radius-*: initial` removes the default palette and radius scale, so `zinc-500`, `black` and `rounded-xl` stop compiling. Components can then use only the semantic names (`bg-surface`, `text-ink-2`, `border-control`, `bg-accent text-on-accent`, `bg-secondary-wash text-secondary-strong`, `outline-focus`, `rounded-control`).

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

:root {
  --canvas: #FAFAFA;
  --surface: #FFFFFF;
  --overlay: #FFFFFF;
  --well: #F4F4F5;
  --hairline: #E4E4E7;
  --control: #86868F;
  --ink-1: #18181B;
  --ink-2: #52525B;
  --ink-3: #6B6B74;
  --ink-disabled: #A1A1AA;
  --accent: #E6A23C;
  --on-accent: #09090B;
  --accent-strong: #8A5A14;
  --accent-wash: #FCF2DF;
  --secondary: #4CB782;
  --on-secondary: #09090B;
  --secondary-strong: #1B7347;
  --secondary-wash: #E7F4EC;
  --focus: #8A5A14;
  --danger: #C42B30;
  --scrim: rgba(9, 9, 11, 0.64);
  --accent-edge: inset 0 0 0 1px rgba(9, 9, 11, 0.16);
  --shadow-1: 0 1px 2px rgba(24, 24, 27, 0.06);
  --shadow-2: 0 12px 32px -12px rgba(24, 24, 27, 0.18);
}

.dark {
  --canvas: #09090B;
  --surface: #141417;
  --overlay: #1F1F23;
  --well: #0E0E11;
  --hairline: #27272A;
  --control: #71717A;
  --ink-1: #FAFAFA;
  --ink-2: #A1A1AA;
  --ink-3: #8A8A93;
  --ink-disabled: #52525B;
  --accent: #E6A23C;
  --on-accent: #09090B;
  --accent-strong: #E6A23C;
  --accent-wash: #241B0C;
  --secondary: #4CB782;
  --on-secondary: #09090B;
  --secondary-strong: #4CB782;
  --secondary-wash: #0F2419;
  --focus: #E6A23C;
  --danger: #E5868A;
  --scrim: rgba(9, 9, 11, 0.64);
  --accent-edge: none;
  --shadow-1: none;
  --shadow-2: none;
}

@theme {
  --color-*: initial;
  --radius-*: initial;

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

  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
}

@theme inline {
  --font-sans: var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, monospace;
  --font-display: var(--font-archivo), var(--font-geist-sans), ui-sans-serif, sans-serif;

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
  --color-accent: var(--accent);
  --color-on-accent: var(--on-accent);
  --color-accent-strong: var(--accent-strong);
  --color-accent-wash: var(--accent-wash);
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
```

The component layer after the tokens in `globals.css` (`btn`, `field`, `chip`, `badge`, `navlink`, `num`, `.eq`, `.seek`, `.skeleton`, `rise`, the reduced-motion rule) is not part of the token contract.

**Engineering rules:**
- **Dark mode is class-based.** The server renders `<html class="dark">`; an inline script in `layout.tsx` runs before first paint, removes the class when the saved choice is Day (or there is none and the system asks for light), follows the system live and updates `theme-color`. `ThemeSwitch` stores the choice under `lokey:theme` and fires `lokey-theme`.
- **No raw colour in components.** From the repo root this finds nothing outside the sanctioned files (`globals.css`, `lib/theme.ts`, the scenery rules, a track title containing "#611"):
  `grep -rnE '#[0-9A-Fa-f]{3,8}\b|rgba?\(|\b(zinc|slate|gray|neutral|stone|red|amber|emerald|green|white|black)-[0-9]|\b(bg|text|border|ring|from|via|to)-(white|black)\b' app components lib --include='*.ts' --include='*.tsx'`
- **Numbers** go through `fmt` and the `num` utility. **Icons** are imported by name.
- **Verification:** `python3 scripts/check-contrast.py` re-verifies every pair (text on all four surfaces and on both washes at 4.5:1, both fills with their ink at 4.5:1, Control Edge, focus ring and data marks at 3:1, accent saturation under 80 %), that this file and `globals.css` carry identical token blocks, and that `lib/theme.ts` matches the Night tokens.

Not built: an offline banner, an Open Graph image, toasts and sheets.
