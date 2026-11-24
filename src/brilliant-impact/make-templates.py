#!/usr/bin/env python3
"""Brilliant Impact's starter templates, after their Canva designs (November 2026).

Templates are data: each is a saved design the studio puts on the page and fills with a post's
words, exactly as if someone had made it in the editor and pressed "Save this design". The team
can open any of them, change it, and save over it in the app; an edited or archived one takes the
place of the starter with the same id. Thumbnails are captured from the studio itself
(see the README note at the end of this file) and kept when this file is re-run.

Run:  python3 src/brilliant-impact/make-templates.py
"""
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
OUT = ROOT/'brilliant-impact/templates.json'
W, H = 1080, 1350
GREY, PURPLE, MAGENTA, BLUE, INK = '#5b5b5b', '#7f54c2', '#e248e1', '#0595ce', '#1d1d24'
LOGO_ASPECT = 112/627          # their lockup, height over width
NO = { 'style':'none', 'color':'#000000', 'alpha':0.35, 'size':0.5 }

def txt(id, text, x, y, w, size, font='display', weight=700, color=GREY, align='left', lh=1.0, upper=False, italic=False,
        fit=None, stack=None, shade=None, ls=0):
    e = { 'id':id, 'type':'text', 'text':text, 'x':x, 'y':y, 'w':w, 'size':size, 'italic':italic, 'weight':weight, 'color':color,
          'align':align, 'lh':lh, 'shadow':False, 'upper':upper, 'ls':ls, 'font':font, 'shade':shade or dict(NO), 'noShade':True }
    if fit: e['fit'] = fit
    if stack: e['stack'] = stack
    return e
def brush(art='brush-teal'): return { 'style':'brush', 'art':art, 'color':'#62cdd6', 'alpha':1, 'size':0.2 }
def sticker(id, name, x, y, w, rot=0): return { 'id':id, 'type':'sticker', 'name':name, 'x':x, 'y':y, 'w':w, 'rot':rot }
def logo(variant='lockup', x=48, w=320, y=None, id='logo'):
    h = w * (LOGO_ASPECT if variant.startswith('lockup') else 112/78)
    return { 'id':id, 'type':'logo', 'variant':variant, 'shadow':False, 'shade':dict(NO), 'x':x, 'y':H - 46 - h if y is None else y, 'w':w }
def footer(variant='lockup'):
    lg = logo(variant); mid = lg['y'] + lg['w'] * LOGO_ASPECT * 0.5
    return [lg, sticker('line', 'footer-line', lg['x'] + lg['w'] + 22, mid - 4, W - (lg['x'] + lg['w'] + 22))]
def state(ground, els, template='headline', photo=False):
    return { 'template':template, 'size':'portrait', 'textPos':'tc', 'look':'brand', 'style':'classic', 'wave':'none', 'waveStyle':'a', 'waveWas':None,
             'frameFor':template, 'logoOff':None, 'noteFill':'#ffffff', 'noteRot':0,
             'bg':{ 'kind':'photo' if photo else 'paper', 'ground':ground, 'seed':11, 'zoom':1, 'ox':0, 'oy':0, 'dim':0, 'fadePos':'none', 'fade':0.45,
                    'fadeSize':0.55, 'fadeColor':'#000000', 'pageSet':True, 'cells':None }, 'els':els }
def slots(els, photos=0):
    ids = [e['id'] for e in els if e['type'] == 'text']
    return { 'photos':photos, 'headline':'headline' in ids, 'sub':'sub' in ids, 'body':'body' in ids, 'twoStyle':False, 'quote':'quote' in ids,
             'items':sum(1 for i in ids if i.startswith('item-')) }

T = []
def add(id, name, description, st, photos=0, fallback=True, role=None, slide_only=False, numbered=False):
    # fallback: False keeps a template out of the options offered when AI art direction is off,
    # for templates whose words only the art director can supply (a quote, a closing slide)
    d = { 'state':st, 'slots':slots(st['els'], photos), 'size':'portrait' }
    if not fallback: d['fallback'] = False
    # role: where it goes in a carousel when no one picks (cover first, points, a closing slide)
    if role: d['role'] = role
    # slide_only: never offered for a single graphic; numbered: its headline is a label (One, Two)
    if slide_only: d['slideOnly'] = True
    if numbered: d['numbered'] = True
    T.append({ 'id':id, 'name':name, 'description':description, 'data':d })

# 1. Their carousel cover: big grey capitals, the accent in purple marker on the teal brush
els = [sticker('arrow', 'arrow-blue', -70, 470, 230),
       txt('headline', 'Ready to fix the', 150, 300, 850, 150, upper=True, lh=0.96, fit={ 'mode':'box', 'max':150, 'min':60, 'maxH':0.36 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.2 }),
       txt('sub', 'gap?', 150, 600, 850, 128, font='hand', weight=400, color=PURPLE, upper=True, lh=1.05, shade=brush(), fit={ 'mode':'box', 'max':128, 'min':48, 'maxH':0.17 }, stack={ 'id':'st', 'i':1, 'gap':0.012, 'anchor':'top', 'at':0.2 })] + footer()
add('bi-statement', 'Statement',
    'Big grey capitals on their purple low-poly page with a blue brush arrow, and the key word or phrase in purple marker on a teal brush stroke. '
    'For bold statements and hooks, and the cover slide of a carousel. Write the headline as "main words / accent", for example "Website feels / off".', state('lowpoly', els), role='cover')

# 2. A point slide in their light weight under the violet band: a line of context first, then the
#    statement and its accent (their "People say we had no idea you did all this" slide)
els = [txt('body', 'People say “we had no idea you did all this” after they finally find you.', 150, 260, 780, 54, font='sans', weight=400, lh=1.28, fit={ 'mode':'box', 'max':54, 'min':34, 'maxH':0.2 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.2 }),
       txt('headline', 'We had no idea', 150, 400, 850, 140, weight=300, upper=True, lh=0.98, fit={ 'mode':'box', 'max':140, 'min':60, 'maxH':0.3 }, stack={ 'id':'st', 'i':1, 'gap':0.035, 'anchor':'top', 'at':0.2 }),
       txt('sub', 'you did all this', 150, 700, 850, 118, font='hand', weight=400, color=PURPLE, upper=True, lh=1.05, shade=brush(), fit={ 'mode':'box', 'max':118, 'min':48, 'maxH':0.18 }, stack={ 'id':'st', 'i':2, 'gap':0.012, 'anchor':'top', 'at':0.2 }),
       sticker('arrow', 'arrow-blue', 880, 1010, 230)] + footer()
add('bi-statement-light', 'Point, light',
    'A middle slide of a carousel: a sentence of context in small type, then a statement in light grey capitals with its accent in purple marker on the teal brush. Write the headline as "main words / accent"; the slide’s own text is the context sentence.',
    state('lowpoly-band', els), role='point')

# 2b. Their "Website feels off" slide: the statement and accent, then the supporting line under it
els = [sticker('arrow', 'arrow-blue', -70, 470, 230),
       txt('headline', 'Website feels', 150, 300, 850, 150, upper=True, lh=0.96, fit={ 'mode':'box', 'max':150, 'min':60, 'maxH':0.3 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.18 }),
       txt('sub', 'off', 150, 600, 850, 128, font='hand', weight=400, color=PURPLE, upper=True, lh=1.05, shade=brush(), fit={ 'mode':'box', 'max':128, 'min':48, 'maxH':0.16 }, stack={ 'id':'st', 'i':1, 'gap':0.012, 'anchor':'top', 'at':0.18 }),
       txt('body', 'Your website doesn’t match the quality of your work.', 150, 800, 800, 56, font='sans', weight=400, lh=1.28, fit={ 'mode':'box', 'max':56, 'min':34, 'maxH':0.24 }, stack={ 'id':'st', 'i':2, 'gap':0.04, 'anchor':'top', 'at':0.18 })] + footer()
add('bi-point', 'Point',
    'A middle slide of a carousel on their purple low-poly page: a statement in grey capitals with its accent in purple marker, then a supporting sentence under it. Write the headline as "main words / accent"; the slide’s own text is the supporting sentence.',
    state('lowpoly', els), role='point')

# 3. The closing slide: take your next step and comment on this post, with the social icons
els = [sticker('arrow', 'arrow-blue', -70, 560, 230),
       txt('headline', 'Take your', 150, 430, 860, 132, font='hand', weight=400, color=PURPLE, upper=True, lh=1.0, fit={ 'mode':'line', 'max':132, 'min':60 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.31 }),
       txt('sub', 'next step', 150, 560, 860, 132, font='hand', weight=400, color=PURPLE, upper=True, lh=1.0, shade=brush(), fit={ 'mode':'line', 'max':132, 'min':60 }, stack={ 'id':'st', 'i':1, 'gap':0.004, 'anchor':'top', 'at':0.31 }),
       txt('deco-1', '& comment on', 230, 760, 300, 58, font='hand', weight=400, color=GREY, upper=True, lh=1.0, align='right'),
       txt('deco-2', 'this post!', 560, 745, 470, 120, weight=900, upper=True, lh=0.92),
       sticker('icons', 'social-icons', 90, 900, 210)] + footer()
add('bi-closing', 'Closing slide',
    'The last slide of a carousel: an invitation in purple marker ("Take your / next step") above "& comment on this post!" and the like, comment, save and share icons. Use only for a closing slide that asks people to comment, share or take a next step.',
    state('lowpoly-band', els), fallback=False, role='closing')

# 4. Their gradient quote: big pink marks, the words in white serif, the speaker in marker
els = [sticker('marks', 'quote-marks', 700, 70, 290),
       txt('quote', '“Great teams do not hold back with one another.”', 110, 330, 860, 66, font='serif', weight=500, color='#ffffff', lh=1.22, fit={ 'mode':'box', 'max':76, 'min':30, 'maxH':0.5 }),
       txt('headline', 'Patrick Lencioni', 110, 1050, 860, 50, font='hand', weight=400, color='#ffffff', align='right', lh=1.1),
       logo('mark-white', x=W/2 - 24, w=48, y=H - 140)]
add('bi-quote', 'Gradient quote',
    'A quote in white serif on their blue and purple gradient with big pink quote marks, and the speaker in marker. Only for a real quote that appears in the caption, copied exactly into quote; the headline is the speaker’s name.',
    state('grain-lines', els, template='quote'), fallback=False)

# 5. Their gradient headline: "Marketing is / stewardship" with the accent on a magenta brush
els = [txt('headline', 'Marketing is', 90, 470, 900, 112, font='serif', weight=500, color='#ffffff', align='center', lh=1.1, fit={ 'mode':'box', 'max':112, 'min':48, 'maxH':0.3 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.33 }),
       txt('sub', 'stewardship', 90, 600, 900, 112, font='serif', weight=500, color='#ffffff', align='center', lh=1.1, shade=brush('brush-magenta'), fit={ 'mode':'box', 'max':112, 'min':44, 'maxH':0.18 }, stack={ 'id':'st', 'i':1, 'gap':0.006, 'anchor':'top', 'at':0.33 }),
       logo('mark-white', x=W/2 - 24, w=48, y=H - 140)]
add('bi-gradient', 'Gradient headline',
    'A short, thoughtful line in white serif on their blue and purple gradient, its key word on a magenta brush stroke. For one strong idea, a question to the reader, or a value they hold. Write the headline as "first words / key word".',
    state('grain', els), role='cover')

# 6. Their numbered tips on the gradient: the tip in serif, the explanation small beneath it
els = [txt('headline', 'Share it to your personal profile', 90, 420, 900, 92, font='serif', weight=500, color='#ffffff', lh=1.12, fit={ 'mode':'box', 'max':92, 'min':40, 'maxH':0.28 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.3 }),
       txt('body', 'Your friends, family and network see it as a personal recommendation.', 300, 700, 690, 50, font='sans', weight=400, color='#ffffff', align='right', lh=1.3, fit={ 'mode':'box', 'max':50, 'min':32, 'maxH':0.26 }, stack={ 'id':'st', 'i':1, 'gap':0.05, 'anchor':'top', 'at':0.3 }),
       logo('mark-white', x=W/2 - 24, w=48, y=H - 140)]
add('bi-tip', 'Gradient tip',
    'One tip or point in white serif on their gradient, with a short explanation in small type under it, right aligned. For the middle slides of a tips carousel, or a single practical tip. The headline is the tip itself, with no slash; the explanation is the supporting sentence.',
    state('grain', els), role='point')

# 7. Their pastel quote card: dark serif, the last words in purple italics, sparkles and an orbit
els = [sticker('orbit', 'orbit', 40, 300, 1000, 0), sticker('spark-1', 'sparkles', 760, 880, 250), sticker('spark-2', 'sparkle', 110, 230, 100),
       txt('headline', 'Anything worth having', 90, 470, 900, 104, font='serif', weight=500, color=INK, align='center', lh=1.12, fit={ 'mode':'box', 'max':104, 'min':44, 'maxH':0.3 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.34 }),
       txt('sub', 'takes time', 90, 700, 900, 104, font='serif', weight=500, italic=True, color=PURPLE, align='center', lh=1.12, fit={ 'mode':'box', 'max':104, 'min':44, 'maxH':0.2 }, stack={ 'id':'st', 'i':1, 'gap':0.004, 'anchor':'top', 'at':0.34 }),
       logo('mark', x=W/2 - 24, w=48, y=H - 140)]
add('bi-pastel', 'Pastel encouragement',
    'A short encouraging line or prayer in dark serif on a soft pastel gradient with sparkles, its last words in purple italics. For faith, encouragement and gentle reflection posts. Write the headline as "first words / italic words".',
    state('pastel', els), role='cover')

# 8. Their tips carousel cover: the topic in blue marker, a line of grey type, fine waves
els = [sticker('waves-l', 'fine-waves', -60, 1110, 560), sticker('waves-r', 'fine-waves-blue', 560, 1090, 580),
       txt('headline', 'Time blocking', 80, 420, 920, 140, font='hand', weight=400, color=BLUE, align='center', upper=True, lh=1.0, fit={ 'mode':'box', 'max':140, 'min':60, 'maxH':0.24 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.3 }),
       txt('sub', 'tips for business owners', 120, 600, 840, 92, weight=400, align='center', lh=1.02, fit={ 'mode':'box', 'max':92, 'min':40, 'maxH':0.2 }, stack={ 'id':'st', 'i':1, 'gap':0.006, 'anchor':'top', 'at':0.3 }),
       logo('lockup', x=W/2 - 190, w=380, y=H - 250)]
add('bi-tips-cover', 'Tips cover',
    'The cover of a tips carousel on their light lavender page: the topic in blue marker, then a line of grey type saying who the tips are for. Write the headline as "topic / who it is for", for example "Time blocking / tips for business owners".',
    state('lavender', els), role='cover')

# 9. A tips slide: a word circled in marker, then the tip in plain type, with teal arrows
els = [sticker('zig-l', 'zigzag-teal', -40, 640, 170), sticker('zig-r', 'zigzag-teal', 880, 660, 220),
       txt('headline', 'One', 200, 320, 300, 92, font='hand', weight=400, color=GREY, align='left', upper=True, lh=1.0, shade={ 'style':'ring', 'art':'circle-blue', 'color':BLUE, 'alpha':1, 'size':0 }, fit={ 'mode':'line', 'max':92, 'min':40 }),
       txt('body', 'Sort your tasks into important and urgent so you can plan the week around what matters most.', 170, 520, 740, 56, font='sans', weight=400, lh=1.32, fit={ 'mode':'box', 'max':56, 'min':32, 'maxH':0.42 }),
       logo('lockup', x=W/2 - 160, w=320, y=H - 200)]
add('bi-tips-slide', 'Tips slide',
    'A middle slide of a tips carousel on their lavender page: a one word label circled in blue marker as the headline (One, Two, Three, or Step 1), then the tip itself in plain type. Never put a phrase or sentence in the headline: it must be one short word or number. The slide’s own text is the tip.',
    state('lavender', els), fallback=False, role='point', slide_only=True, numbered=True)

# 10. Their patriotic quotes: a soft serif quote on the red, white and blue wash, the name in bold capitals
els = [txt('quote', '“It is impossible to rightly govern the world without God and the Bible.”', 100, 330, 880, 56, font='serif', weight=400, color=GREY, align='center', lh=1.34, fit={ 'mode':'box', 'max':62, 'min':28, 'maxH':0.36 }),
       txt('headline', 'George Washington', 520, 880, 500, 84, weight=700, upper=True, lh=0.98, fit={ 'mode':'box', 'max':84, 'min':40, 'maxH':0.16 }),
       sticker('arrow', 'arrow-blue', 760, 1080, 260)] + footer()
add('bi-patriotic', 'Patriotic quote',
    'A quote from a founder or historic leader in grey serif on a red, white and blue watercolor wash, the speaker in bold grey capitals. For Independence Day, Memorial Day and other patriotic days, only with a real quote from the caption copied exactly into quote; the headline is the speaker’s name.',
    state('liberty', els, template='quote'), fallback=False)

# 11. Their scrapbook post: one photo in a torn paper frame, with a megaphone and doodles
els = [{ 'id':'photo', 'type':'image', 'src':'', 'x':150, 'y':330, 'w':800, 'h':600, 'style':'plain', 'rot':-0.02, 'seed':5, 'zoom':1, 'px':0, 'py':0 },
       sticker('frame', 'torn-frame', 110, 290, 880, -0.02), sticker('mega', 'megaphone', 40, 90, 330, -0.12), sticker('sound', 'soundwave', 330, 110, 330, -0.2),
       sticker('hatch', 'hatch-grey', 30, 1000, 200), sticker('book', 'notebook', 760, 860, 250, 0.08), sticker('dash', 'dashed-arrow', 880, 360, 140),
       txt('headline', 'One word check in', 260, 975, 470, 62, font='hand', weight=400, color=PURPLE, align='left', lh=1.1, fit={ 'mode':'box', 'max':62, 'min':30, 'maxH':0.12 })] + footer()
add('bi-scrapbook', 'Scrapbook photo',
    'One photo in a torn paper frame on scrapbook paper, with a megaphone, marker hatching and a notebook. For announcements, a website or project they want to show off, and behind the scenes. Needs one real photo; the headline is a short line in purple marker.',
    state('paper', els, template='photo'), photos=1)

# ---------- three from their whiteboard (November 2026) ----------
def block(art='block-purple'): return { 'style':'brush', 'art':art, 'color':PURPLE, 'alpha':1, 'size':0.1 }

# 13. "Turning ideas into action": crumpled paper, heavy capitals, the key word on a marker block
els = [txt('deco-1', 'brilliantimpact.com', 90, 70, 420, 30, font='sans', weight=700, lh=1.0), txt('deco-2', '@BrilliantImpact', 570, 70, 420, 30, font='sans', weight=700, align='right', lh=1.0),
       txt('headline', 'Turn your ideas into', 90, 250, 900, 158, weight=900, upper=True, lh=0.94, fit={ 'mode':'box', 'max':158, 'min':60, 'maxH':0.29 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.15 }),
       txt('sub', 'action', 128, 640, 820, 150, weight=900, color='#ffffff', upper=True, lh=1.0, shade=block(), fit={ 'mode':'line', 'max':150, 'min':56 }, stack={ 'id':'st', 'i':1, 'gap':0.035, 'anchor':'top', 'at':0.15 }),
       txt('body', 'Clear words help the right people see what your ministry makes possible.', 90, 860, 800, 52, font='sans', weight=400, lh=1.3, fit={ 'mode':'box', 'max':52, 'min':34, 'maxH':0.16 }, stack={ 'id':'st', 'i':2, 'gap':0.05, 'anchor':'top', 'at':0.15 }),
       sticker('arrow', 'arrow-felt', 830, 1120, 190)] + footer()
add('bi-big-idea', 'Big idea',
    'Heavy grey capitals on crumpled paper with the key word in white on a solid purple marker block, and a supporting sentence under it. For calls to action, practical advice and bold reminders, as a single graphic or on every slide of a carousel. '
    'Write the headline as "main words / key word"; the key word is one word, two at most, for example "Turn your ideas into / action".', state('crumple', els), role=['cover', 'point'])

# 14. The thoughtful question: a white page with blurred colour, line art and a marker loop
els = [sticker('mesh', 'mesh-purple', 280, 70, 400, 0.06), sticker('mark', 'question-felt', 100, 76, 122, -0.1), sticker('grid', 'grid-magenta', 880, 1030, 130),
       txt('headline', 'What do your donors', 100, 440, 880, 124, weight=300, lh=1.02, fit={ 'mode':'box', 'max':124, 'min':52, 'maxH':0.25 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.28 }),
       txt('sub', 'remember?', 150, 700, 780, 104, font='hand', weight=400, color=PURPLE, lh=1.0, shade={ 'style':'ring', 'art':'circle-purple', 'color':MAGENTA, 'alpha':1, 'size':0 }, fit={ 'mode':'line', 'max':104, 'min':48 }, stack={ 'id':'st', 'i':1, 'gap':0.06, 'anchor':'top', 'at':0.28 }),
       txt('body', 'A number, or the face of one person whose life changed?', 100, 920, 720, 50, font='sans', weight=400, lh=1.3, fit={ 'mode':'box', 'max':50, 'min':34, 'maxH':0.13 }, stack={ 'id':'st', 'i':2, 'gap':0.085, 'anchor':'top', 'at':0.28 })] + footer()
add('bi-question', 'Big question',
    'One question to the reader in light grey type on a white page with blurred brand colour at two corners and line art, its key word in purple marker inside a drawn loop. For engagement posts, conversation starters and thoughtful questions; the headline must be a question. '
    'Write it as "main words / key word?" with a key word of one or two short words, for example "What do your donors / remember?".', state('orbs', els))

# 15. Three takeaways: the only page that holds a three point list, ticked in marker
els = [txt('headline', 'Three signs your story is', 90, 110, 900, 112, upper=True, lh=0.96, fit={ 'mode':'box', 'max':112, 'min':54, 'maxH':0.2 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.08 }),
       txt('sub', 'working', 110, 350, 860, 100, font='hand', weight=400, color=PURPLE, upper=True, lh=1.05, shade=brush(), fit={ 'mode':'line', 'max':100, 'min':48 }, stack={ 'id':'st', 'i':1, 'gap':0.008, 'anchor':'top', 'at':0.08 })]
for k, t in enumerate(['Donors can retell it in one sentence', 'The people you serve are at the center of it', 'It ends with a clear ask']):
    y = 530 + k*165
    els += [sticker('tick-%d' % (k+1), 'check-felt', 96, y - 8, 92), txt('item-%d' % (k+1), t, 226, y, 760, 54, font='sans', weight=700, lh=1.2, fit={ 'mode':'box', 'max':54, 'min':36, 'maxH':0.105 })]
els += footer('lockup-white'); els[-1]['tint'] = '#ffffff'
add('bi-three', 'Three takeaways',
    'A headline with its accent in purple marker over exactly three short points, each ticked in marker, on a white page rising to blue low-poly facets. For tips, signs, steps and reasons that fit on one graphic. '
    'Write the headline as "main words / accent" and give exactly three points in items, at most 9 words each, true to the caption.', state('rising', els), fallback=False)

# ---------- slides and words-only pages that let every look be used (November 2026) ----------
# 16. The lavender set's other slide: the title in blue marker, then the slide's text
els = [sticker('zig-l', 'zigzag-teal', -40, 1010, 170), sticker('zig-r', 'zigzag-teal', 880, 190, 220),
       txt('headline', 'Say it simply', 130, 330, 820, 112, font='hand', weight=400, color=BLUE, upper=True, lh=1.04, fit={ 'mode':'box', 'max':112, 'min':52, 'maxH':0.3 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.25 }),
       txt('body', 'If a new donor cannot explain your work in a sentence, simplify it.', 130, 640, 790, 58, font='sans', weight=400, lh=1.32, fit={ 'mode':'box', 'max':58, 'min':36, 'maxH':0.28 }, stack={ 'id':'st', 'i':1, 'gap':0.04, 'anchor':'top', 'at':0.25 }),
       logo('lockup', x=W/2 - 160, w=320, y=H - 200)]
add('bi-tips-point', 'Tips point',
    'A middle or last slide of a carousel on their lavender page: the point as a short title in blue marker capitals, then a supporting sentence. Goes with Tips cover when the slides are not numbered. The headline is the title with no slash; the slide’s own text is the supporting sentence.',
    state('lavender', els), fallback=False, role='point')

# 17. The pastel set's slide: the title in dark serif with its last words in purple italics, then the text
els = [sticker('spark-1', 'sparkles', 770, 980, 230), sticker('spark-2', 'sparkle', 120, 200, 100),
       txt('headline', 'Show one person,', 110, 400, 860, 92, font='serif', weight=500, color=INK, align='center', lh=1.14, fit={ 'mode':'box', 'max':92, 'min':44, 'maxH':0.24 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.27 }),
       txt('sub', 'not a total', 110, 560, 860, 92, font='serif', weight=500, italic=True, color=PURPLE, align='center', lh=1.14, fit={ 'mode':'box', 'max':92, 'min':44, 'maxH':0.16 }, stack={ 'id':'st', 'i':1, 'gap':0.004, 'anchor':'top', 'at':0.27 }),
       txt('body', 'A single story from the people you serve says more than a summary.', 150, 760, 780, 52, font='sans', weight=400, color=INK, align='center', lh=1.34, fit={ 'mode':'box', 'max':52, 'min':36, 'maxH':0.24 }, stack={ 'id':'st', 'i':2, 'gap':0.04, 'anchor':'top', 'at':0.27 }),
       logo('mark', x=W/2 - 24, w=48, y=H - 140)]
add('bi-pastel-point', 'Pastel point',
    'A middle or last slide of a carousel on their soft pastel gradient: a title in dark serif, its last words in purple italics, and a supporting sentence under it. Goes with Pastel encouragement as the cover. Write the headline as "first words / italic words"; the slide’s own text is the supporting sentence.',
    state('pastel', els), fallback=False, role='point')

# 18. Their scrapbook page with words in the torn frame, for a post with no photo
els = [sticker('frame', 'torn-frame', 110, 290, 880, -0.02), sticker('mega', 'megaphone', 40, 90, 330, -0.12), sticker('sound', 'soundwave', 330, 110, 330, -0.2),
       sticker('hatch', 'hatch-grey', 30, 1010, 200), sticker('book', 'notebook', 770, 880, 240, 0.08),
       txt('headline', 'One word', 230, 440, 640, 120, upper=True, align='center', lh=0.98, fit={ 'mode':'box', 'max':120, 'min':50, 'maxH':0.2 }, stack={ 'id':'st', 'i':0, 'gap':0, 'anchor':'top', 'at':0.345 }),
       txt('sub', 'check in', 230, 600, 640, 96, font='hand', weight=400, color=PURPLE, upper=True, align='center', lh=1.05, shade=brush(), fit={ 'mode':'box', 'max':96, 'min':42, 'maxH':0.13 }, stack={ 'id':'st', 'i':1, 'gap':0.012, 'anchor':'top', 'at':0.345 }),
       txt('body', 'How would you describe this season of ministry?', 260, 1000, 480, 44, font='sans', weight=400, lh=1.28, fit={ 'mode':'box', 'max':44, 'min':30, 'maxH':0.15 })] + footer()
add('bi-scrapbook-words', 'Scrapbook words',
    'Their scrapbook page with words instead of a photo: a short headline in grey capitals inside the torn paper frame, its accent in purple marker, with the megaphone and notebook doodles and one short supporting sentence. For announcements, invitations, check ins and behind the scenes. Write the headline as "main words / accent", at most 6 words.',
    state('paper', els), fallback=False)

old = {}
try: old = { t['id']: t['data'].get('thumb') for t in json.load(open(OUT))['templates'] }
except Exception: pass
for t in T:
    if old.get(t['id']): t['data']['thumb'] = old[t['id']]
json.dump({ 'note': "Brilliant Impact's starter templates, after their Canva designs (src/brilliant-impact/make-templates.py). "
                    "A template the team updates or archives in the app takes the place of the one with the same id here.",
            'templates': T }, open(OUT, 'w'), indent=1)
print(len(T), 'templates')
