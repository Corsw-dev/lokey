#!/usr/bin/env python3
"""Verify Lokey's design tokens: WCAG contrast, accent saturation, and that the
token blocks in DESIGN.md and app/globals.css are identical.

Reads the :root (Day) and .dark (Night) blocks from app/globals.css, so the
running app is what gets checked. Exit 1 on any failure.
Run: python3 scripts/check-contrast.py
"""
# ponytail: regex over four known CSS blocks; switch to a CSS parser only if tokens move to their own file
import colorsys, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSS = (ROOT / "app/globals.css").read_text()
DOC = (ROOT / "DESIGN.md").read_text()
THEME_TS = (ROOT / "lib/theme.ts").read_text()


def block(text, header):
    m = re.search(r"^" + re.escape(header) + r"\s*\{(.*?)\n\}", text, re.S | re.M)
    if not m:
        sys.exit(f"cannot find '{header} {{' block")
    return m.group(1)


def tokens(text, header):
    return dict(re.findall(r"--([\w-]+):\s*(#[0-9A-Fa-f]{6})\s*;", block(text, header)))


def lum(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def ratio(a, b):
    hi, lo = sorted((lum(a), lum(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def sat(h):
    return colorsys.rgb_to_hls(*[int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])[2]


SURFACES = ["canvas", "surface", "overlay", "well"]
RULES = [  # (what, foreground tokens, background tokens, minimum ratio)
    ("text on surfaces", ["ink-1", "ink-2", "ink-3", "accent-strong", "danger", "success"], SURFACES, 4.5),
    ("text on the now-playing wash", ["ink-1", "ink-2", "ink-3", "accent-strong"], ["accent-wash"], 4.5),
    ("accent fill with on-accent ink", ["on-accent"], ["accent"], 4.5),
    ("control edge", ["control"], SURFACES, 3.0),
    ("focus ring", ["focus"], SURFACES + ["accent-wash"], 3.0),
    ("accent-strong as a mark (timeline, hook, EQ)", ["accent-strong"], SURFACES + ["accent-wash"], 3.0),
]
SATURATED = ["accent", "accent-strong", "danger", "success"]

fails = 0
rows = []
for name, sel in (("Day", ":root"), ("Night", ".dark")):
    t = tokens(CSS, sel)
    for what, fgs, bgs, need in RULES:
        for fg in fgs:
            for bg in bgs:
                r = ratio(t[fg], t[bg])
                rows.append((name, what, fg, t[fg], bg, t[bg], r, need))
                if r < need:
                    fails += 1
                    print(f"FAIL {name}: {what}: {fg} {t[fg]} on {bg} {t[bg]} = {r:.2f} (need {need})")
    for tok in SATURATED:
        if sat(t[tok]) >= 0.80:
            fails += 1
            print(f"FAIL {name}: {tok} {t[tok]} saturation {sat(t[tok]):.0%} (must be < 80%)")
    # Informational: the accent fill against the page. In Day it is below 3:1 on
    # purpose; the 1px inner edge (--accent-edge) and the ink label carry it.
    print(f"info {name}: accent fill {t['accent']} on canvas {t['canvas']} = {ratio(t['accent'], t['canvas']):.2f}"
          f", on surface {ratio(t['accent'], t['surface']):.2f}")

# The same tokens, byte for byte, in the doc and in the running CSS.
def norm(s):
    return re.sub(r"\s+", " ", s).strip()

for header in (":root", ".dark", "@theme", "@theme inline"):
    if norm(block(CSS, header)) != norm(block(DOC, header)):
        fails += 1
        print(f"FAIL: '{header}' block differs between DESIGN.md and app/globals.css")

# lib/theme.ts holds the literals that icons and the manifest cannot read from CSS.
night, day = tokens(CSS, ".dark"), tokens(CSS, ":root")
for key, want in (("canvas", night["canvas"]), ("ink", night["ink-1"])):
    m = re.search(r"NIGHT = \{[^}]*\b" + key + r': "(#[0-9A-Fa-f]{6})"', THEME_TS)
    if not m or m.group(1).upper() != want.upper():
        fails += 1
        print(f"FAIL: lib/theme.ts NIGHT.{key} != .dark token {want}")
m = re.search(r'DAY = \{[^}]*canvas: "(#[0-9A-Fa-f]{6})"', THEME_TS)
if not m or m.group(1).upper() != day["canvas"].upper():
    fails += 1
    print(f"FAIL: lib/theme.ts DAY.canvas != :root canvas {day['canvas']}")

if re.search(r"#000000\b", CSS + DOC.split("## 11.")[-1]):
    fails += 1
    print("FAIL: pure black #000000 in tokens")

print(f"{sum(1 for r in rows if r[6] >= r[7])}/{len(rows)} colour pairs pass")
print("OK: all token checks pass" if not fails else f"{fails} failure(s)")
sys.exit(1 if fails else 0)
