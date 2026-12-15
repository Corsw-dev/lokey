/** The few colours that have to exist as literals because the thing reading
 *  them cannot read a CSS variable: generated icons (Satori), the web manifest
 *  and the browser's theme-color meta.
 *
 *  Everything else uses the semantic tokens in `app/globals.css`. These values
 *  mirror `--canvas` and `--ink-1` there; `scripts/check-contrast.py` fails if
 *  they drift. */
export const NIGHT = { canvas: "#09090B", ink: "#FAFAFA" } as const;
export const DAY = { canvas: "#FAFAFA" } as const;

/** localStorage key for the System / Night / Day choice. Absent = System. */
export const THEME_KEY = "lokey:theme";
export type ThemeChoice = "system" | "dark" | "light";

/** The two colours of the NAUX-style UI. Mirror `--ink` and `--accent` in
 *  `app/globals.css`; `scripts/check-contrast.py` fails if they drift. */
export const THEME = { ink: "#070707", accent: "#C8FF00" } as const;
