"""The hero's (greta) hair buns: the shade at the foot of each bun reaches one pixel further in, towards the hat, in every frame.
Run from the repo root, before idle.py: python3 art/hero/bun.py   (safe to run again)"""
import json
from PIL import Image
W, H, LINE, GREY = 56, 40, (43, 29, 47, 255), (122, 126, 136, 255)
row = next(c for c in json.load(open('game/rtd/chars.json'))['chars'] if c['id'] == 'greta')['row']
for path, top in (('game/rtd/body.png', row * H), ('art/hero/greta_idle8/greta_idle8.png', 0)):
    im = Image.open(path).convert('RGBA'); p = im.load(); done = []
    for i in range(min(63, im.width // W)):   # the new run frames (63 on) have it already
        for side, inner, out in (('left', 20, -1), ('right', 34, 1)):   # out: from the inner corner towards the bun
            x = i * W + inner - (57 <= i <= 60)   # the older run frames lean one pixel
            for y in range(top + 20, top + 25):   # sparkles hide some of the bun while she enchants, so one grey pixel is enough
                if p[x, y] == LINE and GREY in (p[x + out, y], p[x + 2 * out, y]) and p[x + 2 * out, y + 1] == LINE: p[x, y] = GREY; done.append((i, side))
    im.save(path, optimize=True); print(path, len(done), 'buns')
