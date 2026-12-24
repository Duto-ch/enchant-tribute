"""The hero's (greta) four run frames, made from frame 0 of game/rtd/body.png and written behind the 57 columns of her row.
Run from the repo root: python3 art/hero/run.py   (safe to run again)"""
import json
from PIL import Image

SHEET, CHARS, W, H, COLS = 'game/rtd/body.png', 'game/rtd/chars.json', 56, 40, 57
OUT, SKIN = (0x2b, 0x1d, 0x2f, 255), (0xf4, 0xe8, 0xe4, 255)
X = 17                                   # left edge of the figure in its frame
data = json.load(open(CHARS)); hero = next(c for c in data['chars'] if c['id'] == 'greta')
sheet = Image.open(SHEET).convert('RGBA'); top = hero['row'] * H
base = sheet.crop((0, top, W, top + 27)).load()          # everything but the feet
TAILS = {(x, y) for y in range(19, 24) for x in [*range(X - 1, X + 4), *range(X + 17, X + 22)]}   # side hair: swings on its own


def pose(dy, tail, left, right):
    """dy: body height; tail: side hair offset; left, right: (forward, lift) of each foot. The body leans one pixel forward."""
    im = Image.new('RGBA', (W, H)); p = im.load()
    for x, (dx, lift) in ((X + 8 + left[0], left), (X + 11 + right[0], right)):
        sole = 28 - lift
        for y in range(min(27 + dy, sole - 1), sole):
            for k, c in enumerate((OUT, SKIN, SKIN, OUT)): p[x + k - 1, y] = c
        p[x, sole] = p[x + 1, sole] = OUT
    for tails in (True, False):          # the hair first, the body over it
        for y in range(27):
            for x in range(W):
                if base[x, y][3] and ((x, y) in TAILS) == tails:
                    tx, ty = tail if tails else (0, 0); p[x - (y <= 24) + tx, y + dy + ty] = base[x, y]
    return im


# foot down, both feet off the ground, other foot down, off the ground: the game shows two per step (heroFrame)
FRAMES = [pose(0, (1, -1), (-1, 0), (1, 1)), pose(-2, (1, 1), (-1, 1), (1, 2)), pose(0, (1, -1), (-1, 1), (1, 0)), pose(-2, (1, 1), (-1, 2), (1, 1))]
out = Image.new('RGBA', ((COLS + 4) * W, sheet.height)); out.paste(sheet.crop((0, 0, COLS * W, sheet.height)), (0, 0))
for i, f in enumerate(FRAMES): out.paste(f, ((COLS + i) * W, top))
out.save(SHEET, optimize=True)
hero['run'] = [COLS + i for i in range(4)]
open(CHARS, 'w').write(json.dumps(data, ensure_ascii=False, separators=(',', ':')) if '": ' not in open(CHARS).read(400) else json.dumps(data, ensure_ascii=False))
