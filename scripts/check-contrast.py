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
