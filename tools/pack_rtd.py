"""Pack RTD character art into the room prototype: python3 -I pack_rtd.py <RTD repo checkout> <out dir>

Reads public/assets/custom/manifest.json (char_<id> entries: 56x40 frames, idle/attack, weapon rig) and
src/data/*.js for Korean names. Writes body.png (one sheet per row), wpn.png, hand.png and chars.json.
"""
import json, re, sys, pathlib
from PIL import Image

repo, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
base = repo / "public/assets/custom"
man = json.loads((base / "manifest.json").read_text(encoding="utf-8"))["sprites"]

names = {}
for f in (repo / "src/data").glob("*.js"):
    t = f.read_text(encoding="utf-8")
    for m in re.finditer(r"C\('\w+', \d, '(\w+)', '([^']+)', '\w+', '([^']+)'", t):
        names[m[1]] = (m[2], m[3])
    for m in re.finditer(r"id: '(\w+)', name: '([^']+)'", t):
        names.setdefault(m[1], (m[2], ""))

ids = sorted(k[5:] for k in man if k.startswith("char_"))
FW, FH = 56, 40
sheets = [Image.open(base / man["char_" + i]["file"]).convert("RGBA") for i in ids]
SW = max(s.width for s in sheets)
body = Image.new("RGBA", (SW, FH * len(ids)))
for r, s in enumerate(sheets):
    assert s.height == FH, (ids[r], s.size)
    body.paste(s, (0, r * FH))
body.save(out / "body.png", optimize=True)

def pack(paths, cell):
    """Grid-pack small images; dedupe identical files. Returns atlas and path -> [x, y, w, h]."""
    uniq = {}
    for p in paths:
        uniq.setdefault(p.read_bytes(), p)
    ims = {b: Image.open(p).convert("RGBA") for b, p in uniq.items()}
    cols = 16
    atlas = Image.new("RGBA", (cols * cell, ((len(ims) + cols - 1) // cols) * cell))
    rect = {}
    for n, (b, im) in enumerate(ims.items()):
        assert im.width <= cell and im.height <= cell, (uniq[b], im.size)
        x, y = (n % cols) * cell, (n // cols) * cell
        atlas.paste(im, (x, y)); rect[b] = [x, y, im.width, im.height]
    return atlas, {p: rect[p.read_bytes()] for p in paths}

rigs = {i: man["char_" + i].get("rig") for i in ids}
wpaths = {i: base / man[r["weapon"]]["file"] for i, r in rigs.items() if r}
hpaths = {i: base / man[r["hand"]]["file"] for i, r in rigs.items() if r and r.get("hand")}
wcell = max(max(Image.open(p).size) for p in wpaths.values())
watlas, wrect = pack(list(wpaths.values()), wcell)
hatlas, hrect = pack(list(hpaths.values()), 8)
watlas.save(out / "wpn.png", optimize=True); hatlas.save(out / "hand.png", optimize=True)

def foot(sheet):  # lowest opaque row of frame 0, so the sprite stands on the floor
    a = sheet.crop((0, 0, FW, FH)).getchannel("A")
    return max(y for y in range(FH) for x in range(FW) if a.getpixel((x, y)))

chars = []
for r, (i, s) in enumerate(zip(ids, sheets)):
    d = man["char_" + i]; rig = rigs[i]
    nm, title = names.get(i, (i.capitalize(), ""))
    an = d["animations"]
    c = {"id": i, "name": nm, "title": title, "row": r, "n": s.width // FW, "pv": [d.get("pivotX", 28), d.get("pivotY", 20)], "foot": foot(s),
         "idle": an["idle"]["frames"], "idleMs": an["idle"].get("ms") or [1000 / an["idle"].get("fps", 8)],
         "atk": an["attack"]["frames"], "atkMs": an["attack"].get("ms") or [1000 / an["attack"].get("fps", 12)]}
    if rig:
        c["rig"] = {"pivot": rig["pivot"], "w": wrect[wpaths[i]], "h": hrect.get(hpaths.get(i)),
                    "f": [[round(f[0], 1), round(f[1], 1), round(f[2], 1), bool(f[3]), [[round(v, 1) for v in h] for h in f[4]]] for f in rig["frames"]]}
    chars.append(c)
(out / "chars.json").write_text(json.dumps({"fw": FW, "fh": FH, "chars": chars}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
assert len(chars) == len(ids) and body.height == FH * len(ids)
print(len(chars), "chars;", sum(1 for c in chars if "rig" in c), "rigged;", sum(1 for c in chars if c["title"]), "with titles; weapon cell", wcell)
