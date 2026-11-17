#!/usr/bin/env python3
"""Measure how sharp each built-in library photo is, and tag the soft ones.

Usage:  python3 src/shared/sharpness.py            (every client library; writes the manifests)
        python3 src/shared/sharpness.py --report   (prints the softest photos, writes nothing)

Each photo gets `sharp`: how much fine detail its sharpest parts have (a Laplacian filter on a grey
copy 800 px on its long side, so every photo is measured at the same size; see score()). Photos under
SOFT get the tag `soft`; the studios treat `soft` like `weak`, so automatic picks leave them out
and the photo library labels them Soft. A photo tagged by hand keeps its other tags.

The studio measures uploaded photos the same way in the browser (src/shared/sharpen.js), using
the same size and threshold. Browsers resize a little differently, so their scores land within about
20% of these, close enough for the line between soft and fine.
"""
import json, pathlib, sys
from PIL import Image, ImageFilter, ImageStat

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
LIBRARIES = ['springforth', 'integrity-flooring', 'mcmillan']
SIZE = 800
SOFT = 100         # keep in step with SOFT in sharpen.js. Under 250 the studio only suggests Sharpen (SOFTISH)

LAPLACE = ImageFilter.Kernel((3, 3), [0, 1, 0, 1, -4, 1, 0, 1, 0], scale=1, offset=128)

def score(path):
    """The detail in the sharpest parts of the photo: the Laplacian's variance in each cell of a 4 by 4
    grid, averaged over the three best cells. A photo with a sharp subject on a soft background
    (shallow focus) scores well; one that is soft all over doesn't."""
    im = Image.open(path).convert('L')
    im.thumbnail((SIZE, SIZE))
    lap = im.filter(LAPLACE)
    w, h = lap.size
    cells = []
    for i in range(4):
        for j in range(4):
            box = (i * w // 4 + 2, j * h // 4 + 2, (i + 1) * w // 4 - 2, (j + 1) * h // 4 - 2)
            cells.append(ImageStat.Stat(lap.crop(box)).var[0])
    cells.sort(reverse=True)
    return round(sum(cells[:3]) / 3, 1)

def run(report):
    rows = []
    for slug in LIBRARIES:
        lib = ROOT / slug / 'library'
        man = lib / 'manifest.json'
        if not man.exists():
            continue
        raw = man.read_text()
        data = json.loads(raw)
        # written back in the file's own layout (its indent, its ending), so the diff is only the scores
        second = raw.split('\n')[1] if '\n' in raw else ''
        indent = len(second) - len(second.lstrip(' '))
        ascii_only = not any(ord(ch) > 127 for ch in raw)
        for e in data.get('images', []):
            f = lib / e['file']
            if not f.exists():
                continue
            s = score(f)
            rows.append((s, slug, e['file']))
            if report:
                continue
            e['sharp'] = s
            tags = [t for t in e.get('tags', []) if t != 'soft']
            e['tags'] = tags + (['soft'] if s < SOFT else [])
        if not report:
            man.write_text(json.dumps(data, indent=indent, ensure_ascii=ascii_only) + ('\n' if raw.endswith('\n') else ''))
    rows.sort()
    soft = [r for r in rows if r[0] < SOFT]
    print(f'{len(rows)} photos measured, {len(soft)} soft (under {SOFT})')
    for s, slug, f in rows[:40] if report else soft:
        print(f'  {s:8.1f}  {slug}/{f}')

if __name__ == '__main__':
    run('--report' in sys.argv)
