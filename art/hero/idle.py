"""The hero's (greta) eight-frame idle from greta_idle8/, written behind her run frames in game/rtd/body.png; her old 28 frames stay in the sheet.
Only two of its poses are new (eyes shut, one dot up), the third is frame 0. The loop starts on frame 0, so she does not blink each time she stops.
Run from the repo root, after run.py: python3 art/hero/idle.py   (safe to run again)"""
import json
from PIL import Image
SHEET, CHARS, W, H, COL = 'game/rtd/body.png', 'game/rtd/chars.json', 56, 40, 61
sheet, data = Image.open(SHEET).convert('RGBA'), json.load(open(CHARS))
hero = next(c for c in data['chars'] if c['id'] == 'greta'); top = hero['row'] * H
strip = Image.open('art/hero/greta_idle8/greta_idle8.png').convert('RGBA')
cells = [strip.crop((i * W, 0, i * W + W, H)) for i in range(8)]
assert cells[7].tobytes() == sheet.crop((0, top, W, top + H)).tobytes(), 'the loop no longer ends on frame 0'
out = Image.new('RGBA', (max((COL + 2) * W, sheet.width), sheet.height)); out.paste(sheet, (0, 0))
poses, idle = [cells[7].tobytes()], []
for c in cells[7:] + cells[:7]:
    if c.tobytes() not in poses: poses.append(c.tobytes()); out.paste(c, ((COL + len(poses) - 2) * W, top))
    k = poses.index(c.tobytes()); idle.append(k and COL + k - 1)
out.save(SHEET, optimize=True)
hero['idle'], hero['idleMs'] = idle, [157] * 8
open(CHARS, 'w').write(json.dumps(data, ensure_ascii=False, separators=(',', ':')) if '": ' not in open(CHARS).read(400) else json.dumps(data, ensure_ascii=False))
