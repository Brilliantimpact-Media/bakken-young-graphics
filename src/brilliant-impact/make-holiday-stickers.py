#!/usr/bin/env python3
"""Year-round holiday stickers for Brilliant Impact, in the style of their whiteboard: loose grey
felt-tip line drawings over a marker fill in one or two of their brand colours, the fill sitting a
little off the lines. No lettering, so each works beside any headline.

The lines are solid and the fills part see-through, so a sticker recoloured in the editor (one
colour over its transparency) keeps its drawing. All drawn here; nothing comes from Canva.

Run:  python3 src/brilliant-impact/make-holiday-stickers.py
It draws the PNGs into brilliant-impact/art/stickers and adds them to index.json, in calendar
order after the stickers already there. make-art.py keeps these entries when it is re-run.
"""
import json, math, pathlib, random
import numpy as np
from PIL import Image, ImageChops, ImageDraw
ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
OUT = ROOT/'brilliant-impact/art/stickers'
N = 1000
GREY, MAGENTA, CYAN, PURPLE, BLUE = (91, 91, 91), (226, 72, 225), (1, 215, 232), (127, 84, 194), (5, 149, 206)
pi, sin, cos = math.pi, math.sin, math.cos

class Art:
    """One sticker: fills first (off the lines by a nudge), then the felt-tip lines."""
    def __init__(s, seed): s.fill_im = Image.new('RGBA', (N, N)); s.ink_im = Image.new('RGBA', (N, N)); s.rng = random.Random(seed)
    def fill(s, pts, colour, dx=-16, dy=18, ang=0.6):
        """a marker fill: overlapping diagonal strokes kept inside the shape"""
        mask = Image.new('L', (N, N)); ImageDraw.Draw(mask).polygon([(x + dx, y + dy) for x, y in pts], fill=255)
        strokes = Image.new('L', (N, N), 150); d = ImageDraw.Draw(strokes); ux, uy = cos(ang), sin(ang)
        for k, t in enumerate(range(-1100, 1100, 46)):
            cx, cy = N/2 - uy*t, N/2 + ux*t
            d.line([(cx - ux*1500, cy - uy*1500), (cx + ux*1500, cy + uy*1500)], fill=178 if k % 2 else 158, width=34)
        a = ImageChops.multiply(mask, strokes)
        lay = Image.new('RGBA', (N, N), colour + (0,)); lay.putalpha(a); s.fill_im = Image.alpha_composite(s.fill_im, lay)
    def ink(s, pts, w=24, close=False, colour=GREY):
        """a felt line with round ends and a slight hand wobble"""
        if close: pts = list(pts) + [pts[0], pts[1]]
        d = ImageDraw.Draw(s.ink_im); ph = s.rng.uniform(0, 6); L = 0; r = w/2
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = max(1, int(math.hypot(x1 - x0, y1 - y0) / 3))
            for k in range(n + 1):
                x, y = x0 + (x1 - x0)*k/n, y0 + (y1 - y0)*k/n; q = L + k*3
                x += 2.6*sin(q/47 + ph); y += 2.6*cos(q/59 + ph)
                d.ellipse([x - r, y - r, x + r, y + r], fill=colour + (255,))
            L += n*3
    def shape(s, pts, colour, w=24, **k): s.fill(pts, colour, **k); s.ink(pts, w, close=True)
    def front(s, pts, colour, w=24, **k):
        """a shape in front: what's behind it is cleared first, so no lines show through"""
        keep = Image.new('L', (N, N), 255); ImageDraw.Draw(keep).polygon(list(pts), fill=0)
        for im in (s.fill_im, s.ink_im): im.putalpha(ImageChops.multiply(im.getchannel('A'), keep))
        s.shape(pts, colour, w, **dict({ 'dx':-6, 'dy':7 }, **k))
    def dot(s, x, y, r, colour=GREY): ImageDraw.Draw(s.ink_im).ellipse([x - r, y - r, x + r, y + r], fill=colour + (255,))
    def save(s, name, label, when):
        im = Image.alpha_composite(s.fill_im, s.ink_im); box = im.getbbox()
        im = im.crop((max(0, box[0] - 6), max(0, box[1] - 6), min(N, box[2] + 6), min(N, box[3] + 6)))
        k = 420 / max(im.size); im.resize((round(im.width*k), round(im.height*k)), Image.LANCZOS).save(OUT/(name + '.png'))
        LIST.append({ 'file': name + '.png', 'themes': ['holiday'], 'label': label, 'when': when })
LIST = []
def arc(cx, cy, rx, ry, a0=0, a1=2*pi, n=90): return [(cx + rx*cos(a0 + (a1 - a0)*i/n), cy + ry*sin(a0 + (a1 - a0)*i/n)) for i in range(n + 1)]
def oval(cx, cy, rx, ry, a=0, n=80): return [(cx + rx*cos(t)*cos(a) - ry*sin(t)*sin(a), cy + rx*cos(t)*sin(a) + ry*sin(t)*cos(a)) for t in np.linspace(0, 2*pi, n)[:-1]]
def heart(cx, cy, r, a=0):
    out = []
    for t in np.linspace(0, 2*pi, 110)[:-1]:
        x, y = r*16*sin(t)**3/17, -r*(13*cos(t) - 5*cos(2*t) - 2*cos(3*t) - cos(4*t))/17
        out.append((cx + x*cos(a) - y*sin(a), cy + x*sin(a) + y*cos(a)))
    return out
def star(cx, cy, r, inner=0.42, n=5, a=0): return [(cx + (r if i % 2 == 0 else r*inner)*sin(a + i*pi/n), cy - (r if i % 2 == 0 else r*inner)*cos(a + i*pi/n)) for i in range(2*n)]
def curve(*p, n=40):
    """a smooth line through the points (Catmull-Rom)"""
    q = [p[0]] + list(p) + [p[-1]]; out = []
    for a, b, c, d in zip(q, q[1:], q[2:], q[3:]):
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(tuple(0.5*(2*b[i] + (c[i] - a[i])*t + (2*a[i] - 5*b[i] + 4*c[i] - d[i])*t*t + (3*b[i] - a[i] - 3*c[i] + d[i])*t**3) for i in (0, 1)))
    return out + [p[-1]]
def rays(s, cx, cy, r0, r1, n, a0=0, a1=2*pi, w=22, colour=GREY):
    for i in range(n):
        a = a0 + (a1 - a0)*i/(n if abs(a1 - a0 - 2*pi) < .01 else n - 1)
        s.ink([(cx + r0*cos(a), cy + r0*sin(a)), (cx + r1*cos(a), cy + r1*sin(a))], w, colour=colour)

# ---------- the year ----------
def new_year(s):
    for i in range(12):
        a = i*pi/6; r0, r1 = (110, 350) if i % 2 == 0 else (130, 240)
        s.ink([(500 + r0*sin(a), 500 - r0*cos(a)), (500 + r1*sin(a), 500 - r1*cos(a))], 26, colour=[PURPLE, MAGENTA, BLUE][i % 3])
        if i % 2 == 0: s.dot(500 + 415*sin(a), 500 - 415*cos(a), 24, [BLUE, PURPLE, MAGENTA][(i//2) % 3])
    s.shape(star(500, 500, 84), CYAN, 18, dx=-8, dy=8)
def valentine(s): s.shape(heart(470, 520, 330, -0.08), MAGENTA); s.front(heart(770, 270, 130, 0.25), PURPLE, 20)
def shamrock(s):
    s.ink(curve((500, 500), (515, 680), (600, 860)), 26)
    for k in range(3):
        a = -pi/2 + (k - 1)*2*pi/3*0.92; s.shape(heart(500 + 190*cos(a), 470 + 190*sin(a), 180, a + pi/2), CYAN, 22)
def palm(s):
    stem = curve((250, 880), (400, 640), (560, 400), (760, 150)); s.ink(stem, 26)
    for i in range(2, 13):
        x, y = stem[int(len(stem)*i/14)]; L = 270 - 13*abs(i - 5)
        for sd in (-1, 1):
            a = -0.98 + sd*(0.72 - i*0.022); tip = (x + L*cos(a), y + L*sin(a)); m = (x + L*.5*cos(a - sd*.12), y + L*.5*sin(a - sd*.12))
            leaf = curve((x, y), m, tip, n=14); back = curve(tip, (x + L*.5*cos(a + sd*.16), y + L*.5*sin(a + sd*.16)), (x, y), n=14)
            s.fill(leaf + back, CYAN, dx=-8, dy=8); s.ink(leaf, 15)
def good_friday(s):
    s.shape([(455, 110), (545, 110), (545, 300), (790, 300), (790, 390), (545, 390), (545, 900), (455, 900), (455, 390), (210, 390), (210, 300), (455, 300)], PURPLE)
    for sd in (-1, 1):
        X = lambda x: 500 + sd*x
        s.front(curve((X(170), 285), (X(250), 280), (X(262), 480), (X(240), 720), (X(160), 690), (X(150), 480), (X(170), 285), n=14)[:-1], MAGENTA, 22)
    s.front(curve((300, 290), (400, 400), (500, 440), (600, 400), (700, 290), (720, 340), (620, 470), (500, 520), (380, 470), (280, 340), (300, 290), n=14)[:-1], MAGENTA, 22)
def easter(s):
    sun = arc(500, 560, 250, 250, pi, 2*pi); s.fill(sun, MAGENTA, dx=0, dy=-10); rays(s, 500, 560, 300, 400, 7, pi*1.06, pi*1.94, 22, MAGENTA)
    s.ink([(500, 190), (500, 500)], 26); s.ink([(415, 275), (585, 275)], 26)
    s.front(curve((90, 820), (270, 570), (500, 480), (730, 570), (910, 820)), PURPLE, dx=-8, dy=6)
    s.front([(385, 820)] + arc(495, 700, 110, 110, pi, 2*pi, 30) + [(605, 820)], GREY, 22, dx=0, dy=0); s.front(oval(720, 735, 92, 92), CYAN, 22)
def spring(s):
    s.ink(curve((500, 560), (520, 760), (500, 930)), 24); s.shape(oval(610, 800, 120, 48, -0.5), CYAN, 18)
    for k in range(7):
        a = k*2*pi/7 - .3; s.front(oval(500 + 205*cos(a), 400 + 205*sin(a), 128, 84, a), [MAGENTA, PURPLE, BLUE][k % 3], 20)
    s.front(oval(500, 400, 92, 92), CYAN, 20)
def mothers(s):
    for x, y, b in ((290, 340, 470), (710, 340, 530), (500, 250, 500)): s.ink(curve((x, y + 115), ((x + b)/2, 610), (b, 780)), 20)
    s.ink([(480, 800), (430, 940)], 20); s.ink([(520, 800), (570, 940)], 20)
    for x, y, c in ((290, 340, MAGENTA), (710, 340, BLUE), (500, 250, PURPLE)):
        cup = curve((x - 105, y - 110), (x - 110, y + 60), (x, y + 125), (x + 110, y + 60), (x + 105, y - 110), n=18) + [(x + 52, y - 35), (x, y - 125), (x - 52, y - 35)]
        s.front(cup, c, 22)
    for sd in (-1, 1): s.front([(500, 790), (500 + sd*170, 715), (500 + sd*180, 860)], CYAN, 20)
    s.front(oval(500, 788, 34, 34), MAGENTA, 18)
def dove(s):
    body = curve((150, 470), (240, 400), (340, 430), (470, 540), (640, 560), (820, 480), (900, 520), (800, 600), (880, 660), (700, 700), (520, 740), (350, 680), (270, 560), (200, 520), (150, 470), n=16)
    s.shape(body[:-1], BLUE, 24)
    s.front(curve((430, 590), (440, 390), (560, 230), (740, 130), (735, 260), (700, 370), (640, 480), (540, 620), (430, 590), n=16)[:-1], CYAN, 24)
    s.ink(curve((520, 480), (590, 370), (650, 300)), 16); s.ink(curve((545, 550), (610, 460), (670, 390)), 16)
    s.dot(262, 458, 16); s.ink(curve((150, 478), (110, 560), (120, 640)), 18)
    for x, y, r in ((98, 590, .6), (140, 622, 2.4), (104, 668, 1.4)): s.front(oval(x, y, 42, 18, r), CYAN, 12)
def pentecost(s):
    fl = curve((500, 90), (620, 280), (740, 440), (740, 660), (620, 840), (500, 880), (370, 840), (260, 680), (290, 480), (390, 400), (420, 250), (500, 90), n=16); s.shape(fl[:-1], MAGENTA)
    inner = curve((510, 450), (600, 590), (610, 710), (510, 800), (410, 720), (430, 600), (510, 450), n=14); s.shape(inner[:-1], PURPLE, 22, dx=-8, dy=8)
def graduation(s):
    s.shape([(320, 440), (320, 650), (500, 730), (680, 650), (680, 440)], BLUE); s.front([(500, 230), (900, 410), (500, 590), (100, 410)], PURPLE)
    s.ink(curve((500, 410), (740, 440), (800, 540), (800, 720)), 20, colour=MAGENTA); s.front([(772, 715), (828, 715), (850, 850), (750, 850)], MAGENTA, 18)
def fathers(s):
    s.shape([(430, 120), (570, 120), (600, 230), (500, 290), (400, 230)], BLUE); s.shape([(450, 285), (550, 285), (640, 760), (500, 900), (360, 760)], PURPLE)
    for y in (430, 560, 690): s.ink([(500 - 45 - (y - 400)*.16, y + 60), (500 + 45 + (y - 400)*.16, y - 60)], 20)
def flag(s):
    wav = lambda y: curve((240, y), (410, y - 50), (600, y + 45), (850, y - 20)); top, bot = wav(220), wav(640); s.fill(top + bot[::-1], MAGENTA)
    canton = curve((240, 220), (410, 170), (520, 205)); s.fill(canton + [(520, 430)] + curve((520, 430), (410, 400), (240, 445)), BLUE, dx=-6, dy=6)
    for y in (220, 640): s.ink(wav(y), 24)
    for y in (500, 570): s.ink(wav(y), 14)
    for y in (290, 360, 430): s.ink(wav(y)[int(len(wav(y))*.5):], 14)
    s.ink([(850, 200), (850, 620)], 24); s.ink([(230, 130), (230, 930)], 30); s.dot(230, 115, 26); s.ink(star(375, 315, 70) + [star(375, 315, 70)[0]], 14)
def patriotic(s):
    for sd in (-1, 1): s.shape([(500 + sd*10, 560), (500 + sd*130, 560), (500 + sd*215, 920), (500 + sd*125, 860), (500 + sd*60, 930)], MAGENTA, 22)
    s.front(star(500, 390, 330), BLUE); s.ink(star(500, 390, 150) + [star(500, 390, 150)[0]], 18)
def summer(s): s.shape(oval(500, 500, 200, 200), CYAN); rays(s, 500, 500, 275, 385, 12, w=28, colour=MAGENTA)
def school(s):
    s.shape([(640, 120), (760, 240), (360, 640), (240, 520)], PURPLE); s.shape([(240, 520), (360, 640), (180, 700)], CYAN, 22); s.ink([(580, 180), (700, 300)], 22); s.dot(200, 682, 20)
    s.ink(curve((330, 800), (470, 740), (560, 850), (700, 780), (830, 830)), 24, colour=MAGENTA)
def labor(s):
    s.shape([(470, 330), (560, 330), (560, 900), (470, 900)], PURPLE); s.shape(curve((260, 190), (420, 150), (640, 160), (780, 250), n=16) + [(760, 330), (640, 330), (260, 330)], BLUE); s.ink([(400, 200), (400, 326)], 18)
def leaf(s):
    o = curve((300, 800), (220, 560), (330, 330), (560, 190), (800, 140), (800, 400), (690, 620), (500, 760), (300, 800), n=16); s.shape(o[:-1], MAGENTA); s.ink(curve((170, 920), (330, 760), (560, 470), (720, 240)), 24)
    for x, y, ex, ey in ((400, 680, 360, 520), (500, 550, 470, 370), (600, 420, 590, 280), (430, 645, 570, 640), (530, 510, 680, 500), (625, 385, 750, 370)): s.ink([(x, y), (ex, ey)], 16)
def pumpkin(s):
    s.shape([(465, 370), (475, 210), (560, 170), (590, 220), (535, 260), (545, 370)], CYAN, 22); s.ink(curve((545, 300), (670, 250), (730, 320), (690, 370), (660, 330)), 18)
    for x in (320, 680): s.front(oval(x, 590, 180, 240), PURPLE)
    s.front(oval(500, 590, 175, 262), MAGENTA)
def wheat(s):
    for bx, lean in ((500, 0), (430, -0.34), (570, 0.34)):
        tip = (bx + lean*420, 150 + abs(lean)*130); base = (500 + (bx - 500)*.35, 900); s.ink([base, tip], 18)
        for k in range(6):
            t = k/7; x, y = tip[0] + (base[0] - tip[0])*t*.62, tip[1] + (base[1] - tip[1])*t*.62
            for sd in (-1, 1):
                a = math.atan2(tip[1] - base[1], tip[0] - base[0]) + sd*.55; s.shape(oval(x + 48*cos(a), y + 48*sin(a), 54, 22, a), [MAGENTA, PURPLE, BLUE][[500, 430, 570].index(bx)], 12, dx=-5, dy=5)
    s.ink(curve((405, 690), (500, 730), (595, 690)), 30, colour=CYAN); s.ink([(500, 720), (440, 830)], 20, colour=CYAN); s.ink([(500, 720), (560, 830)], 20, colour=CYAN)
def giving(s):
    s.shape(heart(510, 320, 235), MAGENTA)
    s.shape(curve((90, 690), (230, 630), (370, 640), (500, 685), (620, 695), (655, 740), (720, 735), (840, 650), (905, 665), (890, 715), (760, 830), (620, 900), (430, 905), (260, 880), (90, 905), n=14), PURPLE)
    s.ink(curve((655, 742), (570, 790), (430, 775)), 22)
def advent(s):
    s.shape(oval(500, 790, 390, 95), BLUE)
    for t in np.linspace(0.12, pi - .12, 7): s.dot(500 + 325*cos(t), 800 + 62*sin(t), 17, MAGENTA)
    for x, c, h in ((270, PURPLE, 400), (425, MAGENTA, 360), (580, PURPLE, 400), (735, PURPLE, 440)):
        s.front([(x - 45, h), (x + 45, h), (x + 45, 780), (x - 45, 780)], c, 20); fl = curve((x, h - 150), (x + 44, h - 70), (x, h - 24), (x - 44, h - 70), (x, h - 150), n=10); s.shape(fl[:-1], CYAN, 16, dx=-5, dy=5)
def bethlehem(s):
    s.shape(star(500, 420, 330, .2, 4), CYAN); s.ink(star(500, 420, 170, .3, 4, pi/4) + [star(500, 420, 170, .3, 4, pi/4)[0]], 16, colour=PURPLE)
    for x0, y0, x1, y1 in ((430, 720, 330, 900), (500, 780, 500, 940), (570, 720, 670, 900)): s.ink([(x0, y0), (x1, y1)], 24, colour=MAGENTA)
def manger(s):
    s.shape(star(500, 160, 115, .24, 4), CYAN, 18, dx=-8, dy=8)
    s.ink([(300, 700), (690, 930)], 28); s.ink([(700, 700), (310, 930)], 28)
    for x0 in range(215, 800, 58): s.ink(curve((x0, 570), (x0 + 12, 500), (x0 + (38 if x0 % 116 else -34), 445)), 16, colour=MAGENTA)
    s.front(oval(545, 490, 170, 78, -.06), CYAN, 22); s.front(oval(375, 465, 72, 72), MAGENTA, 22)
    s.front([(160, 560), (840, 560), (745, 745), (255, 745)], PURPLE); s.ink([(212, 655), (788, 655)], 16)
def tree(s):
    t = [(500, 150), (640, 370), (575, 365), (740, 570), (650, 565), (830, 800), (170, 800), (350, 565), (260, 570), (425, 365), (360, 370)]; s.shape(t, CYAN); s.shape([(440, 800), (560, 800), (560, 910), (440, 910)], PURPLE, 22)
    s.shape(star(500, 110, 78), MAGENTA, 16, dx=-6, dy=6); s.ink(curve((395, 450), (500, 500), (625, 440)), 18, colour=BLUE); s.ink(curve((300, 660), (500, 730), (715, 650)), 18, colour=BLUE)
    for x, y, c in ((470, 400, MAGENTA), (560, 590, PURPLE), (400, 610, MAGENTA), (600, 745, MAGENTA), (330, 755, PURPLE)): s.dot(x, y, 22, c)
def ornament(s):
    s.ink(curve((500, 60), (470, 120), (500, 190)), 20); s.shape([(440, 190), (560, 190), (570, 270), (430, 270)], CYAN, 20); s.shape(oval(500, 570, 300, 300), MAGENTA)
    z = [(215 + k*57, 560 + (46 if k % 2 else -46)) for k in range(11)]; s.ink(z, 22); s.ink(curve((250, 430), (500, 460), (750, 430)), 16); s.ink(curve((250, 715), (500, 745), (750, 715)), 16)
def gift(s):
    s.shape([(210, 470), (790, 470), (790, 890), (210, 890)], PURPLE); s.front([(440, 470), (560, 470), (560, 890), (440, 890)], MAGENTA, 18)
    s.front([(165, 350), (835, 350), (835, 470), (165, 470)], BLUE); s.front([(440, 350), (560, 350), (560, 470), (440, 470)], MAGENTA, 18)
    for sd in (-1, 1): s.front(curve((500, 345), (500 + sd*110, 170), (500 + sd*250, 190), (500 + sd*230, 310), (500, 345), n=14)[:-1], MAGENTA, 22)
def snowflake(s):
    for k in range(6):
        a = k*pi/3 - pi/2; c = [BLUE, PURPLE][k % 2]; p = lambda r, q=0, b=0: (500 + r*cos(a) + q*cos(a + b), 500 + r*sin(a) + q*sin(a + b))
        s.ink([p(0), p(400)], 28, colour=c)
        for r, q in ((200, 110), (300, 90)):
            for b in (-.85, .85): s.ink([p(r), p(r, q, b)], 22, colour=c)
    s.dot(500, 500, 34, CYAN)

YEAR = [(new_year, 'new-year', 'New Year', 'January 1'), (valentine, 'valentine-heart', 'Valentine’s Day', 'February'), (shamrock, 'shamrock', 'St. Patrick’s Day', 'March'), (spring, 'spring-flower', 'First day of spring', 'March'),
        (palm, 'palm-branch', 'Palm Sunday', 'Spring'), (good_friday, 'good-friday-cross', 'Good Friday', 'Spring'), (easter, 'easter-tomb', 'Easter', 'Spring'), (mothers, 'mothers-day', 'Mother’s Day', 'May'), (pentecost, 'pentecost-flame', 'Pentecost', 'Spring'),
        (dove, 'peace-dove', 'Peace, Day of Prayer', 'Any time'), (graduation, 'graduation-cap', 'Graduation', 'May and June'), (patriotic, 'patriotic-star', 'Memorial and Veterans Day', 'May and November'), (fathers, 'fathers-day', 'Father’s Day', 'June'),
        (flag, 'american-flag', 'Flag and Independence Day', 'June and July'), (summer, 'summer-sun', 'Summer', 'June'), (school, 'back-to-school', 'Back to school', 'August'), (labor, 'labor-day', 'Labor Day', 'September'), (leaf, 'fall-leaf', 'Fall', 'September'),
        (pumpkin, 'harvest-pumpkin', 'Harvest', 'October'), (wheat, 'thanksgiving-wheat', 'Thanksgiving', 'November'), (giving, 'giving-tuesday', 'Giving Tuesday, year-end giving', 'November and December'), (advent, 'advent-candles', 'Advent', 'December'),
        (bethlehem, 'christmas-star', 'Christmas star', 'December'), (manger, 'manger', 'Nativity', 'December'), (tree, 'christmas-tree', 'Christmas tree', 'December'), (ornament, 'ornament', 'Christmas ornament', 'December'), (gift, 'gift', 'Gift', 'December'), (snowflake, 'snowflake', 'Winter', 'Winter')]

if __name__ == '__main__':
    for i, (draw, name, label, when) in enumerate(YEAR):
        a = Art(i + 1); draw(a); a.save(name, label, when)
    idx = OUT/'index.json'
    was = [x for x in json.load(open(idx)) if 'holiday' not in (x.get('themes') or [])]
    json.dump(was + LIST, open(idx, 'w'))
    print(len(LIST), 'holiday stickers,', len(was), 'others kept')
