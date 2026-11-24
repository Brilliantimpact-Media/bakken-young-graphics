#!/usr/bin/env python3
"""Brilliant Impact's pages, stickers and logo pieces, all drawn here.

The looks come from their Canva designs and whiteboard (November 2026): low-poly purple pages,
grainy blurred gradients, pastel gradients with sparkles, a red-white-blue watercolor wash and
scrapbook paper, with teal brush highlights, blue brush arrows, marker scribbles and line drawings.
Nothing is taken from Canva: every page and sticker is drawn by this script, in their brand colors
(#5b5b5b grey, #e248e1 magenta, #01f3ff cyan, #7f54c2 purple, #0595ce blue).

The logo is their own (assets/brilliant-impact/logo-color.png).

Run once when the art changes:
    python3 src/brilliant-impact/make-art.py
"""
import json, math, pathlib, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import Delaunay

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
A = ROOT/'assets/brilliant-impact'; OUT = ROOT/'brilliant-impact'
W, H = 1080, 1350
GREY, MAGENTA, CYAN, PURPLE, BLUE = (91, 91, 91), (226, 72, 225), (1, 243, 255), (127, 84, 194), (5, 149, 206)
TEAL = (98, 205, 214)          # the brush highlight: cyan, softened the way it reads on their pages
ARROW = (79, 132, 178)         # the blue of their brush arrows

def art(*p):
    d = OUT.joinpath('art', *p); d.parent.mkdir(parents=True, exist_ok=True); return d
def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
def grain(im, amount=10, seed=1):
    rng = np.random.default_rng(seed)
    a = np.asarray(im.convert('RGB')).astype(np.int16)
    a = a + rng.normal(0, amount, a.shape[:2])[..., None].astype(np.int16)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

# ---------- pages ----------
def lowpoly(name, colour_at, seed, step=150):
    """Triangles over a jittered grid, each filled with the colour field at its centre."""
    rng = random.Random(seed)
    pts = []
    for y in range(-step, H + step * 2, step):
        for x in range(-step, W + step * 2, step):
            pts.append((x + rng.uniform(-0.42, 0.42) * step, y + rng.uniform(-0.42, 0.42) * step))
    pts = np.array(pts)
    tri = Delaunay(pts)
    im = Image.new('RGB', (W, H), (255, 255, 255)); d = ImageDraw.Draw(im)
    for t in tri.simplices:
        p = pts[t]; cx, cy = p[:, 0].mean() / W, p[:, 1].mean() / H
        c = colour_at(cx, cy, rng.uniform(-1, 1))
        # each facet catches the light a little differently, so the triangles read even where pale
        f = 1 + rng.uniform(-0.045, 0.035)
        c = tuple(max(0, min(255, round(v * f))) for v in c)
        d.polygon([tuple(q) for q in p], fill=c, outline=c)
    grain(im, 3, seed).save(art('pages', name + '.jpg'), quality=90)

def deep(cx, cy, j):
    # their carousel pages: deep violet in the top right corner, magenta through the middle,
    # fading to near white at the lower left
    t = max(0, min(1, (cx * 0.9 + (1 - cy) * 1.1) / 2 - 0.08 + j * 0.07))
    stops = [(0, (252, 249, 255)), (0.45, (240, 215, 250)), (0.62, (226, 140, 240)), (0.78, (178, 64, 226)), (0.9, (112, 34, 205)), (1, (62, 24, 170))]
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        if t <= b: return mix(ca, cb, (t - a) / (b - a))
    return stops[-1][1]
def band(cx, cy, j):
    # a dark violet band across the top, washing out to white below (their closing slide)
    t = max(0, min(1, (1 - cy * 1.7) + j * 0.08))
    return deep(0.5 + t * 0.5, 1 - t, 0)
def lavender(cx, cy, j):
    # their tips carousel: mostly white, soft lavender in the top corners and along the foot
    e = max(1 - cy * 3.2, (cy - 0.78) * 3, 0) + j * 0.12
    t = max(0, min(1, e))
    return mix((248, 247, 255), (176, 158, 238), t)

def blobs(name, colours, base, seed, noise=14, blur=150):
    """Soft blurred colour clouds with film grain: their gradient quote pages."""
    rng = random.Random(seed)
    im = Image.new('RGB', (W, H), base); d = ImageDraw.Draw(im)
    for c, x, y, r in colours:
        r = r * rng.uniform(0.9, 1.1)
        d.ellipse([x * W - r, y * H - r, x * W + r, y * H + r], fill=c)
    im = im.filter(ImageFilter.GaussianBlur(blur))
    grain(im, noise, seed).save(art('pages', name + '.jpg'), quality=90)

def lines_overlay(im, seed, colour=(255, 255, 255, 70), corner='tr'):
    """Fine contour lines in one corner, like the topographic lines on their gradient pages."""
    lay = Image.new('RGBA', im.size); d = ImageDraw.Draw(lay)
    cx, cy = (W * 0.95, H * 0.05) if corner == 'tr' else (W * 0.05, H * 0.95)
    rng = random.Random(seed)
    for k in range(14):
        r = 120 + k * 26; pts = []
        for a in range(0, 361, 4):
            t = math.radians(a); w = r + 18 * math.sin(t * 3 + k * 0.4) + 10 * math.sin(t * 5 + seed)
            pts.append((cx + w * math.cos(t) * 1.15, cy + w * math.sin(t)))
        d.line(pts, fill=colour, width=2)
    return Image.alpha_composite(im.convert('RGBA'), lay).convert('RGB')

def watercolor(name, seed):
    """Red, white and blue washes bleeding into each other on white paper."""
    rng = random.Random(seed)
    im = Image.new('RGB', (W, H), (255, 255, 255))
    for col, cx, cy in [((236, 120, 128), 0.12, 0.1), ((241, 150, 150), 0.18, 0.62), ((150, 180, 240), 0.88, 0.45), ((170, 196, 246), 0.9, 0.92), ((233, 110, 122), 0.25, 0.95)]:
        lay = Image.new('L', (W, H), 0); d = ImageDraw.Draw(lay)
        for _ in range(40):
            r = rng.uniform(80, 260); x = (cx + rng.gauss(0, 0.13)) * W; y = (cy + rng.gauss(0, 0.12)) * H
            d.ellipse([x - r, y - r * 0.8, x + r, y + r * 0.8], fill=rng.randint(70, 160))
        lay = lay.filter(ImageFilter.GaussianBlur(60))
        im = Image.composite(Image.new('RGB', (W, H), col), im, lay)
    # a pale white cloud across the middle keeps the quote readable
    lay = Image.new('L', (W, H), 0); ImageDraw.Draw(lay).ellipse([W * -0.05, H * 0.2, W * 0.95, H * 0.68], fill=150)
    im = Image.composite(Image.new('RGB', (W, H), (255, 255, 255)), im, lay.filter(ImageFilter.GaussianBlur(120)))
    grain(im, 4, seed).save(art('pages', name + '.jpg'), quality=90)

def paper(name, seed):
    """Warm off-white scrapbook paper with a faint fibre texture."""
    rng = np.random.default_rng(seed)
    base = np.ones((H, W, 3)) * np.array([236, 231, 225])
    fib = Image.fromarray((rng.normal(128, 40, (H // 3, W // 3))).clip(0, 255).astype(np.uint8)).resize((W, H)).filter(ImageFilter.GaussianBlur(1.2))
    a = base + (np.asarray(fib)[..., None] - 128) * 0.06
    grain(Image.fromarray(a.clip(0, 255).astype(np.uint8)), 3, seed).save(art('pages', name + '.jpg'), quality=90)

# ---------- stickers ----------
def canvas(w, h): return Image.new('RGBA', (w, h)), None
def save(im, name, themes=None):
    im = im.crop(im.getbbox()) if im.getbbox() else im
    im.save(art('stickers', name + '.png'))
    STICKERS.append({ 'file': name + '.png', **({'themes': themes} if themes else {}) })
STICKERS = []

def brush_stroke(d, pts, width, colour, rng, bristles=26, alpha=(150, 235), gap=0.18):
    """A dry brush: many thin bristles along one path, some running out early."""
    n = len(pts)
    for b in range(bristles):
        off = (b / (bristles - 1) - 0.5) * width
        a = rng.randint(*alpha); w = rng.randint(3, 7)
        start = int(n * rng.uniform(0, gap * 0.4)); end = int(n * (1 - rng.uniform(0, gap)))
        seg = []
        for i in range(start, end):
            (x0, y0), (x1, y1) = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
            nx, ny = -(y1 - y0), x1 - x0; L = math.hypot(nx, ny) or 1
            j = rng.uniform(-1.2, 1.2)
            seg.append((pts[i][0] + nx / L * (off + j), pts[i][1] + ny / L * (off + j)))
        if len(seg) > 1: d.line(seg, fill=colour + (a,), width=w, joint='curve')

def highlight(name, seed, w=820, h=170, passes=2, tilt=-0.05, colour=TEAL):
    """Their teal brush highlight that sits under an accent word."""
    rng = random.Random(seed); im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im)
    for p in range(passes):
        y0 = h * (0.38 + p * 0.22)
        pts = [(x, y0 + tilt * (x - w / 2) + 6 * math.sin(x / 90 + p + seed)) for x in range(30, w - 30, 6)]
        brush_stroke(d, pts, h * 0.34, colour, rng, bristles=34)
    save(im, name, ['accent'])

def arrow(name, seed, w=520, h=150, colour=ARROW):
    """A brush arrow pointing right, like the ones leading into their headlines."""
    rng = random.Random(seed); im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im)
    y = h * 0.55
    shaft = [(x, y + 5 * math.sin(x / 70 + seed)) for x in range(10, w - 50, 5)]
    brush_stroke(d, shaft, 34, colour, rng, bristles=18, gap=0.05)
    tip = (w - 20, y)
    for side in (-1, 1):
        pts = [(tip[0] - t * 95, tip[1] + side * t * 62) for t in np.linspace(0, 1, 30)]
        brush_stroke(d, pts[::-1], 26, colour, rng, bristles=14, gap=0.05)
    save(im, name, ['arrow'])

def zigzag(name, seed, colour=TEAL):
    """A zigzag brush arrow pointing right: the last stroke runs up into an open arrowhead."""
    rng = random.Random(seed); im = Image.new('RGBA', (560, 220)); d = ImageDraw.Draw(im)
    knots = [(30, 120), (110, 165), (200, 95), (290, 155), (380, 85), (505, 110)]
    pts = [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t) for (x0, y0), (x1, y1) in zip(knots, knots[1:]) for t in np.linspace(0, 1, 24)]
    brush_stroke(d, pts, 26, colour, rng, bristles=16, gap=0.01)
    (x0, y0), tip = knots[-2], knots[-1]
    back = math.atan2(y0 - tip[1], x0 - tip[0])
    for side in (-1, 1):
        # from the tip outwards, starting a little past it so the two sides and the shaft meet
        a = back + side * 0.72
        brush_stroke(d, [(tip[0] + 10 + math.cos(a) * t, tip[1] + math.sin(a) * t) for t in np.linspace(-8, 100, 30)], 24, colour, rng, bristles=14, gap=0.03)
    save(im, name, ['arrow'])

def scribble_circle(name, seed, colour, w=520, h=260):
    """A loose marker loop drawn around a word, going round a little more than once."""
    rng = random.Random(seed); im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im)
    pts = []
    for a in np.linspace(-0.3, 2 * math.pi + 0.5, 220):
        r = 1 + 0.05 * math.sin(a * 3 + seed)
        pts.append((w / 2 + (w / 2 - 22) * r * math.cos(a), h / 2 + (h / 2 - 22) * r * math.sin(a) + a * 3))
    d.line(pts, fill=colour + (235,), width=9, joint='curve')
    save(im, name, ['accent'])

def hatch(name, seed, colour=GREY):
    """Crossed marker hatching, their scrapbook doodle."""
    rng = random.Random(seed); im = Image.new('RGBA', (420, 280)); d = ImageDraw.Draw(im)
    for i in range(7):
        x = 40 + i * 50
        d.line([(x + rng.uniform(-6, 6), 30), (x - 30 + rng.uniform(-6, 6), 250)], fill=colour + (230,), width=16)
    for i in range(5):
        y = 60 + i * 42
        d.line([(10, y + rng.uniform(-5, 5)), (400, y - 18 + rng.uniform(-5, 5))], fill=colour + (230,), width=15)
    save(im, name, ['scrapbook'])

def sparkle(d, cx, cy, r, colour=(255, 255, 255, 255)):
    pts = []
    for k in range(8):
        a = k * math.pi / 4 - math.pi / 2; rr = r if k % 2 == 0 else r * 0.18
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=colour)

def sparkles(name, specs, w, h, themes):
    im = Image.new('RGBA', (w * 2, h * 2)); d = ImageDraw.Draw(im)
    for x, y, r in specs: sparkle(d, x * 2, y * 2, r * 2)
    im = im.resize((w, h), Image.LANCZOS)
    glow = im.filter(ImageFilter.GaussianBlur(6))
    save(Image.alpha_composite(glow, im), name, themes)

def orbit(name):
    im = Image.new('RGBA', (1600, 700)); d = ImageDraw.Draw(im)
    d.ellipse([20, 20, 1580, 680], outline=(255, 255, 255, 235), width=7)
    save(im.rotate(-22, expand=True, resample=Image.BICUBIC), name, ['quote'])

def social(name, colour=BLUE):
    """Heart, comment, save and share in outline: the 'comment on this post' slide."""
    s = 2; im = Image.new('RGBA', (300 * s, 300 * s)); d = ImageDraw.Draw(im); c = colour + (255,); lw = 9 * s
    def heart(x, y, r):
        pts = [(x + r * 16 * math.sin(t) ** 3 / 17, y - r * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17) for t in np.linspace(0, 2 * math.pi, 120)]
        d.line(pts + [pts[0]], fill=c, width=lw, joint='curve')
    heart(75 * s, 70 * s, 55 * s)
    d.ellipse([170 * s, 22 * s, 270 * s, 122 * s], outline=c, width=lw)
    d.polygon([(180 * s, 100 * s), (172 * s, 132 * s), (205 * s, 117 * s)], fill=c)
    d.line([(35 * s, 170 * s), (35 * s, 275 * s), (75 * s, 240 * s), (115 * s, 275 * s), (115 * s, 170 * s), (35 * s, 170 * s)], fill=c, width=lw, joint='curve')
    d.line([(170 * s, 225 * s), (275 * s, 170 * s), (240 * s, 280 * s), (215 * s, 235 * s), (170 * s, 225 * s)], fill=c, width=lw, joint='curve')
    d.line([(215 * s, 235 * s), (275 * s, 170 * s)], fill=c, width=lw)
    save(im.resize((300, 300), Image.LANCZOS), name, ['engage'])

def quote_marks(name, colour=(240, 140, 160)):
    """Two big rounded closing quote marks: a round head with a tail curling down to the left."""
    s = 2; im = Image.new('RGBA', (360 * s, 260 * s)); d = ImageDraw.Draw(im)
    for x0 in (30, 200):
        cx, cy, r = (x0 + 62) * s, 80 * s, 58 * s
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=colour + (235,))
        outer = [(cx + r * math.cos(t) * (1 + 0.25 * (t / math.pi)), cy + r * math.sin(t) * (1 + 1.6 * (t / math.pi))) for t in np.linspace(0, math.pi * 0.62, 30)]
        inner = [(cx + r * 0.45 * math.cos(t), cy + r * 0.2 + r * 0.9 * math.sin(t)) for t in np.linspace(math.pi * 0.55, 0, 20)]
        d.polygon(outer + inner, fill=colour + (235,))
    save(im.resize((360, 260), Image.LANCZOS), name, ['quote'])

def fine_waves(name, colour=PURPLE):
    """Bundles of fine parallel curves, the line work in the corners of their tips carousel."""
    s = 2; im = Image.new('RGBA', (900 * s, 260 * s)); d = ImageDraw.Draw(im)
    for k in range(16):
        pts = [(x * s, (170 - k * 7 + 60 * math.sin(x / 150 + k * 0.08) - x * 0.06) * s) for x in range(0, 901, 6)]
        d.line(pts, fill=colour + (200 - k * 6,), width=2 * s, joint='curve')
    save(im.resize((900, 260), Image.LANCZOS), name, ['lines'])

def soundwave(name, seed, colour=(60, 60, 60)):
    rng = random.Random(seed); im = Image.new('RGBA', (560, 220)); d = ImageDraw.Draw(im)
    pts = []
    for i in range(70):
        x = 20 + i * 7.5; amp = 85 * math.sin(i / 70 * math.pi) * rng.uniform(0.5, 1)
        pts.append((x, 110 + (amp if i % 2 else -amp)))
    d.line(pts, fill=colour + (230,), width=3, joint='curve')
    save(im, name, ['scrapbook'])

def dashed_arrow(name, colour=(80, 80, 80)):
    s = 2; im = Image.new('RGBA', (260 * s, 420 * s)); d = ImageDraw.Draw(im)
    path = [(60 + 150 * math.sin(t * 1.6), 20 + t * 330) for t in np.linspace(0, 1, 90)]
    for i in range(0, len(path) - 4, 8): d.line([(x * s, y * s) for x, y in path[i:i + 5]], fill=colour + (255,), width=9 * s)
    tx, ty = path[-1]
    d.line([((tx - 50) * s, (ty - 28) * s), (tx * s, ty * s), ((tx - 8) * s, (ty - 60) * s)], fill=colour + (255,), width=9 * s, joint='curve')
    save(im.resize((260, 420), Image.LANCZOS), name, ['scrapbook'])

def megaphone(name, colour=GREY):
    """A megaphone in line drawing, for announcements (their scrapbook posts use a photo of one)."""
    s = 2; im = Image.new('RGBA', (420 * s, 300 * s)); d = ImageDraw.Draw(im); c = colour + (255,); lw = 10 * s
    P = lambda *p: [(x * s, y * s) for x, y in p]
    d.line(P((60, 120), (250, 40), (250, 260), (60, 180), (60, 120)), fill=c, width=lw, joint='curve')
    d.ellipse([228 * s, 36 * s, 272 * s, 264 * s], outline=c, width=lw)
    d.rectangle([22 * s, 112 * s, 62 * s, 188 * s], outline=c, width=lw)
    d.line(P((95, 168), (120, 250), (165, 238), (150, 190)), fill=c, width=lw, joint='curve')
    for i, (a, b) in enumerate([((300, 80), (370, 40)), ((310, 150), (395, 150)), ((300, 220), (370, 260))]):
        d.line(P(a, b), fill=colour[:3] + (255,), width=lw)
    save(im.resize((420, 300), Image.LANCZOS), name, ['announce'])

def notebook(name):
    s = 2; im = Image.new('RGBA', (360 * s, 420 * s)); d = ImageDraw.Draw(im)
    P = lambda *p: [(x * s, y * s) for x, y in p]
    d.rectangle([40 * s, 30 * s, 300 * s, 400 * s], fill=(250, 248, 242, 255), outline=(150, 150, 150, 255), width=4 * s)
    for y in range(90, 390, 26): d.line(P((60, y), (285, y)), fill=(170, 200, 230, 255), width=2 * s)
    for y in range(45, 400, 28): d.ellipse([28 * s, (y - 7) * s, 52 * s, (y + 7) * s], outline=(90, 90, 90, 255), width=3 * s)
    d.polygon(P((250, 60), (285, 70), (150, 370), (118, 360)), fill=(240, 196, 60, 255), outline=(150, 110, 20, 255))
    d.polygon(P((118, 360), (150, 370), (124, 400)), fill=(232, 200, 160, 255))
    d.polygon(P((131, 385), (140, 388), (124, 400)), fill=(60, 60, 60, 255))
    d.polygon(P((250, 60), (285, 70), (291, 52), (258, 42)), fill=(230, 140, 160, 255))
    shadow = Image.new('RGBA', im.size); ImageDraw.Draw(shadow).rectangle([48 * s, 40 * s, 310 * s, 412 * s], fill=(0, 0, 0, 70))
    im = Image.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(10 * s)), im)
    save(im.resize((360, 420), Image.LANCZOS), name, ['scrapbook'])

def bulb_doodle(name, colour=PURPLE):
    s = 2; im = Image.new('RGBA', (240 * s, 340 * s)); d = ImageDraw.Draw(im); c = colour + (255,); lw = 9 * s
    d.arc([40 * s, 30 * s, 200 * s, 190 * s], 140, 400, fill=c, width=lw)
    d.line([(60 * s, 165 * s), (88 * s, 225 * s), (152 * s, 225 * s), (180 * s, 165 * s)], fill=c, width=lw, joint='curve')
    for y in (245, 268): d.line([(90 * s, y * s), (150 * s, y * s)], fill=c, width=lw)
    for a in range(-150, -20, 32):
        t = math.radians(a); d.line([(120 * s + 112 * s * math.cos(t), 110 * s + 112 * s * math.sin(t)), (120 * s + 140 * s * math.cos(t), 110 * s + 140 * s * math.sin(t))], fill=c, width=lw)
    save(im.resize((240, 340), Image.LANCZOS), name, ['idea'])

def footer_line(name):
    """The thin blue-to-purple line their logo sits on at the foot of every graphic."""
    im = Image.new('RGBA', (1000, 8)); px = im.load()
    for x in range(1000):
        c = mix(BLUE, (186, 79, 214), x / 999)
        for y in range(8): px[x, y] = c + (255,)
    im.save(art('stickers', name + '.png')); STICKERS.append({ 'file': name + '.png', 'themes': ['footer'] })

def torn_frame(name):
    """A torn white paper border with a hole in the middle, laid over a photo (scrapbook look)."""
    rng = random.Random(4); w, h = 900, 700
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    def edge(x0, y0, x1, y1, n=70, amp=10):
        return [(x0 + (x1 - x0) * t + rng.uniform(-amp, amp) * (y1 != y0), y0 + (y1 - y0) * t + rng.uniform(-amp, amp) * (x1 != x0)) for t in np.linspace(0, 1, n)]
    outer = edge(10, 10, w - 10, 10) + edge(w - 10, 10, w - 10, h - 10) + edge(w - 10, h - 10, 10, h - 10) + edge(10, h - 10, 10, 10)
    d.polygon(outer, fill=(247, 245, 240, 255))
    inner = edge(60, 55, w - 60, 55, amp=6) + edge(w - 60, 55, w - 60, h - 55, amp=6) + edge(w - 60, h - 55, 60, h - 55, amp=6) + edge(60, h - 55, 60, 55, amp=6)
    hole = Image.new('L', (w, h), 255); ImageDraw.Draw(hole).polygon(inner, fill=0)
    im.putalpha(Image.fromarray(np.minimum(np.asarray(im.getchannel('A')), np.asarray(hole))))
    shadow = Image.new('RGBA', (w, h)); shadow.putalpha(im.getchannel('A').point(lambda a: a * 0.35)); shadow = shadow.filter(ImageFilter.GaussianBlur(8))
    Image.alpha_composite(shadow, im).save(art('stickers', name + '.png')); STICKERS.append({ 'file': name + '.png', 'themes': ['scrapbook', 'frame'] })

# ---------- from their whiteboard (November 2026): crumpled paper, orbs, blue facets, felt marker ----------
def crumple(name, seed):
    """Their grey crumpled paper: big soft facets, each shaded across its width, with paper grain."""
    rng = random.Random(seed); step = 330; pts = []
    for y in range(-step, H + step * 2, step):
        for x in range(-step, W + step * 2, step): pts.append((x + rng.uniform(-0.45, 0.45) * step, y + rng.uniform(-0.45, 0.45) * step))
    pts = np.array(pts); out = np.full((H, W), 236.0); yy, xx = np.mgrid[0:H, 0:W]
    for t in Delaunay(pts).simplices:
        q = pts[t]; m = Image.new('1', (W, H)); ImageDraw.Draw(m).polygon([tuple(v) for v in q], fill=1); m = np.asarray(m)
        if not m.any(): continue
        ang = rng.uniform(0, 2 * math.pi); d = ((xx - q[:, 0].mean()) * math.cos(ang) + (yy - q[:, 1].mean()) * math.sin(ang)) / step
        out[m] = (236 + rng.uniform(-9, 9) + np.clip(d, -1, 1) * 11)[m]
    im = Image.fromarray(np.clip(out, 205, 252).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.4)).convert('RGB')
    grain(im, 4, seed).save(art('pages', name + '.jpg'), quality=90)

def orbs(name, seed):
    """Blurred colour orbs at the edges of a white page, one of them in fine vertical stripes."""
    im = Image.new('RGB', (W, H), (255, 255, 255))
    for c, x, y, rx, ry, b in [((127, 84, 194), 0.96, 0.05, 300, 260, 70), ((5, 149, 206), 0.80, 0.13, 190, 150, 60), ((226, 72, 225), 1.0, 0.24, 120, 130, 60),
                               ((120, 235, 250), 0.98, 0.72, 190, 170, 70), ((5, 149, 206), 1.04, 0.80, 170, 130, 60), ((127, 84, 194), 1.02, 0.88, 110, 70, 50)]:
        lay = Image.new('L', (W, H)); ImageDraw.Draw(lay).ellipse([x * W - rx, y * H - ry, x * W + rx, y * H + ry], fill=205)
        im = Image.composite(Image.new('RGB', (W, H), c), im, lay.filter(ImageFilter.GaussianBlur(b)))
    stripes = Image.new('L', (W, H)); d = ImageDraw.Draw(stripes)
    for x in range(0, W, 14): d.line([(x, 0), (x, H)], fill=120, width=4)
    zone = Image.new('L', (W, H)); ImageDraw.Draw(zone).ellipse([W * 0.62, -H * 0.06, W * 1.2, H * 0.26], fill=255)
    zone = zone.filter(ImageFilter.GaussianBlur(40))
    mask = Image.fromarray((np.asarray(stripes).astype(float) * np.asarray(zone) / 255).astype(np.uint8))
    im = Image.composite(Image.new('RGB', (W, H), (255, 255, 255)), im, mask)
    grain(im, 3, seed).save(art('pages', name + '.jpg'), quality=90)

def rising(cx, cy, j):
    # their blue variant: white above, facets deepening to brand blue and violet along the foot
    t = max(0, min(1, (cy - 0.71) / 0.28 + j * 0.08))
    stops = [(0, (252, 254, 255)), (0.25, (222, 241, 251)), (0.5, (140, 208, 238)), (0.75, (5, 149, 206)), (1, (74, 70, 176))]
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        if t <= b: return mix(ca, cb, (t - a) / (b - a))
    return stops[-1][1]

def felt(name, strokes, w, h, colour, width, themes, alpha=255):
    """Felt-tip marker: smooth strokes with round ends, the way their whiteboard marks are drawn."""
    s = 3; im = Image.new('RGBA', (w * s, h * s)); d = ImageDraw.Draw(im); r = width * s / 2
    for pts in strokes:
        dense = []
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = max(2, int(math.hypot(x1 - x0, y1 - y0) / min(2, width / 5)))
            dense += [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n + 1)]
        for x, y in dense: d.ellipse([x * s - r, y * s - r, x * s + r, y * s + r], fill=colour + (alpha,))
    save(im.resize((w, h), Image.LANCZOS), name, themes)

def block(name, colour, seed=3):
    """A solid marker block to put one word on: overlapping felt passes, slanted, uneven at the ends."""
    rng = random.Random(seed); s = 3; w, h = 800, 210; im = Image.new('RGBA', (w * s, h * s)); d = ImageDraw.Draw(im); r = 25 * s
    for k in range(5):
        y = (38 + k * 33) * s; x0, x1 = (40 + rng.uniform(-14, 18)) * s, (w - 40 + rng.uniform(-18, 14)) * s; rise = 9 * s
        for t in np.linspace(0, 1, 700):
            x = x0 + (x1 - x0) * t; yy = y + rise * (0.5 - t) + 2 * s * math.sin(t * 5 + k)
            d.ellipse([x - r, yy - r, x + r, yy + r], fill=colour + (255,))
    save(im.resize((w, h), Image.LANCZOS), name, ['accent'])

def mesh(name, colour):
    """A wire-mesh ribbon, from the line drawings in their graphic pool."""
    s = 2; w, h = 700, 420; im = Image.new('RGBA', (w * s, h * s)); d = ImageDraw.Draw(im)
    f = lambda u, v: ((40 + u * 620) * s, (210 + 95 * math.sin(u * 5.4 + v * 1.5) * (0.35 + 0.65 * u) + (v - 0.5) * 210 * math.cos(u * 2.6)) * s)
    for v in np.linspace(0, 1, 22): d.line([f(u, v) for u in np.linspace(0, 1, 90)], fill=colour + (150,), width=2 * s)
    for u in np.linspace(0, 1, 34): d.line([f(u, v) for v in np.linspace(0, 1, 24)], fill=colour + (90,), width=s)
    save(im.resize((w, h), Image.LANCZOS), name, ['lines'])

def grid_patch(name, colour):
    im = Image.new('RGBA', (330, 330)); d = ImageDraw.Draw(im)
    for k in range(0, 321, 32):
        d.line([(k + 4, 4), (k + 4, 324)], fill=colour + (150,), width=2); d.line([(4, k + 4), (324, k + 4)], fill=colour + (150,), width=2)
    save(im, name, ['lines'])

# ---------- logo pieces ----------
def logos():
    out = OUT/'brand'; out.mkdir(parents=True, exist_ok=True)
    # their logo file sits on solid white: lift the white out, keeping each colour true
    a = np.asarray(Image.open(A/'logo-color.png').convert('RGB')).astype(np.float64)
    alpha = np.clip((255 - a.min(axis=2)) * 1.6, 0, 255)
    k = np.maximum(alpha, 1)[..., None] / 255
    rgb = np.clip(255 - (255 - a) / k, 0, 255)
    full = Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), 'RGBA'); full = full.crop(full.getbbox())
    white = Image.new('RGBA', full.size, (255, 255, 255, 0)); white.putalpha(full.getchannel('A'))
    full.save(A/'lockup-color.png'); white.save(A/'lockup-white.png')
    # the bulb on its own: the first columns, up to the gap before the lettering
    alpha = np.asarray(full.getchannel('A')); cols = alpha.max(axis=0) > 20
    x = next(i for i in range(10, len(cols)) if not cols[i] and not cols[i + 1:i + 6].any())
    mark = full.crop((0, 0, x, full.height)); mark = mark.crop(mark.getbbox())
    wmark = Image.new('RGBA', mark.size, (255, 255, 255, 0)); wmark.putalpha(mark.getchannel('A'))
    mark.save(A/'mark-color.png'); wmark.save(A/'mark-white.png')
    # the welcome card's logo is the white lockup
    white.save(OUT/'logo.png')

if __name__ == '__main__':
    logos()
    lowpoly('lowpoly', deep, 7); lowpoly('lowpoly-band', band, 11); lowpoly('lavender', lavender, 5, step=170)
    blobs('grain', [((90, 110, 230), 0.15, 0.2, 420), ((160, 110, 240), 0.8, 0.15, 380), ((120, 170, 250), 0.6, 0.6, 420), ((240, 120, 160), 0.12, 0.9, 300), ((150, 120, 235), 0.9, 0.85, 340), ((235, 130, 210), 0.88, 0.4, 220)], (130, 130, 235), 3, noise=16)
    im = Image.open(art('pages', 'grain.jpg')); lines_overlay(im, 3).save(art('pages', 'grain-lines.jpg'), quality=90)
    blobs('pastel', [((250, 214, 150), 0.25, 0.15, 260), ((170, 160, 245), 0.85, 0.2, 320), ((235, 160, 230), 0.5, 0.5, 360), ((180, 170, 240), 0.1, 0.65, 300), ((240, 120, 140), 0.85, 0.92, 280), ((255, 225, 235), 0.45, 0.85, 260)], (238, 214, 240), 9, noise=10, blur=130)
    watercolor('liberty', 2); paper('paper', 6)
    crumple('crumple', 8); orbs('orbs', 4); lowpoly('rising', rising, 13, step=165)
    json.dump({ 'w': W, 'h': H, 'pages': ['lowpoly', 'lowpoly-band', 'lavender', 'grain', 'grain-lines', 'pastel', 'liberty', 'paper', 'crumple', 'orbs', 'rising'] }, open(art('pages', 'index.json'), 'w'))

    highlight('brush-teal', 1); highlight('brush-teal-short', 2, w=520, h=150); highlight('brush-teal-double', 3, w=760, h=230, passes=3); highlight('brush-magenta', 4, colour=MAGENTA)
    arrow('arrow-blue', 2); arrow('arrow-purple', 5, colour=PURPLE); zigzag('zigzag-teal', 3)
    scribble_circle('circle-blue', 1, BLUE); scribble_circle('circle-purple', 2, MAGENTA)
    hatch('hatch-grey', 1); soundwave('soundwave', 2); dashed_arrow('dashed-arrow')
    sparkles('sparkle', [(60, 60, 58)], 120, 120, ['quote', 'sparkle'])
    sparkles('sparkles', [(70, 80, 70), (190, 40, 30), (200, 150, 40)], 260, 210, ['quote', 'sparkle'])
    orbit('orbit'); quote_marks('quote-marks'); social('social-icons'); fine_waves('fine-waves'); fine_waves('fine-waves-blue', BLUE)
    megaphone('megaphone'); notebook('notebook'); bulb_doodle('bulb-doodle'); footer_line('footer-line'); torn_frame('torn-frame')
    block('block-purple', PURPLE); block('block-blue', BLUE)
    felt('arrow-felt', [[(20, 120), (120, 60), (95, 125), (215, 60), (190, 120), (330, 50)], [(262, 34), (332, 48), (302, 112)]], 360, 160, TEAL, 24, ['arrow'])
    felt('check-felt', [[(24, 92), (66, 136), (150, 28)]], 176, 164, PURPLE, 24, ['accent'])
    felt('scribble-ball', [[(150 + (88 + 24 * math.sin(a * 1.7)) * math.cos(a * 1.31), 110 + (62 + 18 * math.cos(a * 2.3)) * math.sin(a * 1.13)) for a in np.linspace(0, 62, 1300)]], 300, 220, BLUE, 3, ['doodle'])
    felt('scribble-magenta', [[(24 + t * 262 + 26 * math.sin(t * 55), 100 + 74 * math.cos(t * 55) * (0.75 + 0.25 * math.sin(t * 9))) for t in np.linspace(0, 1, 900)]], 320, 200, MAGENTA, 5, ['doodle'])
    felt('question-felt', [[(96 + 66 * math.cos(a), 96 + 66 * math.sin(a)) for a in np.linspace(-2.9, 0.9, 60)] + [(104, 182), (98, 226)], [(98, 286), (99, 287)]], 200, 320, (1, 200, 222), 32, ['doodle'])
    mesh('mesh-purple', PURPLE); grid_patch('grid-magenta', MAGENTA)
    # the holiday stickers (make-holiday-stickers.py) stay in the list
    try: holiday = [x for x in json.load(open(art('stickers', 'index.json'))) if 'holiday' in (x.get('themes') or [])]
    except Exception: holiday = []
    json.dump(STICKERS + holiday, open(art('stickers', 'index.json'), 'w'))
    print(len(STICKERS), 'stickers, 11 pages')
