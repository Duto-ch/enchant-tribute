"""Title screen layers -> game/art/title/<pc|ph>_<sky|far|mid|near|front>.png. The sky with the eclipse is one still picture;
the other layers repeat sideways without a seam (game/play.js scrolls them). One image pixel = one art pixel. Run: python3 art/title/layers.py"""
import math, os
import numpy as np
from PIL import Image, ImageDraw
R = np.random.RandomState
OUT = os.path.join(os.path.dirname(__file__), '../../game/art/title')
B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47
SKY = [(10, 3, 8), (38, 5, 16), (92, 8, 26), (164, 18, 34), (226, 70, 44), (255, 190, 120)]

def noise(h, w, s, seed, wrap=False):
    n = max(1, round(w / s)) if wrap else 0
    g = R(seed).rand(h // s + 2, (n if wrap else w // s) + 2)
    y, x = np.mgrid[0:h, 0:w].astype(float); y /= s; x = x * n / w if wrap else x / s
    if wrap: g[:, n] = g[:, 0]
    y0, x0 = y.astype(int), x.astype(int); fy, fx = y - y0, x - x0
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    return (g[y0, x0] * (1 - fx) + g[y0, x0 + 1] * fx) * (1 - fy) + (g[y0 + 1, x0] * (1 - fx) + g[y0 + 1, x0 + 1] * fx) * fy

def dither(a, s=16):
    h, w = a.shape[:2]; b = np.tile(B4, (h // 4 + 1, w // 4 + 1))[:h, :w]
    return np.round((a + b[..., None] * s) / s) * s

def save(a, name, mask=None):
    a = np.clip(a, 0, 255)
    if mask is not None: a = np.dstack([a, mask * 255])
    im = Image.fromarray(a.astype('uint8')); im.save(f'{OUT}/{name}.png', optimize=True)

def sky(h, w, cx, cy, r, seed, name):
    y, x = np.mgrid[0:h, 0:w].astype(float); d = np.hypot(x - cx, y - cy); th = np.arctan2(y - cy, x - cx)
    ray = noise(1, 720, 14, seed)[0] * .6 + noise(1, 720, 4, seed + 1)[0] * .4; ry = ray[((th + np.pi) / (2 * np.pi) * 719).astype(int)]
    cl = noise(h, w * 4, 26, seed + 2)[:, ::4] * .6 + noise(h * 3, w, 9, seed + 4)[::3] * .4
    t = .13 + .62 * np.exp(-(d - r) / (r * 1.15)) * (.62 + .6 * ry) + .42 * np.exp(-np.abs(d - r) / 2.6) + .20 * (cl - .45) * np.clip(d / r, 0, 2)
    t = np.clip(t, 0, .9999) * (len(SKY) - 1); i = t.astype(int); f = (t - i)[..., None]; C = np.array(SKY, float)
    a = dither(C[i] * (1 - f) + C[np.minimum(i + 1, len(SKY) - 1)] * f)
    a[d < r] = (5, 2, 5); a[(d < r) & (d > r - 1.2) & (ry > .45)] = (120, 14, 28)
    save(a, name)

class Wrap:   # a mask whose right edge continues at its left edge
    def __init__(s, h, w): s.h, s.w = h, w; s.im = Image.new('L', (w, h)); s.d = ImageDraw.Draw(s.im)
    def poly(s, p):
        for o in (-s.w, 0, s.w): s.d.polygon([(x + o, y) for x, y in p], fill=255)
    def rect(s, x0, y0, x1, y1):
        for o in (-s.w, 0, s.w): s.d.rectangle([x0 + o, y0, x1 + o, y1], fill=255)
    def line(s, *p):
        for o in (-s.w, 0, s.w): s.d.line([(x + o, y) for x, y in p], fill=255)
    def tower(s, x, b, H, sp, base):
        s.rect(x - b, base - H, x + b, s.h); s.rect(x - b - 1, base - H, x + b + 1, base - H + 2)
        s.poly([(x - b - 1, base - H), (x + b + 1, base - H), (x, base - H - sp)]); s.line((x, base - H - sp - 3), (x, base - H))
        if b > 3:
            for t in (-1, 1): s.poly([(x + t * b, base - H * .72 - 6), (x + t * (b + 2), base - H * .72), (x + t * (b + 2), s.h), (x + t * b, s.h)])
    def keep(s, x, base, k):   # the main castle: five towers
        for dx, b, H, sp in ((0, 7, 74, 34), (-15, 4, 52, 20), (14, 5, 46, 24), (29, 3, 34, 16), (-30, 5, 30, 18)): s.tower(x + dx * k, int(b * k), H * k, sp * k, base)
    def clusters(s, rr, at, n, spread, hi, k, base):
        for c, m in at:
            for _ in range(n):
                dx = rr.normal(0, spread); H = max(6, hi * m * math.exp(-(dx / (spread * 1.25)) ** 2) * rr.uniform(.45, 1)); b = rr.randint(1, 5)
                s.tower(c + dx, b * k, H, (b * 3 + rr.randint(4, 12)) * k, base)
    def hill(s, top):
        for x in range(s.w): s.rect(x, int(top[x]), x, s.h)
    def mask(s): return np.asarray(s.im) > 0

def castles(name, h, m, base, body, fog, rim, seed, extra=None):
    w = m.shape[1]; y = np.mgrid[0:h, 0:w][0]
    a = np.zeros((h, w, 3)) + np.array(body, float)
    a += (np.clip((y - (base - 40)) / 46, 0, 1) * (.35 + .65 * noise(h, w, 15, seed, True)))[..., None] * np.array(fog)
    a[m & ~np.roll(m, 1, 1) & (y < base)] = rim
    if extra: extra(a, m, y)
    save(a, name, m)

def make(p, h, wsky, cx, cy, r, base, k, W, seed):
    sky(h, wsky, cx, cy, r, seed, p + '_sky')
    # far: thin pale spires in the red haze
    w = W[0]; c = Wrap(h, w); rr = R(seed + 20); c.clusters(rr, [(w * q, m) for q, m in ((.12, .8), (.42, 1), (.63, .7), (.88, .95))], int(9 * k + 2), w * .07, 58 * k, k * .8, base - 6)
    c.hill(base - 9 + 12 * noise(1, w, 34, seed + 22, True)[0]); castles(p + '_far', h, c.mask(), base - 6, (58, 9, 22), (66, 10, 22), (84, 14, 30), seed + 21)
    # mid: the castle's outer towers
    w = W[1]; c = Wrap(h, w); rr = R(seed + 30); c.clusters(rr, [(cx, 1), (cx + w * .36, .8), (cx + w * .68, .95)], int(13 * k + 3), w * .085, 76 * k, k, base - 2)
    c.hill(base - 1 + 10 * noise(1, w, 26, seed + 32, True)[0]); castles(p + '_mid', h, c.mask(), base - 2, (32, 5, 14), (34, 5, 12), (92, 15, 30), seed + 31)
    # near: the main castle, in front of the eclipse when the title opens; one lit window
    w = W[2]; c = Wrap(h, w); rr = R(seed + 40); c.clusters(rr, [(cx, .7), (cx + w * .33, .75), (cx + w * .62, 1)], int(10 * k + 3), w * .055, 62 * k, k, base + 8); c.keep(cx, base + 8, k); c.keep(cx + w * .56, base + 14, k * .8)
    top = (base + 6 + 8 * noise(1, w, 17, seed + 41, True)[0]).astype(int)
    c.hill(top)
    def windows(a, m, y):
        q = R(seed + 42)
        for _ in range(int(w * .12)):
            X, Y = q.randint(1, w - 1), int(base - q.uniform(-2, 40) * k)
            if m[Y:Y + 2, X - 1:X + 2].all(): a[Y:Y + 2, X] = (120, 20, 30)
        X, Y = cx - 1, int(base + 8 - 56 * k); a[Y - 3:Y + 5, X - 2:X + 4] = (58, 20, 12); a[Y:Y + 3, X:X + 2] = (255, 206, 110); a[Y - 1, X:X + 2] = (230, 130, 50)
        for i in range(w): a[top[i] + 1:, i] = (5, 2, 5)
    castles(p + '_near', h, c.mask(), base + 8, (12, 3, 9), (0, 0, 0), (104, 17, 32), seed + 43, windows)
    # front: dead trees, crosses and a broken fence on the nearest ridge
    w = W[3]; c = Wrap(h, w); rr = R(seed + 50); top = base + 11 + 9 * noise(1, w, 40, seed + 51, True)[0]
    c.hill(top)
    g = lambda x: top[int(x) % w] + 1
    def branch(x, y, an, L, n):
        x2, y2 = x + math.cos(an) * L, y - math.sin(an) * L; c.line((x, y), (x2, y2))
        if n > 2: c.line((x + 1, y), (x2 + 1, y2))
        if n:
            for t in (-1, 1): branch(x2, y2, an + t * rr.uniform(.3, .75), L * rr.uniform(.6, .8), n - 1)
    for q in (.17, .58, .86): branch(w * q, g(w * q), math.pi / 2 + rr.uniform(-.15, .15), rr.uniform(11, 15) * k, 4)
    for q in (.05, .09, .33, .36, .70, .96):
        x = int(w * q); y = g(x); H = rr.randint(7, 11); c.rect(x, y - H, x + 1, y); c.rect(x - 2, y - H + 2, x + 3, y - H + 3)
    for x in range(int(w * .42), int(w * .52), 4):
        y = g(x); H = rr.randint(6, 9); c.rect(x, y - H, x, y); c.rect(x, y - 5, x + 4, y - 5)
    m = c.mask(); a = np.zeros((h, w, 3)) + (3, 1, 4); a[m & ~np.roll(m, 1, 1) & ~np.roll(m, -1, 1)] = (12, 3, 8); save(a, p + '_front', m)

os.makedirs(OUT, exist_ok=True)
make('pc', 180, 480, 240, 56, 40, 122, 1, (400, 480, 560, 520), 3)
make('ph', 211, 212, 106, 62, 31, 124, .72, (260, 300, 340, 320), 7)
