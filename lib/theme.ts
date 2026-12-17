/** The two colours that have to exist as literals because the thing reading
 *  them cannot read a CSS variable: generated icons (Satori), the web manifest
 *  and the browser's theme-color meta.
 *
 *  Everything else uses the tokens in `app/globals.css`. These values mirror
 *  `--ink` and `--accent` there; `scripts/check-contrast.py` fails if they drift. */
export const THEME = { ink: "#070707", accent: "#C8FF00" } as const;
