# Design System: Lokey, "Setlist"

Version 1.0 · 2026-12-14 · Derived from Oraiv's "Scorebook" (`clients/oraiv/design-system/DESIGN.md`) by Corsw

Lokey is a listening room for slow R&B: one rotation of DJ sessions, radio sets and late-night singles, plus Forecast (pick the weather, it gets scored in lofi) and shareable playlists made from pasted links. This file is the single source of truth for every screen. Section 11 holds the tokens as Tailwind v4 CSS, and `app/globals.css` uses them verbatim.

Scorebook was made for a sports app. Setlist keeps its bones (zinc neutrals, semantic tokens only, surface steps, hairline plus control edge, ink-1/2/3, Geist plus Geist Mono plus Archivo italic for the big calls, 10/16/24 radius, one primary per view, rows not cards for dense lists, two lighting conditions that follow the system) and swaps the content: a warm stage-light accent, groove lines instead of court lines, a hook strip instead of a scorecard, a now-playing bug instead of a scorebug.

**Brand decision.** The door-ajar mark stays, in one colour. The old look is retired: the serif wordmark, the video and gradient backdrops behind every page, the grain overlay, the glass panels, the 10 px mono capitals everywhere and the emerald status dot. Recognition now comes from the mark, one accent (Cue Amber) and precise tabular timecodes.

---

## 1. Visual Theme & Atmosphere

**A setlist taped to the booth wall.** Plain zinc pages, ink-dark type, and one warm stage light where something matters: the cue on the hook, the row that is playing.

- **Calm, then precise.** Most screens are quiet neutral surfaces. Energy comes from numbers (timecodes, durations, counts, track numbers) set in a tabular monospace that never jitters while the clock runs. Colour is not the source.
- **One signal colour.** Cue Amber marks the primary action, the playing row, the timeline fill and the focus ring in Night. It is never decoration, and there is never a second hue next to it.
- **Playing is earned.** The EQ glyph moves only while something plays. At rest, and under reduced motion, it holds a fixed shape. It is one of two authored perpetual loops in the app; the other is the decorative centre wave (§8, Exceptions).
- **Broadcast for the big calls.** Page heroes, section titles and the "Now playing" tag borrow from radio and TV graphics: condensed italic capitals (Archivo). Everything people read or tap stays in Geist.
- **The footage is a feature, not wallpaper.** Weather video lives on `/forecast` only. Everywhere else the page is the canvas.
- **On the home page and a playlist the screen is the player.** It fills the stage between a solid header and a solid dock, fitted by contain so YouTube's own controls are never cropped. The only thing laid over it is the decorative wave, in a middle band.
- **Two lighting conditions:**
  - **Night (dark)** is the default: evenings, headphones, the room with the lights down.
  - **Day (light)** for the commute and the window seat.
  - Both are first-class and built from the same semantic tokens. The app follows the system setting; a System / Night / Day control (in the dock from `lg`, in the footer below it) overrides it. `/forecast` is always Night, because its text sits on footage.

**Taste dials:**

| Dial | Listening room (`/`, `/p/[code]`) | Lists and builder (`/curated`, `/global`, `/playlists`) | Why |
|---|---|---|---|
| Density | 4, one player, one row, one transport | 6, rows of tracks and codes | The player needs room; lists need rows |
| Variance | 3, ordered, predictable | 3 | A place, not an app: nothing should surprise |
| Motion | 3, restrained | 2 | The EQ glyph and the loading bar are the only loops |

---

## 2. Color Palette & Roles

Neutrals are the **Zinc** family only. Never mix in Slate or Gray. Never use pure black `#000000`.

Components use **semantic tokens only**, never palette names or hex values. Every pair below is checked by `scripts/check-contrast.py`.

### Night (dark theme, default)

- **Night Stage** (#09090B), `canvas`: page canvas
- **Booth Surface** (#141417), `surface`: cards, list rows, bars
- **Raised Overlay** (#1F1F23), `overlay`: sheets, menus, popovers, toasts
- **Pit Well** (#0E0E11), `well`: inset areas: input fills, the player's loading state, segmented track
- **Hairline** (#27272A), `hairline`: decorative dividers, card edges, the unplayed track (not used to identify controls)
- **Control Edge** (#71717A), `control`: input and secondary-button borders (at least 3:1 on every surface)
- **Chalk White** (#FAFAFA), `ink-1`: primary text
- **Steel** (#A1A1AA), `ink-2`: secondary text, artists
- **Ash** (#8A8A93), `ink-3`: tertiary text: timecodes, counts, captions (at least 4.5:1)
- **Disabled Ink** (#52525B), `ink-disabled`: disabled labels only

### Day (light theme)

- **Chalk Canvas** (#FAFAFA), `canvas`
- **Paper Surface** (#FFFFFF), `surface`
- **Paper Overlay** (#FFFFFF plus Shadow 2), `overlay`
- **Pit Well** (#F4F4F5), `well`
- **Hairline** (#E4E4E7), `hairline`
- **Control Edge** (#86868F), `control`
- **Studio Ink** (#18181B), `ink-1`
- **Steel** (#52525B), `ink-2`
- **Ash** (#6B6B74), `ink-3`
- **Disabled Ink** (#A1A1AA), `ink-disabled`

### The one accent: Cue Amber

A warm stage light: single hue (36°), saturation 77%, no gradient, no glow, no purple.

- **Cue Amber** (#E6A23C), `accent`: the fill of the primary button, selected switch and the text-selection highlight. Text on it is always **On-Amber Ink** (#09090B), `on-accent`, 9.1:1. Same value in both themes.
- **Brass** (#8A5A14), `accent-strong` in Day: accent text and links, icons, the timeline fill, the hook window, the EQ glyph. Amber is too pale to stand alone on white. In Night, `accent-strong` is Cue Amber itself.
- **Cue Wash** (#FCF2DF in Day, #241B0C in Night), `accent-wash`: the now-playing row, the playing track row, the selected chip. Ink-1, Steel and Ash all hold 4.5:1 on it.
- **Focus ring:** Cue Amber in Night, Studio Ink in Day (`focus`). Always 2 px, offset 2 px from the element.
- **Primary edge:** in Day the primary button carries a 1 px inner edge (`accent-edge`, rgba(9,9,11,0.16)) so amber holds its shape on white. In Night there is none.

**Accent rules:**
- One amber-filled element per view at most (the primary action).
- "Now playing" is a **wash with a mark**, never a second solid amber fill: Cue Wash row, the three-bar EQ glyph and tag in `accent-strong`, the timeline fill in `accent-strong`.
- In Day, amber is a fill only. Never set text, a line or an icon in Cue Amber on a light surface: use Brass.
- Data marks (timeline fill, hook window) always use `accent-strong`, because they must hold 3:1 against the track in both themes.

### Status (one meaning per hue)

| Status | Night | Day | Used for |
|---|---|---|---|
| **Success** | #4CB782 | #1F7A4C | "Saved." in the editor |
| **Danger** | #E5868A text | #C42B30 text | Errors and destructive actions |

There is no Live or Paused status in Lokey. "Paused" is a plain word in the now-playing tag, not a colour; it must never borrow amber's role as a state. Danger is always text, an outline, or a solid button inside a confirm dialog, never a fill on a plain action.

### Data marks

- **Timeline fill and hook window:** `accent-strong`.
- **Unplayed track:** `hairline`.
- **No other series.** If a second data mark is ever needed, use neutral steps (`ink-2`, `ink-3`), never a second hue.

### Opacity and scrims

- Three opacity steps only: **8 % subtle, 16 % muted, 64 % strong**.
- One scrim: **Night Scrim** (`scrim`, rgba(9,9,11,0.64)) behind sheets and dialogs. Lokey has none today; if one is added it must never cover the player (see §8, Player compliance).
- **Scenery exception.** The Forecast footage keeps a bottom-weighted fade from the Night canvas (40 to 88 %) under its text, so type holds on bright footage. It lives in `components/Backdrop.tsx`, `lib/backdrops.ts` and the `[data-bg]` rules at the end of `globals.css`, and is the only gradient in the app.

---

## 3. Typography Rules

- **Sans: Geist** (variable, SIL OFL; from the `geist` package). Weights 400, 500 and 600 only. Headlines are tracked tight (-0.02em); hierarchy comes from weight and colour, not shouting size. The wordmark "Lokey" is Geist 600, sentence case.
- **Mono: Geist Mono.** Every timecode, duration, count, track number and share code. Always tabular (`font-variant-numeric: tabular-nums`, the `num` utility) so the clock never jumps.
- **Broadcast display: Archivo** (variable, SIL OFL; italic only; loaded through `next/font/google` with the `wdth` axis, `display: swap`). Set condensed (`wdth` 66, tag 70) at weight 800.
  - Used only for: page heroes (the home headline), section titles (page titles of `/playlists`, `/curated`, `/global`, a playlist's name, the Forecast room name) and the "Now playing" tag.
  - Uppercase comes from CSS (`text-transform`). Source text stays in sentence case, so screen readers and the voice rules are unaffected.
  - Never for body text, buttons, form labels, tabs or numbers. Leading 0.88 to 0.95. Add 0.06em of end padding so the italic overhang is not clipped.
- **Banned:** Inter, the bare system font stack as the brand face, **any serif** (the old Instrument Serif wordmark is gone), Geist at weight 800 or 900, all-caps paragraphs, 10 px type.

| Role | Class | Size / line height | Weight | Tracking | Use |
|---|---|---|---|---|---|
| Display | `text-display` | clamp(2.25rem, 5vw, 3.5rem) / 1.05 | 600 | -0.03em | Sentence-case large headings (the big calls use Broadcast) |
| Title | `text-title` | 1.5rem / 1.2 | 600 | -0.02em | Page title where no Broadcast title is wanted |
| Heading | `text-heading` | 1.125rem / 1.35 | 600 | -0.01em | Wordmark, section headings ("New playlist", "Yours") |
| Body | `text-body` | 1rem / 1.5 | 400 (500 for track titles) | 0 | Descriptions, now-playing title; max 65ch |
| Body small | `text-body-sm` | 0.875rem / 1.45 | 400 | 0 | Rows, artists, helper text |
| Label | `text-label` | 0.8125rem / 1.25 | 500 | 0 | Buttons, chips, theme control |
| Caption | `text-caption` | 0.75rem / 1.35 | 500 | 0.01em | Timecodes, counts, fine print. **12 px is the floor** |
| Overline | `text-overline` + `uppercase` | 0.75rem / 1.2 | 600 | 0.06em | Data labels ("Share this"), max 3 words. Never a kicker above a heading |
| Code | `text-code` | 1.5rem / 1.2 | 500 | 0.12em | The share code, in Geist Mono |

**Broadcast scale (Archivo italic, uppercase):**

| Broadcast role | Class | Size / line height | Width / weight | Use |
|---|---|---|---|---|
| Hero | `bc-hero` | clamp(3.25rem, 8.4vw, 6rem) / 0.88 | 66 / 800 | Home headline |
| Title | `bc-title` | clamp(2.25rem, 5vw, 3.5rem) / 0.9 | 66 / 800 | Page titles, the Forecast room name; a playlist's name at a smaller clamp |
| Tag | `bc-tag` | 0.9375rem / 1 | 70 / 800 | "Now playing" / "Paused" / "Up next" |

**Inputs are 16 px on every device** (prevents iOS zoom on focus).

---

## 4. Component Stylings

Every interactive component ships these states, in both themes: default, hover, pressed, focus-visible, disabled, loading. Touch targets are at least 44 × 44 px.

### Buttons

Shape: **10 px corner radius**, flat, no shadow, no glow, no gradient. Pressed: scale 0.98 and translate down 1 px, 120 ms. Exactly **one primary per view**.

- **Primary** (`btn btn-primary`): Cue Amber fill, On-Amber Ink label, weight 600. Day adds the inner edge. Used for the one thing the page exists for: Play on the player pages, Create on `/playlists`.
- **Secondary** (`btn btn-secondary`): surface fill, 1 px Control Edge, ink-1 label. Everything else: Add, Import, Copy code, Save changes, Try again.
- **Ghost** (`btn btn-ghost`): no fill, ink-1 label, hover shows Pit Well. Toolbars, previous/next, Remove, "Open it".
- **Icon-only** (`btn btn-icon`): 44 px square, 20 px icon, **always** an `aria-label` and a `title` tooltip.
- **Play** is the primary at 52 px (large), a rounded square, not a circle.
- **Loading:** the label stays, a 2 px bar breathes along the bottom edge (`aria-busy="true"`), width is fixed. **No circular spinners.**
- **Disabled:** Disabled Ink label; a disabled primary falls back to Pit Well.

### Cards and rows

- **Cards** only where grouping is real: the player card on the home page, the "Share this" card after a playlist is created.
  - Surface fill, **16 px radius**, 1 px Hairline edge. Day adds Shadow 1; Night uses no shadow, surface steps carry depth.
  - Padding 16 px on mobile, 20 px on desktop. The player sits flush at the top of its card.
- **Dense lists** (playlist rows, tracklists, "Yours", the draft tracklist): no cards. Rows separated by Hairline top borders, at least 48 px tall, the whole row is the link or the button, hover shows Pit Well.

### Inputs and forms

- **Field** (`field`): label above or an `aria-label` where the heading names it, 48 px tall, Pit Well fill, 1 px Control Edge border, 10 px radius, 16 px text.
- **Focus:** border becomes the theme's Focus colour, plus the global 2 px ring.
- **Help text** below in Ash. **Error text** below in Danger with an alert icon, in a polite live region.
- **No floating labels**, and no placeholder-as-label. Placeholders are examples: "Paste a YouTube or Spotify link", "ABCDE12345".
- **Checkbox:** native, 20 px, `accent-color` Cue Amber, the whole row is the label.
- **Switch:** for settings that take effect at once. 44 × 26 px track, `role="switch"`. On: Cue Amber track, On-Amber Ink thumb. Off: Pit Well track, Control Edge border, Steel thumb. Lokey has none yet.

### Chips and segmented control

- **Filter chip** (`chip`, `aria-pressed`): pill radius, 44 px target. Default: surface fill, Hairline edge. Selected: Cue Wash fill, `accent-strong` border and text, a check icon. Used for the four Forecast weather rooms.
- **Segmented control:** for at most 3 options. Pit Well track with a surface thumb, native radios inside so arrow keys work. The one control is **System / Night / Day** (`ThemeSwitch`), the only place theme is chosen. It sits in the dock on the listening shell from `lg` and in the footer everywhere else, never both at once.

### Navigation

- **Top bar:** solid canvas, 56 px including its hairline. The mark and the wordmark on the left (a playlist's name follows as the page's h1, after a hairline), the links on the right (`navlink`, 44 px tall, Steel until hovered; at most three below `lg`, five on the listening shell from `lg`) and a small mono clock before them. External links carry the external glyph and a screen-reader note.
- **Footer:** the page's own line or link on the left, the theme control on the right. On the listening shell it is a phone-only bar: from `lg` the links live in the top bar and the theme control in the dock. Forecast has no theme control (always Night).
- **Skip link** first in the body; every page has `<main id="main">`.
- There is no bottom bar and no side drawer: the app has four pages.

### Overlays and feedback

None are built today. If one is added: bottom sheet on mobile (24 px top radius, drag handle), centred dialog on desktop (max 480 px), Night Scrim, focus trap, `role="dialog"`, Esc closes, focus returns to the trigger. Toast: Raised Overlay, 4 s, one line plus an optional action. **No `alert()` and no `confirm()`.** Nothing may ever cover the YouTube player (§8).

### Loading, empty, error, offline: four separate patterns

- **Loading:** skeletons (`Skeleton`) match the final layout exactly (title bar, 16:9 player block, now-playing row, transport, rows) and breathe once per 1.6 s; static under reduced motion. No spinners. The player's own loading state is its Pit Well box.
- **Empty:** the groove drawing (§8), one sentence saying what will appear, one action. "Nothing here yet. The first curated room is on its way." with a button to Global.
- **Error:**
  - Inline, where the content would be: an alert icon in Danger, plain words, a **Try again** button.
  - Never HTTP text, never library text ("Failed to fetch", a JSON parse error). `plainError()` in `components/States.tsx` turns what a request threw into a sentence: our own messages are tidied, network failures become "Can't reach Lokey. Check your connection and try again.", everything else falls back to a line written for that spot.
  - A failed load must **never** render as an empty state. A missing database on `/curated` and `/global` is an error, not "nothing here yet".
  - `app/error.tsx` and `app/not-found.tsx` are the page-level versions.
- **Offline:** the service worker keeps `/` and `/forecast` openable. A slim offline banner is specified (a top strip: "You're offline. Playback needs a connection.") but not built.

---

## 5. Layout Principles

- **Two frames.** The listening shell (home page and a playlist) is full-bleed. Every reading-width page (lists, builder, the 404) is 672 px (`max-w-2xl`), and its header and footer use the same frame. Gutters 16 px on mobile, 24 px from `sm`.
- **The listening shell** (`PlayerShell`). Grid first: CSS Grid, no flexbox percentage maths.
  - **From `lg` (1024 px)** the page is exactly `100dvh`, three rows: header 56 px, stage (the remaining height), dock 80 px. Header and dock are solid bars (canvas and surface) with a hairline, so nothing sits over YouTube's own title bar or controls.
  - **Stage:** the real player, 16:9, centred, fitted by **contain**: `width: min(100%, (100dvh - 168px) * 16/9)`, a 16 px margin around it, letterboxed in canvas colour. Never cropped, because cropping would hide YouTube's controls. The iframe stays in one place in the tree and is sized with CSS only.
  - **Dock:** left, the now-playing bug (compact); centre, previous, play and next, then the seek bar with a mono timecode either side; right, the theme control, with room left beside it for a Hooks switch.
  - **From `xl` (1280 px)** a 300 px queue rail sits beside the stage: dense rows with a hairline between, a mono track number, title Geist 500, artist Steel, the current row in Cue Wash with the EQ glyph, click to play, scrolling inside itself. **The top 216 px of the rail stays empty** (no placeholder): a later branch puts a 200 × 200 "Up next" tile there. Between `lg` and `xl` the queue sits below the dock and the page scrolls.
  - **Below `lg`** it stacks: header, video (full width, never under 200 px tall), the wave in its own 96 px strip, now-playing, previous/play/next, the seek bar, the queue, then the footer.
  - **A playlist** uses the same shell: its tracklist is the rail. The owner's editor sits **below the player**: below the fold on desktop (the page scrolls to it), after the queue on a phone. It renders nothing for anyone who does not hold the edit token.
- **Spacing scale (4 px base):** 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80. Lay out with `gap`, not margins between siblings.
- **Radius scale:** 10 px controls, 16 px cards, 24 px sheets, pill for chips. Nothing else (the theme resets `--radius-*`, so `rounded-xl` does not compile).
- **Elevation:** Day: Shadow 1 on cards, Shadow 2 on overlays. Night: no shadows; depth comes from Booth to Raised steps plus Hairline. No glows, ever.
- **Layers (z-index):** base 0, sticky 10, nav 20, overlay 30, modal 40, toast 50, **player 110**, **wave 111**. The player sits above every layer but the wave, on purpose (§8).
- **No overlapping elements.** No absolute-positioned content stacking; badges and glyphs sit in layout. The only layered pairs are the seek bar's drawn track under its own range input, and the decorative wave over the video from `lg` (§8, Exceptions).
- **Full-height pages** use `min-h-dvh`, never `100vh`.

### Responsive rules

- Below 768 px every multi-column layout is one column. **The page never scrolls horizontally** (no `overflow-x: hidden` to hide it either).
- Headlines scale with `clamp()`; body never below 14 px; inputs always 16 px.
- Touch: 44 px minimum; 8 px minimum between adjacent targets.
- The player is 16:9 with a 200 px minimum height, at every size; on a 390 px phone it spans the page width, 219 px tall.
- Reflow: usable at 320 px width and 200 % zoom without loss.

---

## 6. Motion & Interaction

- **Durations:** 120 ms (press, hover), 200 ms (small enters), 320 ms (page-level enters).
- **Easing:** standard `cubic-bezier(0.2, 0, 0, 1)`; exit `cubic-bezier(0.4, 0, 1, 1)`; authored moments `cubic-bezier(0.16, 1, 0.3, 1)`. Never linear.
- **Press feedback:** scale 0.98 plus translate down 1 px, one value everywhere.
- **Lists:** on first load only, rows and the home hero fade up 8 px (the `rise` class), staggered 30 ms, capped at 8 rows. Re-renders never re-animate.
- **The perpetual loops** are the EQ glyph while a track plays (three bars, 700 to 1100 ms, offset), the decorative centre wave while a track plays (§8; 30 fps, not a CSS animation), and the 2 px loading bar on a busy button or a skeleton (1.6 s). Nothing else moves by itself.
- **Reduced motion** (`prefers-reduced-motion: reduce`): no EQ movement (the bars hold their shape), the wave stops looping and shows one still, gentle line, no stagger, no breathe, no smooth scroll, and the Forecast video is replaced by its gradient base. State changes are instant.
- **Forecast exception:** its chrome (header, chips, now-playing, controls) fades out after 4 s of stillness while a track plays, over 1 s, and any input brings it back. The player is never part of that fade.
- **Performance:** animate `transform` and `opacity`. No background canvases (the wave is the one small canvas, §8), no blur animations, no animation libraries.

---

## 7. Anti-Patterns (Banned)

- **Retired look:** serif display faces; video or gradient backdrops outside `/forecast`; the grain overlay; scrims, glass or `backdrop-blur` panels; 10 px mono capitals as the default label style; the emerald status dot; drop shadows on the player.
- **Glows and gradients:** no glows, no gradient buttons, gradient text or gradient fills. The Forecast scenery fade is the one sanctioned exception (§2).
- **Purple.** Any, anywhere.
- **Emoji** as UI icons or labels. (Emoji inside a track title that YouTube supplies are data, not UI.)
- **Type and colour:** no Inter, no weight 900, no text below 12 px, no input text below 16 px, no pure black `#000000`. No raw palette classes (`zinc-500`, `white/40`) or arbitrary colour values (`bg-[#121420]`, `rgba(` in a class) in components. Semantic tokens only.
- **Fake signals:** no waveform that claims to be the audio, no invented listener counts, no placeholder names. The one wave (§8) is decorative and says so; the hook strip never draws one.
- **Leaked internals:** no raw enums, no HTTP status text, no library error text on screen.
- **Layout and buttons:** no per-row primary buttons; one primary per view; no overlap; no horizontal page scroll on mobile; nothing drawn over the YouTube player except the wave (§8).
- **Feedback:** no circular spinners, no `alert()` or `confirm()`, no empty state shown for an error.
- **Dead UI:** no buttons that do nothing.
- **Filler:** no "Scroll to explore", bouncing chevrons or custom cursors.
- **Copy:** no AI clichés ("Elevate", "Seamless", "Unleash", "Next-gen", "Curated for you").

---

## 8. Music Patterns

### Now-playing bug

The current track as one accent-wash row (`NowPlaying`). It is a row of the listening room, not a card.

1. **Top line:** the EQ glyph and the tag on the left in `accent-strong`, the timecode on the right.
2. **Title:** Geist 500, body size, ink-1, one line, truncated.
3. **Artist:** Geist 400, body-small, Steel. A short queue message ("That one won't embed. Skipping.") replaces it for a few seconds, and is announced to screen readers.
4. **Timecode:** Geist Mono tabular, caption size, Ash: `1:12 / 3:48`. Before the length is known, `0:00 / –:––`.
5. **Tag** (Archivo italic caps): **Now playing** while playing, **Paused** once stopped after starting, **Up next** before first play. The EQ glyph moves only in the first state.
6. **In the dock** (from `lg`, `dock` prop) it tightens to fit 80 px and drops the timecode, because the seek bar beside it shows both.

### Seek bar and hook strip

- **Seek bar:** a native range input (the 44 px hit area, thumb and keyboard) over a drawn 4 px track. Unplayed: Hairline. Played: `accent-strong`. Thumb: ink-1, 16 px, focus ring on the thumb. `aria-valuetext` reads "1:12 of 3:48".
- **Hook strip** (`HookStrip`): the signature component. A 8 px track bar with the hook window (start to end) in `accent-strong`, and mono timecodes under it: the window on the left in `accent-strong`, the track length on the right in Ash.
  - It is a picture of data, so it carries a text alternative: `role="img"` with "Hook 1:12 to 1:52 of 3:48".
  - **No waveform.** There is no audio data; a drawn waveform would be invented. (The decorative centre wave below is not this strip and does not stand in for it.)
  - The window is never narrower than 4 px, never wider than the track; timecodes never overlap (they sit at the two ends of a row, not at the window's edges).
  - `Seek` takes an optional `hook={{ start, end }}` and draws the strip under the bar. Nothing passes one until the hooks work lands.

### Track and playlist rows

- **Queue row** (`TrackList`, the rail and the list below the dock): 56 px, a hairline between rows, track number in Geist Mono (two digits), title Geist 500 over the artist in Steel. The current row is Cue Wash with the EQ glyph in place of the number. Click plays that row. The list scrolls inside itself from `xl` and keeps the current row in view without moving the page.
- **Playlist row:** title (Geist 500) left, "12 tracks" in Geist Mono caption right. The whole row is the link.
- **Share code:** Geist Mono at `text-code`, tracked 0.12em, in the "Share this" card, with Copy code (secondary, becomes "Copied" for 2 s) and Open it (ghost).

### Groove lines (the signature motif)

- Concentric record-groove arcs: six semicircles, 1.25 px strokes that stay 1.25 px at any size, in Control Edge. **One accent arc per drawing, the hook**, in `accent-strong`.
- **Where they appear:** empty states, error and not-found pages, launch and splash screens, marketing and Open Graph images. **Never behind text, never as repeating wallpaper.**
- Straight track lines (parallel horizontals with one accent line) are the alternative composition for wide spaces such as an OG image.

### The centre wave (decorative)

A thin horizontal line that moves while a track plays, in the middle of the stage (`Wave`, `lib/wave.ts`).

- **It is decorative, and the code and this file say so.** The YouTube player is a cross-origin iframe: the page **cannot read the song's audio**. The wave is driven only by play/pause and by a per-track seed (taken from the video id), so each song looks different and the same song always looks the same. It is not a visualiser, carries no data and is `aria-hidden`.
- **Drawing:** three layered lines, 2 px strokes, each over a 4 px dark under-stroke (`scrim`) so it reads on any footage: a soft ink-1 line, a stronger ink-1 line, and **one line in Cue Amber**. Tokens are read from a `.dark` scope, so the colours are the Night tokens whatever the page theme (the wave sits on footage, not on the page). No glow, no gradient, no fill.
- **Where:** from `lg`, over the video, in the **middle band only**: the top 15 % and the bottom 22 % of the video stay clear, because that is where YouTube draws its title bar and its controls. `pointer-events: none`, so every click reaches YouTube. Below `lg` it is not over anything: it gets its own 96 px strip under the video, on a Night canvas.
- **Motion:** the height eases to 0 on pause (a flat line) and back up on play, 0.35 s. 30 fps cap, device pixel ratio capped at 2. The loop **stops** when nothing is playing, when the tab is hidden, and under `prefers-reduced-motion` (one still, gentle line is drawn instead).
- **`intensity`** (0 to 1, default 1) scales the height. It exists so a future data source (a replay heatmap) can drive the wave; nothing passes it today.
- **The function** `waveAt(x, t, seed, amp)` is pure: three sines with slowly drifting phases shaped by a seeded envelope, bounded in [-1, 1], flat at `amp` 0, anchored at both ends. `lib/wave.test.ts` covers bounds, flatness, determinism and seed difference.

### Player compliance

The README's "Playback compliance" section governs. In design terms:
- The player is **always visible** on any page that plays, at least 200 × 200 px at every size, with its controls enabled.
- **Nothing is drawn over it** except the wave (see Exceptions): no scrim, toast, sheet, sticky bar, badge or glyph overlaps its box. The header and the dock are solid bars above and below it, not overlays.
- It sits at `z-110`, above every layer in §5 except the wave (111), so even an overlay added later cannot cover it. That also means a modal scrim is not an option on a player page: use inline confirmation.
- Its loading state is a Pit Well box; its container is clipped to the 10 px control radius (square on a phone, where it is full width).
- It is fitted by **contain** and never cropped, so YouTube's own controls are never hidden.

### Exceptions to the rules carried over from Scorebook

Scorebook says "no fake waveforms", "no background wave canvases" and "the only perpetual loop is the live dot". The listening shell deliberately breaks three of them, once, and only here:

1. **One decorative wave.** It is the one authored perpetual loop besides the EQ glyph. It is **decorative** (it cannot hear the song), capped at 30 fps, and **off when paused, hidden, or under reduced motion**. It is a small canvas in the middle band of the stage, not a background.
2. **One thing over the player.** The wave is an overlay in front of the embedded player, which YouTube's Required Minimum Functionality discourages. **The owner accepted this risk on 2026-12-14** (a hobby project), alongside the planned crossfade and replay-heatmap reading. It is recorded in the README ("Playback compliance"). If YouTube objects, take it off the video by giving `Wave` in `PlayerShell` the strip classes (`h-24 bg-canvas`) at every size instead of only below `lg`.
3. **No waveform on the hook strip.** That rule stands; the wave is not data and is never placed in the strip.

### Forecast scenery

`/forecast` is the one page that keeps footage (video and a gradient base), because picking the weather and watching it is the product. It renders inside a `.dark` scope, so Night tokens apply whatever the theme choice, and its chrome (header, chips, now-playing, controls) uses the same tokens as every other page. Chips are used for the four weather rooms because there are more than three.

---

## 9. Iconography

- **UI icons:** Lucide (`lucide-react`), named imports only (`import { Play } from "lucide-react"`), never the full set. Round caps and joins.
  - 16 px at 1.75 stroke (inline with text)
  - 20 px at 1.5 stroke (icon buttons)
  - 24 px at 1.5 stroke (the primary Play/Pause, which is also filled with `currentColor`)
- Used today: Play, Pause, SkipBack, SkipForward, Monitor, Moon, Sun, ArrowRight, ArrowLeft, ChevronDown, ExternalLink, Check, CircleAlert.
- **Icon colour** follows text colour (Steel by default, ink-1 when active, `accent-strong` for the playing mark, Danger for errors). Amber is never an icon colour on a light surface.
- Icon-only buttons carry an `aria-label`; decorative icons carry `aria-hidden`.

---

## 10. Brand & Content Rules

### Logo: "The Door Ajar"

- **Mark:** a tall panel split by a narrow gap, with the thin edge of the door swung past it. You are being let into a room. Two filled shapes, no strokes, so it holds together at 16 px. **Single colour**: it takes the text colour (`currentColor`).
- **Wordmark:** "Lokey" in Geist 600, sentence case, never capitals, never serif. Mark plus wordmark in the header, gap 8 px.
- **Minimum size:** mark 16 px.
- **Generated icons** (`app/icon.tsx` 32 px, `app/apple-icon.tsx` 180 px, `app/icons/[size]` 192 and 512 px, one asset also serving as maskable): a Night canvas tile, the mark in Chalk White. The mark stays inside the middle 80 %. The literals live in `lib/theme.ts`, because icons and the manifest cannot read CSS variables; `scripts/check-contrast.py` fails if they drift from the tokens.
- **PWA:** `theme_color` and `background_color` are the Night canvas, #09090B. The browser's `theme-color` meta follows the lighting (Day canvas #FAFAFA in Day) and the inline theme script keeps it in step when the choice is made by hand.

### Voice

- **Plain, direct, specific.** Write like a person who runs a good late-night room, not a brand. Short sentences, active verbs.
- **Name:** always "Lokey". The footer credit stays "Scene".
- **Case:** sentence case for every label, button, title and tab ("Copy code", not "Copy Code"). Capitals are applied by CSS in the Broadcast roles only.
- **Keep Lokey's own short lines.** "Nothing here yet. The first curated room is on its way." "That one won't embed. Skipping." "YouTube or Spotify links · get a code · send it on". "Unlisted unless you tick Show in Global."
- **Numbers:** timecodes `m:ss` through the one formatter (`fmt` in `lib/player.ts`), `–:––` when unknown; counts as "12 tracks".
- **Errors:** say what happened and what to do, in one line, with no codes ("Couldn't copy that. Select the code and copy it by hand.").
- **Placeholders:** examples, not instructions ("ABCDE12345").

---

## 11. Tokens (Tailwind CSS v4)

These blocks are pasted verbatim from `app/globals.css`. `@theme` with `--color-*: initial` and `--radius-*: initial` removes the default palette and radius scale, so `zinc-500`, `black` and `rounded-xl` stop compiling. Components can then use only the semantic names below (`bg-surface`, `text-ink-2`, `border-control`, `bg-accent text-on-accent`, `outline-focus`, `rounded-control`).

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
  --focus: #18181B;
  --success: #1F7A4C;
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
  --focus: #E6A23C;
  --success: #4CB782;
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
  --text-heading: 1.125rem;
  --text-heading--line-height: 1.35;
  --text-heading--font-weight: 600;
  --text-heading--letter-spacing: -0.01em;
  --text-body: 1rem;
  --text-body--line-height: 1.5;
  --text-body-sm: 0.875rem;
  --text-body-sm--line-height: 1.45;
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
  --text-code: 1.5rem;
  --text-code--line-height: 1.2;

  --radius-control: 10px;
  --radius-card: 16px;
  --radius-sheet: 24px;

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
  --color-focus: var(--focus);
  --color-success: var(--success);
  --color-danger: var(--danger);
  --color-scrim: var(--scrim);
  --shadow-1: var(--shadow-1);
  --shadow-2: var(--shadow-2);
}
```

Differences from Scorebook's block: the Live and Paused tokens are gone, `--accent-edge` (the Day primary's inner edge) is added, `--text-*` roles carry weight and tracking so one class sets a whole role, `--text-code` replaces the score scale, `--font-*` references the variables `next/font` defines (so they sit in `@theme inline`), and `--color-white` is dropped (nothing needs it).

The component and motion layer that follows the tokens in `globals.css` (`btn`, `field`, `chip`, `navlink`, `bc-*`, `num`, `.eq`, `.seek`, `.skeleton`, `rise`, the reduced-motion rule) is not part of the token contract; change those with the components.

**Engineering rules:**
- **Dark mode is class-based.** The server renders `<html class="dark">`; an inline script in `layout.tsx` runs before first paint, removes the class when the saved choice is Day (or there is none and the system asks for light), follows the system live, and updates the `theme-color` meta. `ThemeSwitch` stores the choice under `lokey:theme` and fires `lokey-theme`.
- **No raw colour in components.** From the repo root, this finds nothing outside the sanctioned files (`globals.css`, `lib/theme.ts`, and the scenery rules in `globals.css`):
  `grep -rnE '#[0-9A-Fa-f]{3,8}\b|rgba?\(|\b(zinc|slate|gray|neutral|stone|red|amber|emerald|white|black)-[0-9]|\b(bg|text|border|ring|from|via|to)-(white|black)\b' app components lib --include='*.ts' --include='*.tsx'`
- **Icons:** Lucide icons are imported by name.
- **Numbers:** every timecode goes through `fmt` and the `num` utility.
- **Verification:** `python3 scripts/check-contrast.py` re-verifies every token pair (text on all four surfaces at 4.5:1, text on Cue Wash at 4.5:1, On-Amber Ink on Cue Amber at 4.5:1, Control Edge and focus ring at 3:1, accent saturation under 80 %), that DESIGN.md and `globals.css` carry identical token blocks, and that `lib/theme.ts` matches the Night tokens.

**Adoption order (done in this port):**
1. Tokens, fonts, dark-mode script, theme control.
2. Buttons, fields, chips, transport.
3. Now-playing bug, hook strip, track and playlist rows.
4. Page chrome: header, footer, the five pages and Forecast.
5. Loading, empty and error patterns.
6. Icons, manifest, theme colour.
7. The listening shell: full-page stage, dock, queue rail, the decorative wave (§5, §8).

Not built: hook data and its editor (a separate branch supplies them; `Seek` already accepts `hook`), an offline banner, an Open Graph image, toasts and sheets.
