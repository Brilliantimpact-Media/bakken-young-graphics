#!/usr/bin/env python3
"""Year-round holiday stickers for Integrity Flooring and Larry's, in the style of their check
mark sticker: a deep red disc (#8f0000) with a thin white ring and one plain white shape. No
lettering, so each works for either business and beside any headline.

Run:  python3 src/integrity-flooring/make-holiday-stickers.py
It draws the PNGs into integrity-flooring/art/stickers and adds them to index.json (the stickers
already there stay first).
"""
import json, math, pathlib
from PIL import Image, ImageDraw
ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
OUT = ROOT/'integrity-flooring/art/stickers'
N, C = 1000, 500                     # drawn large, then shrunk, for clean edges
RED, WHITE = (143, 0, 0, 255), (255, 255, 255, 255)

def badge():
    im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im)
    d.ellipse([30, 30, N - 30, N - 30], fill=RED)
    d.ellipse([62, 62, N - 62, N - 62], outline=WHITE, width=10)
    return im, d
def rot(pts, a, cx=C, cy=C):
    s, c = math.sin(a), math.cos(a)
    return [(cx + (x - cx)*c - (y - cy)*s, cy + (x - cx)*s + (y - cy)*c) for x, y in pts]
def heart(cx, cy, r, a=0):
    pts = []
    for i in range(120):
        t = i/120*2*math.pi
        pts.append((cx + r*16*math.sin(t)**3/17, cy - r*(13*math.cos(t) - 5*math.cos(2*t) - 2*math.cos(3*t) - math.cos(4*t))/17))
    return rot(pts, a, cx, cy)
def star(cx, cy, r, inner=0.4, n=5, a=0):
    return [(cx + (r if i % 2 == 0 else r*inner)*math.sin(a + i*math.pi/n), cy - (r if i % 2 == 0 else r*inner)*math.cos(a + i*math.pi/n)) for i in range(2*n)]
def oval(cx, cy, rx, ry, a=0):
    return rot([(cx + rx*math.cos(i/60*2*math.pi), cy + ry*math.sin(i/60*2*math.pi)) for i in range(60)], a, cx, cy)
def line(d, x0, y0, x1, y1, w, fill=WHITE):
    d.line([(x0, y0), (x1, y1)], fill=fill, width=w)
    for x, y in ((x0, y0), (x1, y1)): d.ellipse([x - w/2, y - w/2, x + w/2, y + w/2], fill=fill)

def firework(d):                     # New Year, the Fourth of July
    for i in range(12):
        a = i*math.pi/6; r0, r1 = (120, 300) if i % 2 == 0 else (150, 240)
        line(d, C + r0*math.sin(a), C - r0*math.cos(a), C + r1*math.sin(a), C - r1*math.cos(a), 26)
        if i % 2 == 0: d.ellipse([C + 345*math.sin(a) - 17, C - 345*math.cos(a) - 17, C + 345*math.sin(a) + 17, C - 345*math.cos(a) + 17], fill=WHITE)
    d.polygon(star(C, C, 78), fill=WHITE)
def valentine(d): d.polygon(heart(C, C + 12, 300), fill=WHITE)
def shamrock(d):                     # St Patrick's Day
    hub = C - 40
    for k in range(3):
        a = k*2*math.pi/3
        d.polygon(heart(C + 158*math.sin(a), hub - 158*math.cos(a), 158, a), fill=WHITE)
    d.line([(C, hub), (C + 16, C + 170), (C + 80, C + 310)], fill=WHITE, width=30, joint='curve')
def egg(d):                          # Easter
    pts = []
    for i in range(120):
        t = i/120*2*math.pi; y = -math.cos(t)
        pts.append((C + 205*math.sin(t)*(1 - 0.16*(-y)) , C + 10 + 275*y))
    d.polygon(pts, fill=WHITE)
    for y0, amp in ((C - 70, 34), (C + 80, 34)):
        zig = [(C - 230 + i*46, y0 + (amp if i % 2 else -amp)) for i in range(11)]
        d.line(zig, fill=RED, width=24, joint='curve')
    d.ellipse([C - 22, C - 16, C + 22, C + 28], fill=RED)
def flower(d):                       # spring, Mother's Day
    for k in range(8):
        a = k*math.pi/4
        d.polygon(oval(C + 165*math.sin(a), C - 165*math.cos(a), 78, 138, a), fill=WHITE)
    d.ellipse([C - 92, C - 92, C + 92, C + 92], fill=WHITE)
    d.ellipse([C - 58, C - 58, C + 58, C + 58], fill=RED)
def flag(d):                         # Memorial Day, the Fourth of July, Veterans Day
    x0, y0, x1, y1 = C - 285, C - 185, C + 285, C + 185; sh = (y1 - y0)/7
    d.rectangle([x0, y0, x1, y1], fill=WHITE)
    for i in range(1, 7, 2): d.rectangle([x0, y0 + i*sh, x1, y0 + (i + 1)*sh], fill=RED)
    d.rectangle([x0, y0, x0 + 250, y0 + 4*sh], fill=WHITE)
    d.rectangle([x0 + 12, y0 + 12, x0 + 238, y0 + 4*sh - 12], fill=RED)
    d.polygon(star(x0 + 125, y0 + 2*sh + 4, 74), fill=WHITE)
def bigstar(d):                      # Veterans Day, patriotic posts
    d.polygon(star(C, C + 18, 320, 0.39), fill=WHITE)
def sun(d):                          # summer
    d.ellipse([C - 150, C - 150, C + 150, C + 150], fill=WHITE)
    for i in range(12):
        a = i*math.pi/6; r0, r1 = 205, (330 if i % 2 == 0 else 285)
        line(d, C + r0*math.sin(a), C - r0*math.cos(a), C + r1*math.sin(a), C - r1*math.cos(a), 34)
def leaf(d):                         # fall
    pts = []
    for i in range(61): t = i/60; pts.append((C - 190*math.sin(t*math.pi)*(1 - 0.25*t), C - 300 + 560*t))
    for i in range(61): t = 1 - i/60; pts.append((C + 190*math.sin(t*math.pi)*(1 - 0.25*t), C - 300 + 560*t))
    lf = Image.new('RGBA', (N, N)); ld = ImageDraw.Draw(lf)
    ld.polygon(pts, fill=WHITE)
    ld.line([(C, C - 250), (C, C + 250)], fill=RED, width=20)
    for k in range(4):
        y = C - 150 + k*105; s = 120 - k*14
        ld.line([(C, y + 70), (C - s, y)], fill=RED, width=16); ld.line([(C, y + 70), (C + s, y)], fill=RED, width=16)
    ld.line([(C, C + 250), (C, C + 345)], fill=WHITE, width=30)
    return lf.rotate(-24, resample=Image.BICUBIC, center=(C, C))
def pumpkin(d):                      # Halloween, Thanksgiving
    d.ellipse([C - 290, C - 150, C + 290, C + 270], fill=WHITE)
    d.ellipse([C - 125, C - 150, C + 125, C + 270], outline=RED, width=16)
    d.rounded_rectangle([C - 36, C - 270, C + 36, C - 120], radius=18, fill=WHITE)
    d.line([(C + 20, C - 250), (C + 110, C - 285)], fill=WHITE, width=30)
def snowflake(d):                    # winter
    for k in range(6):
        a = k*math.pi/3; sx, sy = math.sin(a), -math.cos(a)
        line(d, C, C, C + 320*sx, C + 320*sy, 34)
        for r, l in ((150, 95), (235, 70)):
            bx, by = C + r*sx, C + r*sy
            for sgn in (-1, 1):
                b = a + sgn*math.pi/4
                line(d, bx, by, bx + l*math.sin(b), by - l*math.cos(b), 28)
    d.ellipse([C - 46, C - 46, C + 46, C + 46], fill=WHITE)
def tree(d):                         # Christmas
    for top, half, bot in ((C - 300, 150, C - 110), (C - 200, 215, C + 60), (C - 70, 280, C + 230)):
        d.polygon([(C, top), (C - half, bot), (C + half, bot)], fill=WHITE)
    d.rectangle([C - 48, C + 230, C + 48, C + 320], fill=WHITE)
    d.polygon(star(C, C - 305, 62), fill=WHITE)
def gift(d):                         # holidays, thank-yous, giveaways
    d.rectangle([C - 240, C - 60, C + 240, C + 290], fill=WHITE)
    d.rectangle([C - 285, C - 150, C + 285, C - 50], fill=WHITE)
    d.rectangle([C - 46, C - 150, C + 46, C + 290], fill=RED)
    d.rectangle([C - 240, C - 62, C + 240, C - 44], fill=RED)
    for sgn in (-1, 1):
        d.polygon(oval(C + sgn*105, C - 235, 112, 62, sgn*0.5), fill=WHITE)
        d.polygon(oval(C + sgn*105, C - 235, 58, 24, sgn*0.5), fill=RED)
    d.ellipse([C - 44, C - 232, C + 44, C - 144], fill=WHITE)

SET = [('new-year-firework', firework), ('valentines-heart', valentine), ('st-patricks-shamrock', shamrock), ('easter-egg', egg),
       ('spring-flower', flower), ('patriotic-flag', flag), ('patriotic-star', bigstar), ('summer-sun', sun), ('fall-leaf', leaf),
       ('halloween-pumpkin', pumpkin), ('winter-snowflake', snowflake), ('christmas-tree', tree), ('holiday-gift', gift)]
OUT.mkdir(parents=True, exist_ok=True)
for name, draw in SET:
    im, d = badge()
    extra = draw(d)
    if extra is not None: im.alpha_composite(extra)
    im.resize((260, 260), Image.LANCZOS).save(OUT/f'{name}.png', optimize=True)
idx = OUT/'index.json'
have = json.loads(idx.read_text()) if idx.exists() else []
names = {x['file'] for x in have}
# the slider is a working part of the Reveal look, not a sticker to pick, so it stays last
have = [x for x in have if x['file'] != 'reveal-slider.png'] + [{'file': f'{n}.png', 'themes': ['holiday']} for n, _ in SET if f'{n}.png' not in names] + [x for x in have if x['file'] == 'reveal-slider.png']
idx.write_text(json.dumps(have))
print(len(SET), 'holiday stickers written')
