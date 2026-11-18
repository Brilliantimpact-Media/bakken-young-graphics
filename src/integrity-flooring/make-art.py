#!/usr/bin/env python3
"""Integrity Flooring's frame pieces, logo lockups and stickers, drawn from their logos.

Measured off the 2026 Canva master ("Integrity Social Posts_Combined 2026"): deep red #8f0000,
a thin red rule on the page edge, red bands with a soft darker vignette, a white fade behind
headlines and the Larry's logo, and a warm grey "A division of Integrity Flooring" chip.

The logos (assets/integrity-flooring/*.png) are the client's own, pulled from the master.
Nothing here carries a logo: logos are their own pieces on the page (see layout.js).

Run once when the art changes, with any regular weight of Figtree (Proxima Nova's stand-in):
    python3 src/integrity-flooring/make-art.py path/to/Figtree-Medium.ttf
"""
import json, math, pathlib, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
A = ROOT/'assets/integrity-flooring'; OUT = ROOT/'integrity-flooring'
FONT = sys.argv[1]
W, H = 1080, 1350
RED, DARK = (143, 0, 0), (84, 8, 8)

def art(*p):
    d = OUT.joinpath(*p); d.parent.mkdir(parents=True, exist_ok=True); return d
def trimmed(name):
    im = Image.open(A/name).convert('RGBA'); return im.crop(im.getbbox())
def band(h):
    """a red band, darker toward its ends and lower edge, like their Canva bands"""
    im = Image.new('RGBA', (W, h)); px = im.load()
    for y in range(h):
        for x in range(0, W):
            t = min(1, (abs(x - W/2)/(W/2))**2 * 0.75 + (y/h)**2 * 0.25)
            px[x, y] = tuple(round(RED[i]*(1-t) + DARK[i]*t) for i in range(3)) + (255,)
    return im
def fade(h, rgb, a0, a1, power=1.5):
    im = Image.new('RGBA', (W, h)); d = ImageDraw.Draw(im)
    for y in range(h):
        d.line([(0, y), (W, y)], fill=rgb + (round(255*(a0 + (a1 - a0)*(y/(h-1))**power)),))
    return im
def rule(im, y, h=11):
    ImageDraw.Draw(im).rectangle([0, y, W, y + h - 1], fill=RED + (255,)); return im

pieces = {}
def piece(style, part, im, edge, label):
    im.save(art('art', 'waves', f'{style}-{part}.png'), optimize=True)
    y = 0 if part == 'top' else (H - im.height)/H
    pieces.setdefault(style, {'label': label, 'parts': {}})['parts'][part] = {'y': round(y, 5), 'h': round(im.height/H, 5), 'edge': [edge, edge]}
    return im

# a: Integrity footer. A dark fade for the white logo, and the red rule (before/after posts).
L = 'Integrity footer'
piece('a', 'bottom', rule(fade(340, (0, 0, 0), 0, .62), 329), 0.82, L)
piece('a', 'top', rule(Image.new('RGBA', (W, 11)), 0), 0.02, L)
# b: Larry's header. White glow behind the logo up top, the headline on a red band below.
L = "Larry's header"
top = Image.new('RGBA', (W, 430)); d = ImageDraw.Draw(top)
d.ellipse([-260, -300, 820, 330], fill=(255, 255, 255, 235))
top = top.filter(ImageFilter.GaussianBlur(70)); rule(top, 0)
piece('b', 'top', top, 0.26, L)
piece('b', 'bottom', band(225), 1 - 225/H, L)
# c: Integrity red footer, with a white fade up top for a big red headline
L = 'Integrity red footer'
piece('c', 'top', rule(fade(520, (255, 255, 255), .96, 0), 0), 0.30, L)
piece('c', 'bottom', band(240), 1 - 240/H, L)
# d: red headline band up top, Larry's logo on a white fade at the bottom
L = "Larry's footer"
piece('d', 'top', band(235), 235/H, L)
piece('d', 'bottom', rule(fade(430, (255, 255, 255), 0, .96), 419), 0.74, L)
# e: the review panel, a sheet of frosted white for the stars and the quote
L = 'Review panel'
panel = Image.new('RGBA', (W, 850), (255, 255, 255, 205))
ImageDraw.Draw(panel).rectangle([0, 846, W, 850], fill=(60, 40, 30, 90)); rule(panel, 0)
piece('e', 'top', panel, 850/H, L)
piece('e', 'bottom', rule(fade(320, (0, 0, 0), 0, .55), 309), 0.84, L)
# r: Reveal. Only a soft dark fade at the foot and head, so the photo carries the page.
L = 'Reveal fade'
piece('r', 'bottom', fade(760, (10, 8, 7), 0, .84), 0.62, L)
piece('r', 'top', fade(280, (10, 8, 7), .5, 0), 0.02, L)
art('art', 'waves', 'index.json').write_text(json.dumps({'w': W, 'h': H, 'styles': pieces}))

# ---------- logos ----------
def lockup(logo, ink):
    """the logo with the tagline set under it, at the logo's width"""
    font = ImageFont.truetype(FONT, 40); text = 'BEAUTIFUL FLOORS, DONE RIGHT.'
    for s in range(60, 10, -1):
        font = ImageFont.truetype(FONT, s)
        if font.getlength(text) <= logo.width: break
    y = logo.height + 22; im = Image.new('RGBA', (logo.width, y + s + 12))
    im.alpha_composite(logo); ImageDraw.Draw(im).text(((logo.width - font.getlength(text))/2, y), text, font=font, fill=ink)
    return im.crop(im.getbbox())
def chip(logo, ink, fill):
    """the 'A division of Integrity Flooring' tag from their Larry's posts"""
    w = 560; lw = 440; lg = logo.resize((lw, round(logo.height*lw/logo.width)), Image.LANCZOS)
    font = ImageFont.truetype(FONT, 32); text = 'A DIVISION OF'
    h = lg.height + 118; im = Image.new('RGBA', (w, h), fill)
    ImageDraw.Draw(im).text(((w - font.getlength(text))/2, 26), text, font=font, fill=ink)
    im.alpha_composite(lg, ((w - lw)//2, 78))
    return im
ired, iwhite = trimmed('integrity-red.png'), trimmed('integrity-white.png')
lred, lwhite = trimmed('larrys-red.png'), trimmed('larrys-white.png')
for nm, im in {'logo-red': ired, 'logo-white': iwhite, 'larrys-red': lred, 'larrys-white': lwhite,
               'lockup-red': lockup(ired, RED + (255,)), 'lockup-white': lockup(iwhite, (255, 255, 255, 255)),
               'chip': chip(ired, RED + (255,), (205, 196, 188, 235)),
               'chip-white': chip(iwhite, (255, 255, 255, 255), (0, 0, 0, 0))}.items():
    im.save(A/f'{nm}.png', optimize=True)
iwhite.save(OUT/'logo.png', optimize=True)

# ---------- stickers ----------
def star(cx, cy, r):
    return [(cx + (r if i % 2 == 0 else r*.42)*math.sin(i*math.pi/5), cy - (r if i % 2 == 0 else r*.42)*math.cos(i*math.pi/5)) for i in range(10)]
s = Image.new('RGBA', (1000, 200)); d = ImageDraw.Draw(s)
for i in range(5): d.polygon(star(100 + i*200, 104, 92), fill=(244, 180, 0, 255))
s.resize((500, 100), Image.LANCZOS).save(art('art', 'stickers', 'five-stars.png'), optimize=True)
c = Image.new('RGBA', (600, 600)); d = ImageDraw.Draw(c)
d.ellipse([20, 20, 580, 580], fill=RED + (255,)); d.line([(160, 310), (260, 410), (445, 200)], fill=(255, 255, 255, 255), width=62, joint='curve')
c.resize((200, 200), Image.LANCZOS).save(art('art', 'stickers', 'check.png'), optimize=True)
# Reveal's before/after divider: a white line down the page with a round handle on it
sl = Image.new('RGBA', (144, 2700)); d = ImageDraw.Draw(sl)
d.rectangle([68, 0, 75, 2700], fill=(255, 255, 255, 255)); d.ellipse([0, 860, 143, 1003], fill=(255, 255, 255, 255))
d.line([(60, 898), (34, 931), (60, 964)], fill=RED + (255,), width=8, joint='curve'); d.line([(84, 898), (110, 931), (84, 964)], fill=RED + (255,), width=8, joint='curve')
sl.save(art('art', 'stickers', 'reveal-slider.png'), optimize=True)
art('art', 'stickers', 'index.json').write_text(json.dumps([{'file': 'five-stars.png'}, {'file': 'check.png'}, {'file': 'reveal-slider.png'}]))
art('art', 'notes', 'index.json').write_text('[]')
# the holiday stickers have their own script, which adds itself to the list above: run it after this one
#     python3 src/integrity-flooring/make-holiday-stickers.py

# the page behind a card with no photo: their own oak floor, close up
g = Image.open(OUT/'library/oak-grain-after-01.jpg').convert('RGB')
k = max(W/g.width, H/g.height); g = g.resize((round(g.width*k), round(g.height*k)), Image.LANCZOS)
g.crop((0, 0, W, H)).save(art('art', 'paper.jpg'), quality=82, optimize=True)
print('art written')
