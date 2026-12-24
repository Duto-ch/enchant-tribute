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
TAILS = {(x, y) for y in range(19, 24) for x in [*range(X - 1, X + 4), *range(X + 17, X + 22)]}   # tied side hair: swings up and down only, always touching the head


def pose(dy, sag, left, right, sway):
    """dy: body height; sag: how far the side hair hangs behind it; left, right: lift of each foot; sway: how far the hat's tip swings back (its brim stays on, and rides one pixel up while she is off the ground). The body leans one pixel forward."""
    im = Image.new('RGBA', (W, H)); p = im.load()
    for x, lift in ((X + 8, left), (X + 11, right)):
        sole = 28 - lift
        for y in range(min(27 + dy, sole - 1), sole):
            for k, c in enumerate((OUT, SKIN, SKIN, OUT)): p[x + k - 1, y] = c
        p[x, sole] = p[x + 1, sole] = OUT
    for hang in (sag, 0):                # the hair first; its top row also stays put, as the tie, so no gap opens under the hat
        for y in range(27):
            for x in range(W):
                tail = (x, y) in TAILS
                if base[x, y][3] and (tail and (hang or not sag or y == 19) or not tail and not hang):
                    hat = y < 19; p[x - (y <= 24) + (sway * (2 if y < 14 else 1) if y < 17 else 0), y + dy + hang * tail - hat * sag] = base[x, y]
                    if sag and y == 19: p[x - 1, y + dy - 1] = base[x, y]   # the hair under the lifted brim
    return im


# foot down, off the ground, other foot down, off the ground: the game shows two per step (heroFrame).
# The feet stay where they stand and only take turns; the idle one is tucked under the skirt. Spread sideways they looked silly
FRAMES = [pose(0, 0, 0, 2, -1), pose(-1, 1, 1, 2, 0), pose(0, 0, 2, 0, 1), pose(-1, 1, 2, 1, 0)]
out = Image.new('RGBA', (max((COLS + 4) * W, sheet.width), sheet.height)); out.paste(sheet, (0, 0))   # whatever stands behind the run frames stays (idle.py)
for i, f in enumerate(FRAMES): out.paste(f, ((COLS + i) * W, top))
out.save(SHEET, optimize=True)
hero['run'] = [COLS + i for i in range(4)]
open(CHARS, 'w').write(json.dumps(data, ensure_ascii=False, separators=(',', ':')) if '": ' not in open(CHARS).read(400) else json.dumps(data, ensure_ascii=False))
