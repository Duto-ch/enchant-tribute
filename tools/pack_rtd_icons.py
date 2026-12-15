"""Item icons from RTD art: python3 -I tools/pack_rtd_icons.py <RTD repo checkout> game/art/icons

Weapons: the character rig weapons (public/assets/custom), mirrored so the grip is bottom-left and the tip top-right
(art/pixelbanana/README.md), cropped and padded to a square. <type>.png is variant 0 where the repo has none, then <type>_1..n.
Relics: RTD's relic icons as relic_<rtd id>.png (the game picks them in play.js RELIC_ICON).
"""
import json, sys, pathlib
from PIL import Image, ImageOps

repo, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
base = repo / "public/assets/custom"
man = json.loads((base / "manifest.json").read_text(encoding="utf-8"))["sprites"]
WEAPONS = {   # RTD character -> its weapon; order is the variant number
    "melee": ["arthur", "claire", "derek", "einar", "halvard", "asta", "edda", "kaira", "richard", "atle", "emmett", "ragnar"],
    "ranged": ["bjorn", "william", "winston", "bern", "elin", "vivian", "ulf", "cecilia"],
    "magic": ["alan", "isolde", "solveig", "astrid", "bridget", "elva", "helga", "eleanor", "toby", "oberon", "olaf", "emma", "thorn", "rosalind"],
}

def square(im):
    im = im.crop(im.getbbox()); s = max(im.size)
    sq = Image.new("RGBA", (s, s)); sq.paste(im, ((s - im.width) // 2, (s - im.height) // 2)); return sq

for t, who in WEAPONS.items():
    first = 0 if not (out / f"{t}.png").exists() else 1   # keep a drawn <type>.png as variant 0
    for n, c in enumerate(who, first):
        im = square(ImageOps.mirror(Image.open(base / man[f"rig_{c}_wpn"]["file"]).convert("RGBA")))
        im.save(out / (f"{t}.png" if n == 0 else f"{t}_{n}.png"))
    print(t, first + len(who), "variants")
for k, v in man.items():
    if k.startswith("relic_"): Image.open(base / v["file"]).convert("RGBA").save(out / f"{k}.png")
print(sum(k.startswith("relic_") for k in man), "relics")
