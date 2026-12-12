"""pixelbanana 결과(1x PNG) → 장비 아이콘 16x16 (RTD docs/drafts/pixelbanana/pb_import.py 를 이 게임용으로 줄인 것)

  python3 art/pixelbanana/pb_import.py icon <png> --id melee   → game/art/icons/melee.png (원본은 raw/melee.png 로 보관)
  python3 art/pixelbanana/pb_import.py preview                 → art/pixelbanana/preview.png (게임 슬롯 색 위에 8종 ×4)
  python3 art/pixelbanana/pb_import.py selftest                → 가짜 그림으로 규칙 점검
Windows 는 python3 대신 py. Pillow 필요 (pip install pillow).

맞추는 규칙:
  - 배경: 투명이 아니면 네 귀퉁이 색을 배경으로 보고 이어진 곳을 지운다 · 반투명은 알파 128 기준으로 불투명/투명
  - 크기: 그림을 잘라 16x16 가운데에 놓는다. 14x14 보다 크면 경고 (둘레 1칸은 비워야 슬롯 테두리에 안 붙는다)
  - 색: 8색 이하로 가까운 색끼리 합치고, 가장 진한 색은 외곽선 OUTLINE 으로 맞춘다
"""
import os, sys, shutil, argparse
from collections import Counter
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'game', 'art', 'icons')
IDS = ['melee', 'ranged', 'magic', 'armor', 'helmet', 'boots', 'ring', 'necklace']   # 근접 원거리 마법 갑옷 투구 부츠 반지 목걸이
SIZE, MAX_FIG, COLORS = 16, 14, 8
OUTLINE = (0x2a, 0x0c, 0x16)   # 진한 와인색: 게임 슬롯 바탕 #0a0204 위에서도 검정보다 덜 묻힌다
SLOT_BG, SLOT_LINE = (0x0a, 0x02, 0x04), (0x5a, 0x16, 0x2a)


def load(path):
    im = Image.open(path).convert('RGBA')
    px = im.load()
    W, H = im.size
    corners = [px[0, 0], px[W - 1, 0], px[0, H - 1], px[W - 1, H - 1]]
    if all(c[3] == 255 for c in corners):          # 배경색이 칠해진 그림 → 귀퉁이에서 같은 색을 지워 나간다
        bg = Counter(c[:3] for c in corners).most_common(1)[0][0]
        seen, stack = set(), [(0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)]
        while stack:
            x, y = stack.pop()
            if (x, y) in seen or not (0 <= x < W and 0 <= y < H):
                continue
            seen.add((x, y))
            if sum(abs(a - b) for a, b in zip(px[x, y][:3], bg)) <= 12:
                px[x, y] = (0, 0, 0, 0)
                stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    for y in range(H):
        for x in range(W):
            p = px[x, y]
            px[x, y] = p[:3] + (255,) if p[3] >= 128 else (0, 0, 0, 0)
    bb = im.getbbox()
    if not bb:
        raise SystemExit(f'{path}: 그림이 비어 있다')
    return im.crop(bb)


def reduce_colors(im, n):
    """가까운 색끼리 합쳐 n 색 이하로 (적게 쓰인 색을 가장 가까운 많이 쓰인 색으로). 가장 진한 색 = OUTLINE"""
    px = im.load()
    cnt = Counter(px[x, y][:3] for y in range(im.height) for x in range(im.width) if px[x, y][3])
    dist = lambda a, b: sum((p - q) ** 2 for p, q in zip(a, b))
    keep = dict(cnt)
    while len(keep) > n:
        weak = min(keep, key=lambda c: keep[c])
        near = min((c for c in keep if c != weak), key=lambda c: dist(c, weak))
        keep[near] += keep.pop(weak)
    darkest = min(keep, key=sum)
    to = {c: (OUTLINE if (k := min(keep, key=lambda q: dist(q, c))) == darkest and sum(darkest) < 200 else k) for c in cnt}
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y][3]:
                px[x, y] = to[px[x, y][:3]] + (255,)
    return im, len(set(to.values()))


def make_icon(src):
    fig, n = reduce_colors(load(src), COLORS)
    if fig.width > SIZE or fig.height > SIZE:
        raise SystemExit(f'{src}: 그림 {fig.width}x{fig.height} — 16칸보다 크다. "/pixelbanana 14 ..." 로 다시 그릴 것')
    if fig.width > MAX_FIG or fig.height > MAX_FIG:
        print(f'⚠️ 그림 {fig.width}x{fig.height} — {MAX_FIG}x{MAX_FIG} 보다 크다. 둘레 1칸이 비지 않아 슬롯 테두리에 붙어 보인다. "/pixelbanana 14 ..." 로 그리면 맞는다')
    ic = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    ic.alpha_composite(fig, ((SIZE - fig.width) // 2, (SIZE - fig.height) // 2))
    return ic, fig.size, n


def cmd_icon(a):
    if a.id not in IDS:
        raise SystemExit(f'--id 는 {", ".join(IDS)} 중 하나')
    raw = os.path.join(HERE, 'raw', f'{a.id}.png')
    os.makedirs(os.path.dirname(raw), exist_ok=True)
    ic, (w, h), n = make_icon(a.png)             # 규칙에 안 맞으면 여기서 멈추고 아무것도 남기지 않는다
    if os.path.abspath(a.png) != os.path.abspath(raw):
        shutil.copyfile(a.png, raw)                 # pixelbanana 원본을 저장소에 남겨 다시 가져올 수 있게
    os.makedirs(OUT, exist_ok=True)
    ic.save(os.path.join(OUT, f'{a.id}.png'))
    print(f'icon {a.id}: 그림 {w}x{h} · 색 {n} → game/art/icons/{a.id}.png')


def cmd_preview(a):
    Z, cell = 4, SIZE * 4 + 12
    sheet = Image.new('RGBA', (cell * len(IDS) + 8, cell + 8), (0x1c, 0x06, 0x0e, 255))
    for i, k in enumerate(IDS):
        x, y = 4 + i * cell, 4
        sheet.paste(SLOT_LINE + (255,), (x + 2, y + 2, x + cell - 2, y + cell - 2))
        sheet.paste(SLOT_BG + (255,), (x + 4, y + 4, x + cell - 4, y + cell - 4))
        p = os.path.join(OUT, f'{k}.png')
        if os.path.exists(p):
            ic = Image.open(p).convert('RGBA').resize((SIZE * Z, SIZE * Z), Image.NEAREST)
            sheet.alpha_composite(ic, (x + 6, y + 6))
    sheet.convert('RGB').save(os.path.join(HERE, 'preview.png'))
    have = [k for k in IDS if os.path.exists(os.path.join(OUT, f'{k}.png'))]
    print(f'preview: {len(have)}/{len(IDS)} 종 ({", ".join(have) or "없음"}) → art/pixelbanana/preview.png')


def cmd_selftest(a):
    import tempfile
    im = Image.new('RGBA', (20, 20), (128, 128, 128, 255))          # 회색 배경 + 10색 그림 + 진한 외곽
    for y in range(4, 16):
        for x in range(5, 15):
            edge = x in (5, 14) or y in (4, 15)
            im.putpixel((x, y), (20, 10, 15, 255) if edge else (200 + x % 10, 60 + y * 3, 40, 255))
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 't.png'); im.save(p)
        ic, size, n = make_icon(p)
    px = [ic.getpixel((x, y)) for y in range(SIZE) for x in range(SIZE)]
    assert ic.size == (SIZE, SIZE) and size == (10, 12), (ic.size, size)
    assert ic.getpixel((0, 0))[3] == 0 and ic.getpixel((3, 2)) == OUTLINE + (255,)    # 배경 지움 · 외곽선 색 · 가운데 놓임
    assert len({q for q in px if q[3]}) <= COLORS and all(q[3] in (0, 255) for q in px)
    print('selftest ok')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('cmd', choices=['icon', 'preview', 'selftest'])
    ap.add_argument('png', nargs='?')
    ap.add_argument('--id')
    a = ap.parse_args()
    if a.cmd == 'icon' and not (a.png and a.id):
        ap.error('icon 은 <png> 와 --id 가 필요하다')
    {'icon': cmd_icon, 'preview': cmd_preview, 'selftest': cmd_selftest}[a.cmd](a)
