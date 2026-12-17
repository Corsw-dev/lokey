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
