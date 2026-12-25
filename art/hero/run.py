"""The hero's (greta) six run frames from greta_run6/, written behind her idle ones in game/rtd/body.png (the older four, 57 to 60, stay in the sheet).
Run from the repo root, after idle.py: python3 art/hero/run.py   (safe to run again)"""
import json
from PIL import Image
SHEET, CHARS, W, H, COL = 'game/rtd/body.png', 'game/rtd/chars.json', 56, 40, 63
sheet, data = Image.open(SHEET).convert('RGBA'), json.load(open(CHARS))
hero = next(c for c in data['chars'] if c['id'] == 'greta')
strip = Image.open('art/hero/greta_run6/greta_run6.png').convert('RGBA'); n = strip.width // W
out = Image.new('RGBA', (max((COL + n) * W, sheet.width), sheet.height)); out.paste(sheet, (0, 0)); out.paste(strip, (COL * W, hero['row'] * H))
out.save(SHEET, optimize=True)
hero['run'] = [COL + i for i in range(n)]
open(CHARS, 'w').write(json.dumps(data, ensure_ascii=False, separators=(',', ':')) if '": ' not in open(CHARS).read(400) else json.dumps(data, ensure_ascii=False))
