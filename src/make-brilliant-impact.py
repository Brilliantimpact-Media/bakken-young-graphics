#!/usr/bin/env python3
"""Derive Brilliant Impact's studio template from Integrity Flooring's.

Brilliant Impact gets everything Integrity has (saved templates leading AI art direction, the
calendar, carousels, fades and lines, the editor), so it starts from Integrity's finished
template. Only the look differs: words first on their own designed pages (low-poly purple,
grainy and pastel gradients, a red-white-blue wash, scrapbook paper), Titillium Web and Lato with
a marker accent, and their logo and blue-to-purple line at the foot. Those parts live in
src/brilliant-impact/*.js and the art in brilliant-impact/art (make-art.py).

Run:  python3 src/make-springforth.py && python3 src/make-integrity.py && python3 src/make-brilliant-impact.py   (then src/build.py)
"""
import pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
s = (ROOT / 'src/template-integrity-flooring.html').read_text()
blk = lambda name: (ROOT / 'src/brilliant-impact' / name).read_text()
ifl = lambda name: (ROOT / 'src/integrity-flooring' / name).read_text()

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ('anchor', s.count(a), a[:90])
    s = s.replace(a, b)

def rep_between(start, end, new):
    global s
    i = s.index(start); j = s.index(end, i); s = s[:i] + new + s[j:]

# ================= identity / fonts / theme =================
rep("<title>Integrity Flooring Graphics</title>", "<title>Brilliant Impact Graphics</title>")
rep('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Big+Shoulders+Display:wght@800&family=IBM+Plex+Mono:wght@500&family=Instrument+Sans:wght@500;600&family=Figtree:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,500;1,600;1,700;1,800&display=swap">',
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Titillium+Web:wght@200;300;400;600;700;900&family=Lato:ital,wght@0,300;0,400;0,700;0,900;1,400;1,700&family=Permanent+Marker&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,400;1,9..144,500&display=swap">')
s = s.replace('"Figtree",sans-serif', '"Lato",sans-serif')
# Their headline face is Titillium Web and body Lato (their whiteboard's brand fonts). Their
# accent script, Have Heart, has no web version, so Permanent Marker (on their own font list)
# stands in; Fraunces stands in for the soft serif of their quote pages.
rep("const HAND = '\"Anton\", \"Arial Narrow\", Impact, sans-serif';\nconst SERIF = HAND;\nconst SANS = '\"Proxima Nova\", \"Figtree\", \"Helvetica Neue\", Arial, sans-serif';\n"
    "const FONT_STACKS = { sans:SANS, hand:HAND, display:'\"Big Shoulders Display\", Impact, sans-serif', inst:'\"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif', mono:'\"IBM Plex Mono\", Menlo, monospace' };",
    "const HAND = '\"Permanent Marker\", \"Marker Felt\", cursive';\nconst SERIF = '\"Fraunces\", Georgia, serif';\nconst SANS = '\"Lato\", \"Helvetica Neue\", Arial, sans-serif';\n"
    "const FONT_STACKS = { sans:SANS, hand:HAND, serif:SERIF, display:'\"Titillium Web\", \"Helvetica Neue\", Arial, sans-serif' };")
rep('<select id="profileSel" class="profile" aria-label="Client"><option value="integrity-flooring">Integrity Flooring</option></select>',
    '<select id="profileSel" class="profile" aria-label="Client"><option value="brilliant-impact">Brilliant Impact</option></select>')
s = s.replace("--accent:#8f0000; --accent-ink:#ffffff; --accent-soft:#f6e3e1;", "--accent:#7f54c2; --accent-ink:#ffffff; --accent-soft:#ece4f8;")
s = s.replace("--focus:#8f0000;", "--focus:#7f54c2;")
s = s.replace("--accent:#d8574f; --accent-ink:#1f0505; --accent-soft:#3f1a18;", "--accent:#b28ef0; --accent-ink:#1a0d33; --accent-soft:#2f2547;")
s = s.replace("--focus:#d8574f;", "--focus:#b28ef0;")
s = s.replace("background:rgba(143,0,0,.8)", "background:rgba(127,84,194,.8)")
s = s.replace("background:linear-gradient(135deg,#8f0000,#6c0d0f);color:#fff;border-color:#8f0000", "background:linear-gradient(135deg,#0595ce,#7f54c2);color:#fff;border-color:#7f54c2")
s = s.replace("ctx.strokeStyle = '#8f0000'; ctx.lineWidth = 1.5*k;", "ctx.strokeStyle = '#7f54c2'; ctx.lineWidth = 1.5*k;")
s = s.replace("rgba(143,0,0,.55)", "rgba(127,84,194,.55)").replace("rgba(143,0,0,0)", "rgba(127,84,194,0)")

# ================= text defaults / constants / state =================
rep("size:60, italic:false, weight:800, color:'#8f0000', align:'center', lh:1.14, shadow:false, upper:false, ls:0, font:'sans', shade:NO_SHADE() }, o);",
    "size:60, italic:false, weight:700, color:'#5b5b5b', align:'center', lh:1.1, shadow:false, upper:false, ls:0, font:'display', shade:NO_SHADE() }, o);")
rep_between("const COLORS = [", "const LOGO_SRCS = {",
"""const COLORS = [
  ['#5b5b5b','Grey'],['#7f54c2','Purple'],['#e248e1','Magenta'],['#0595ce','Blue'],['#01f3ff','Cyan'],['#ffffff','White'],['#1d1d24','Ink']
];
const SHADE_COLORS = [['#000000','Black'],['#7f54c2','Purple'],['#0595ce','Blue'],['#ffffff','White']];
const LS = { prefs:'bi-prefs-v1', drafts:'bi-drafts-v1', photos:'bi-photos-v1', calendar:'bi-calendar-v1' };
""")
rep_between("const LOOKS = {", "let S = {",
"""const LOOKS = {
  brand: { label:'Brand colours', accent:'#7f54c2', text:'#5b5b5b', shadow:false, dim:null, fade:null, swatch:['#ffffff','#7f54c2'] },
};
""")
i = s.index("let S = {"); j = s.index("\n", s.index("els:[]", i))
s = s[:i] + ("let S = { template:'headline', size:'portrait', textPos:'tc', look:'brand', style:'classic', wave:'none', waveStyle:'a', noteFill:'#ffffff', noteRot:0,\n"
             "          bg:{kind:'paper', ground:'lowpoly', seed:11, zoom:1, ox:0, oy:0, dim:0, fadePos:'none', fade:0.45, fadeSize:0.55, fadeColor:'#000000'}, els:[], sel:null };") + s[j:]

# ================= the art layer: their pages instead of the oak floor =================
rep("const RED = '#8f0000', QUOTE_INK = '#5c4b55';", "")
rep_between("const GROUNDS = {", "IMG.tex = {};",
"""const GROUNDS = { lowpoly:'Low-poly purple', 'lowpoly-band':'Violet band', lavender:'Lavender', grain:'Gradient', 'grain-lines':'Gradient + lines', pastel:'Pastel', liberty:'Red, white and blue', paper:'Scrapbook paper', crumple:'Crumpled paper', orbs:'Colour orbs', rising:'Low-poly blue', white:'White' };
const COLOR_GROUNDS = { white:'#ffffff' };
const DARK_GROUNDS = ['grain', 'grain-lines'];
const isDarkGround = () => S.bg.kind !== 'photo' && DARK_GROUNDS.includes(S.bg.ground);
const NOTE_FILLS = [['#ffffff','White'],['#f5f0fb','Lavender'],['#7f54c2','Purple']];
const DARK_CARDS = ['#7f54c2'];
const TAPE_FILLS = ['#e9e4f5'];
""")
rep("    one('art/paper.jpg').then(i => IMG.tex.paper = i),\n",
    "    fetch('art/pages/index.json').then(r => r.json()).then(j => Promise.all(j.pages.map(p => one('art/pages/' + p + '.jpg').then(i => { if (i) IMG.tex[p] = i; })))).catch(() => {}),\n")
rep_between("function drawGround(ctx, w, h, style){", "// ---------- the frame ----------",
"""function drawGround(ctx, w, h, style){
  const im = IMG.tex[style] || (!COLOR_GROUNDS[style] && IMG.tex.lowpoly);
  if (!im) { ctx.fillStyle = COLOR_GROUNDS[style] || '#f3eefb'; ctx.fillRect(0, 0, w, h); return; }
  const s = Math.max(w/im.naturalWidth, h/im.naturalHeight);
  const dw = im.naturalWidth*s, dh = im.naturalHeight*s;
  ctx.drawImage(im, (w-dw)/2, (h-dh)/2, dw, dh);
}

""")
# a collage sits on scrapbook paper, tilted a little, leaving the footer clear
rep_between("function collageCells(grid, w, h){", "function hexA(hex, a){",
"""function collageCells(grid, w, h){
  const p = w*0.07, g = w*0.03, top = h*0.05, bot = h*0.83, cw = (w - p*2 - g)/2, ch = (bot - top - g)/2;
  if (grid === '2x2') return [[p,top,cw,ch],[p+cw+g,top,cw,ch],[p,top+ch+g,cw,ch],[p+cw+g,top+ch+g,cw,ch]];
  return [[p,top,cw,ch],[p+cw+g,top,cw,ch],[p,top+ch+g,w-p*2,ch]];
}
""")
# Gallery was an Integrity look; here the page is always the page
s = s.replace("drawGround(ctx, w, h, gallery && !bg.pageSet ? 'gallery' : bg.ground || 'paper');", "drawGround(ctx, w, h, bg.ground || 'lowpoly');")

# ================= layout + generator =================
rep(ifl('layout.js'), blk('layout.js'))
rep(ifl('generate.js'), blk('generate.js'))

# ================= HTML: template tiles, controls =================
tile = lambda t, label, svg: (f'        <button class="tile" data-t="{t}" aria-pressed="false">\n'
    f'          <svg viewBox="0 0 44 44"><rect x="2" y="2" width="40" height="40" rx="4" fill="#efe6fb"/>{svg}</svg><span>{label}</span></button>\n')
G = '#5b5b5b'; P = '#7f54c2'; C = '#62cdd6'; B = '#0595ce'
FOOT = f'<path d="M6 38h6" stroke="{B}" stroke-width="2"/><path d="M14 38h24" stroke="{P}" stroke-width="1"/>'
rep_between('      <div class="tiles" id="tiles">', '      </div>\n      <div id="designPicks"></div>',
'      <div class="tiles" id="tiles">\n' +
tile('headline', 'Statement', f'<path d="M30 2h12v14z" fill="#8b4fe0"/><path d="M9 13h24M9 18h20" stroke="{G}" stroke-width="3.4"/><path d="M9 25h16" stroke="{C}" stroke-width="5"/><path d="M10 25h13" stroke="{P}" stroke-width="2"/>' + FOOT) +
tile('note', 'Soft quote', f'<ellipse cx="22" cy="19" rx="16" ry="8" fill="none" stroke="#ffffff" stroke-width="1.2"/><path d="M11 17h22" stroke="#1d1d24" stroke-width="2.4"/><path d="M15 22h14" stroke="{P}" stroke-width="2.4"/>' + FOOT) +
tile('quote', 'Quote', f'<rect x="2" y="2" width="40" height="40" rx="4" fill="#7c83e6"/><path d="M30 7a3 3 0 1 1 1 4" stroke="#f08ca0" stroke-width="3" fill="none"/><path d="M9 16h24M9 21h22M9 26h16" stroke="#ffffff" stroke-width="2"/>') +
tile('list', 'Tips', f'<path d="M10 8h24" stroke="{B}" stroke-width="3.6"/><path d="M8 17l3-2 3 2M17 17h18M8 24l3-2 3 2M17 24h18M8 31l3-2 3 2M17 31h18" stroke="{G}" stroke-width="1.6" fill="none"/>' + FOOT) +
tile('photo', 'Photo + words', f'<rect x="2" y="2" width="40" height="40" rx="4" fill="#8a7a6a"/><path d="M8 24h24M8 29h18" stroke="#ffffff" stroke-width="3"/>' + FOOT) +
tile('collage', 'Collage', f'<rect x="2" y="2" width="40" height="40" rx="4" fill="#ece7e1"/><rect x="6" y="6" width="15" height="13" fill="#9a8f84" transform="rotate(-4 13 12)"/><rect x="23" y="7" width="15" height="13" fill="#7d8fa0" transform="rotate(3 30 13)"/><rect x="6" y="21" width="15" height="12" fill="#a6907c"/><rect x="23" y="21" width="15" height="12" fill="#8c9a86"/>' + FOOT) +
tile('logo', 'Photo only', f'<rect x="2" y="2" width="40" height="40" rx="4" fill="#8a7a6a"/>' + FOOT))
# Integrity's frame, look and business switches have nothing to do here
for row in ['<div class="row"><label>Frame</label>\n        <div class="seg" id="waveSeg">', '<div class="row"><label>Frame</label>\n        <div class="seg" id="frameSeg">',
            '<div class="row"><label>Style</label>\n        <div class="seg" id="styleSeg">', '<div class="row"><label>Brand</label>\n        <div class="seg" id="brandSeg">']:
    rep(row, row.replace('<div class="row">', '<div class="row" hidden>', 1))
rep('<div class="subh">Integrity photos</div>', '<div class="subh">Photos</div>')
rep('<div class="kicker">Integrity Flooring studio</div>', '<div class="kicker">Brilliant Impact studio</div>')
rep('A photo fills the background. On Before + after, click the small photo first and the next one you pick goes there. You can also drag a photo onto the canvas or paste one (⌘V).',
    'Most of their graphics are words on one of their pages. A photo fills the background on Photo + words; you can also drag one onto the canvas or paste it (⌘V).')
rep_between('        <button data-v="band" aria-pressed="false">Red band</button>', '      </div></div>',
"""        <button data-v="headline" aria-pressed="false">Statement</button>
        <button data-v="note" aria-pressed="false">Soft quote</button>
        <button data-v="quote" aria-pressed="false">Quote</button>
        <button data-v="list" aria-pressed="false">Tips</button>
        <button data-v="photo" aria-pressed="false">Photo + words</button>
""")
i = s.index('<p>Type the headline (first line)'); j = s.index('</p>', i)
s = s[:i] + '<p>Type the headline with its accent after a slash, like <b>Ready to fix the / gap?</b> Put a quote in quotation marks with the name on the next line. A line ending in a colon followed by three lines makes a tips page. Keep pressing Generate until you like one' + s[j:]
rep('placeholder="Your floor, your way.&#10;&#10;…or paste a review in quotation marks"', 'placeholder="Ready to fix the / gap?&#10;&#10;…or paste a quote in quotation marks"')
rep_between('    <div class="row" style="margin-bottom:8px"><label>Style</label><div class="seg" id="genStyle">', '    <div class="chips" id="topicChips"',
"""    <div class="row" style="margin-bottom:8px" hidden><label>Style</label><div class="seg" id="genStyle">
        <button data-v="classic" aria-pressed="true">Brand</button>
      </div></div>
""")

# ================= controls =================
rep_between("async function setTemplate(t){", "$('#tiles').addEventListener('click'",
"""async function setTemplate(t){
  pushUndo(); S.template = t; S.frameFor = null; S.bg.pageSet = false;
  // words go on one of their pages; only the photo layouts need a photo
  if (t === 'collage') { if (S.bg.kind !== 'collage' && await randomBackground('collage') === 'none') toast('A collage needs at least 3 photos in the library'); }
  else if (t === 'photo' || t === 'logo') { if (S.bg.kind !== 'photo' && await randomBackground(t) === 'none') toast('Add photos to the library, or upload one below'); }
  else if (S.bg.kind === 'collage' || S.bg.kind === 'photo') await randomBackground(t);
  else { S.bg.ground = TEMPLATE_PAGE[t] || S.bg.ground; IMG.src = { kind:'ground', ground:S.bg.ground }; }
  templateDefaults(); layout();
  syncControls(); renderInspector(); renderResults(); render();
}
""")
rep("box.append(row('Logo', seg([['lockup','Integrity'],['wordmark','+ tagline'],['mark','Larry’s'],['footer','Division tag']],",
    "box.append(row('Logo', seg([['lockup','Logo'],['mark','Bulb']],")
rep("box.append(row('Colour', seg([['color','Red'],['white','White']],", "box.append(row('Colour', seg([['color','Colour'],['white','White']],")
rep("box.append(row('Font', seg([['sans','Clean'],['hand','Block'],['display','Big'],['inst','Modern'],['mono','Mono']], ()=>el.font||'sans', v=>el.font=v)));",
    "box.append(row('Font', seg([['display','Titillium'],['sans','Lato'],['hand','Marker'],['serif','Serif']], ()=>el.font||'display', v=>el.font=v)));")
rep("`integrity-flooring-${slug}-${w}x${hh}.png`", "`brilliant-impact-${slug}-${w}x${hh}.png`")
rep("if (await randomBackground(t) === 'none') toast('Add Integrity photos to the library, or upload one below'); }", "if (await randomBackground(t) === 'none') toast('Add photos to the library, or upload one below'); }") if s.count("Add Integrity photos to the library") else None
rep("// ---------- Integrity image library (their own photos; no stock search) ----------", "// ---------- Brilliant Impact image library (their own photos; no stock search) ----------")
rep("const KINDS = { all:'All', after:'Finished', before:'Before', during:'In progress', showroom:'Showroom', team:'Team', product:'Products' };",
    "const KINDS = { all:'All', team:'Team', ministry:'Ministry', work:'Our work', other:'Other' };")
rep("in the Integrity library", "in the Brilliant Impact library")
rep("Add Integrity’s photos to get started", "Add Brilliant Impact’s photos to get started")
rep("// ---------- Integrity art layer ----------\n// Frame pieces, stickers and the oak page: all made by src/integrity-flooring/make-art.py from\n// their logos and photos, to the measurements of their 2026 Canva master.\n",
    "// ---------- Brilliant Impact art layer ----------\n// Their pages and stickers: all drawn by src/brilliant-impact/make-art.py in their brand colours,\n// after their Canva designs. Nothing is taken from Canva.\n")
rep("// Stickers: five stars and a check mark. One click drops one on the page; from there it is an\n// ordinary element you can drag, resize and tilt.\n",
    "// Stickers: their brush highlights, arrows, marker scribbles, sparkles and line drawings. One\n// click drops one on the page; from there it is an ordinary element you can drag, resize and tilt.\n")

# ================= their teal brush behind an accent word =================
# a line left empty has no brush either
rep("if (el.shade && el.shade.style !== 'none') drawShade(ctx, el.shade, textExtent", "if (el.shade && el.shade.style !== 'none' && String(el.text || '').trim()) drawShade(ctx, el.shade, textExtent")
# A text shading style of its own: the brush sticker stretched behind the words, so it always
# fits the accent however long it becomes.
rep("""function drawShade(ctx, sh, b){
  if (!sh || sh.style === 'none' || sh.alpha <= 0) return;""", """const brushBand = sh => /^block/.test(sh.art || '') ? [-0.14, 1.14] : [0.12, 0.95];
function drawShade(ctx, sh, b){
  if (!sh || sh.style === 'none' || sh.alpha <= 0) return;
  if (sh.style === 'brush') {
    const im = IMG.stickers[sh.art || 'brush-teal']; if (!im) return;
    const px = b.h*0.25 + b.h*(sh.size || 0)*0.5, [top, tall] = brushBand(sh);
    ctx.save(); ctx.globalAlpha = Math.min(1, sh.alpha);
    ctx.drawImage(im, b.x - px, b.y + b.h*top, b.w + px*2, b.h*tall);
    ctx.restore(); return;
  }
  // a marker loop drawn around the words, sized to them
  if (sh.style === 'ring') {
    const im = IMG.stickers[sh.art || 'circle-blue']; if (!im) return;
    const px = b.h*0.55 + b.w*0.06, py = b.h*0.45;
    ctx.save(); ctx.globalAlpha = Math.min(1, sh.alpha);
    ctx.drawImage(im, b.x - px, b.y - py, b.w + px*2, b.h + py*2);
    ctx.restore(); return;
  }""")
rep("box.append(row('Style', seg([['none','None'],['glow','Soft fade'],['box','Box']], ()=>el.shade.style, v=>el.shade.style=v)));",
    "box.append(row('Style', seg([['none','None'],['brush','Brush'],['ring','Circle'],['glow','Soft fade'],['box','Box']], ()=>el.shade.style, v=>{ el.shade.style=v; if ((v === 'brush' || v === 'ring') && el.shade.alpha < 0.6) el.shade.alpha = 1; })));")
s = s.replace("// integrity-flooring/library/manifest.json", "// brilliant-impact/library/manifest.json")

# ================= sticker colour =================
# Any sticker can be recoloured: the drawing keeps its shape and texture (its transparency), and
# takes one colour. "Original" puts its own colours back.
rep("""function drawSticker(ctx, el){
  const im = IMG.stickers[el.name]; if (!im) return;""", """const TINTED = {};
function tinted(im, name, hex){
  const key = name + hex;
  if (!TINTED[key]) {
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = hex; x.fillRect(0, 0, c.width, c.height);
    c.naturalWidth = c.width; c.naturalHeight = c.height; TINTED[key] = c;
  }
  return TINTED[key];
}
function drawSticker(ctx, el){
  let im = IMG.stickers[el.name]; if (!im) return;
  if (el.tint) im = tinted(im, el.name, el.tint);""")
rep("""    box.append(h('p',{class:'hint',style:'margin-bottom:8px'}, 'A sticker. Drag to move, corners to resize.'));""",
    """    box.append(h('p',{class:'hint',style:'margin-bottom:8px'}, 'A sticker. Drag to move, corners to resize.'));
    box.append(row('Colour', swatches(COLORS, ()=>el.tint||'', v=>el.tint=v)));
    if (el.tint) box.append(row('', h('button',{class:'btn sm',onclick:()=>{ pushUndo(); delete el.tint; render(); renderInspector(); }}, 'Original colours')));""")

# ================= double-click: the brush or circle comes off the words =================
# A sticker can be stretched (sy, its height against its natural shape), so a brush taken off
# its words keeps exactly the size it had behind them.
rep("  const hh = el.w * (im.naturalHeight/im.naturalWidth);\n  ctx.translate(el.x + el.w/2, el.y + hh/2);",
    "  const hh = el.w * (im.naturalHeight/im.naturalWidth) * (el.sy || 1);\n  ctx.translate(el.x + el.w/2, el.y + hh/2);")
rep("  if (el.type === 'sticker') return { x:el.x, y:el.y, w:el.w, h:el.w*stickerAspect(el) };",
    "  if (el.type === 'sticker') return { x:el.x, y:el.y, w:el.w, h:el.w*stickerAspect(el)*(el.sy || 1) };")
rep("function toDesign(e){ const r = cv.getBoundingClientRect(); return [ (e.clientX-r.left)*W()/r.width, (e.clientY-r.top)*H()/r.height ]; }\n",
"""function toDesign(e){ const r = cv.getBoundingClientRect(); return [ (e.clientX-r.left)*W()/r.width, (e.clientY-r.top)*H()/r.height ]; }
// Double-click words that carry a brush or circle: it becomes its own sticker, right where it
// was, just under the words, so either can then be dragged on its own.
cv.addEventListener('dblclick', e => {
  const [x, y] = toDesign(e), el = hitEl(x, y), sh = el && el.shade;
  if (!el || el.type !== 'text' || !sh || (sh.style !== 'brush' && sh.style !== 'ring')) return;
  const art = sh.art || (sh.style === 'ring' ? 'circle-blue' : 'brush-teal'), im = IMG.stickers[art]; if (!im) return;
  e.stopImmediatePropagation(); pushUndo();
  const b = textExtent(ctx, el); let r;
  if (sh.style === 'brush') { const px = b.h*0.25 + b.h*(sh.size || 0)*0.5, [top, tall] = brushBand(sh); r = { x:b.x - px, y:b.y + b.h*top, w:b.w + px*2, h:b.h*tall }; }
  else { const px = b.h*0.55 + b.w*0.06, py = b.h*0.45; r = { x:b.x - px, y:b.y - py, w:b.w + px*2, h:b.h + py*2 }; }
  const mark = { id:'mark-' + Date.now().toString(36), type:'sticker', name:art, x:r.x, y:r.y, w:r.w, sy:r.h / (r.w * im.naturalHeight/im.naturalWidth), rot:0 };
  el.shade = NO_SHADE();
  S.els.splice(S.els.indexOf(el), 0, mark);
  S.sel = el.id; renderInspector(); render(); try { persist(); } catch {}
  toast((sh.style === 'ring' ? 'The circle' : 'The brush') + ' is its own piece now. Drag the words or it on its own.');
});
""")

# ================= holiday stickers =================
# A section of their own under the doodles, in calendar order with their names
# (src/brilliant-impact/make-holiday-stickers.py).
rep("""  for (const s of STICKERS.filter(x => x.file !== 'reveal-slider.png')) {
    const name = s.file.replace('.png','');
    box.append(h('button',{title:name.replace(/-/g,' '),onclick:()=>addSticker(name)},
      h('img',{src:'art/stickers/' + s.file,alt:name})));
  }
}""", """  const isHoliday = x => (x.themes || []).includes('holiday');
  for (const s of STICKERS.filter(x => !isHoliday(x))) {
    const name = s.file.replace('.png','');
    box.append(h('button',{title:name.replace(/-/g,' '),onclick:()=>addSticker(name)},
      h('img',{src:'art/stickers/' + s.file,alt:name})));
  }
  const hol = STICKERS.filter(isHoliday); if (!hol.length) return;
  box.append(h('div',{class:'subh',style:'grid-column:1/-1;margin:10px 0 2px'}, 'Holidays and seasons'));
  const grid = h('div',{class:'holstickers',style:'grid-column:1/-1'});
  for (const s of hol) { const name = s.file.replace('.png','');
    grid.append(h('button',{title:s.label + ' (' + s.when + ')',onclick:()=>addSticker(name)}, h('img',{src:'art/stickers/' + s.file,alt:''}), h('span',{}, s.label))); }
  box.append(grid);
}""")
s = s.replace('</style>', """.holstickers{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
.holstickers button{height:auto;min-height:76px;flex-direction:column;justify-content:flex-start;gap:4px;background:#fff;color:#4a4a4a}
.holstickers button:hover{background:#f3edfb}
.holstickers img{height:42px;width:auto}
.holstickers span{font-size:9.5px;line-height:1.15;text-align:center}
</style>""", 1)
# their fills are part see-through (so a recoloured one keeps its drawing); in its own colours a
# holiday sticker is backed with white, so it looks the same on every page
rep("""  if (el.tint) im = tinted(im, el.name, el.tint);""", """  if (el.tint) im = tinted(im, el.name, el.tint);
  else if ((STICKERS.find(x => x.file === el.name + '.png') || {}).label) im = backed(im, el.name);""")
rep("""const TINTED = {};""", """const TINTED = {};
function backed(im, name){
  const key = name + '|backed';
  if (!TINTED[key]) {
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d'), white = tinted(im, name, '#ffffff');
    for (let i = 0; i < 4; i++) x.drawImage(white, 0, 0);
    x.drawImage(im, 0, 0); c.naturalWidth = c.width; c.naturalHeight = c.height; TINTED[key] = c;
  }
  return TINTED[key];
}""")
# a new sticker lands in the first free spot: clear of the words, the logo and other stickers
rep("""  const taken = S.els.filter(e => e.type === 'sticker').length;
  const at = spots[taken % spots.length];
  S.els.push({ id:'sticker-' + Date.now(), type:'sticker', name, x:at[0], y:at[1], w:sw,""", """  const taken = S.els.filter(e => e.type === 'sticker').length;
  let at = spots[taken % spots.length], size = sw;
  if ((STICKERS.find(x => x.file === name + '.png') || {}).label) {
    size = w*0.2; const hgt = size*(im ? im.naturalHeight/im.naturalWidth : 1), L = w*0.055, R = w*0.945 - size, low = hh*0.89 - hgt, mid = (hh - hgt)/2, T = hh*0.04;
    const busy = S.els.filter(e => e.type !== 'fade' && e.type !== 'rule' && !(e.type === 'sticker' && /^footer|^fine-waves|^orbit|^mesh|^grid/.test(e.name || ''))).map(e => bbox(ctx, e.type === 'text' ? Object.assign({}, e) : e));
    const hits = ([x, y]) => busy.reduce((n, b) => n + Math.max(0, Math.min(x + size, b.x + b.w) - Math.max(x, b.x)) * Math.max(0, Math.min(y + hgt, b.y + b.h) - Math.max(y, b.y)), 0);
    at = [[R, low], [R, T], [L, low], [L, T], [R, mid], [(w - size)/2, low], [(w - size)/2, T], [L, mid]].map(p => [p, hits(p)]).sort((a, b) => a[1] - b[1])[0][0];
  }
  S.els.push({ id:'sticker-' + Date.now(), type:'sticker', name, x:at[0], y:at[1], w:size,""")

# ================= fonts / boot =================
i = s.index("  try { await Promise.all([document.fonts.load('400 40px \"Anton\"'),"); j = s.index("catch {}", i) + len("catch {}")
s = s[:i] + ("  try { await Promise.all(['300 40px','400 40px','600 40px','700 40px','900 40px'].map(f => document.fonts.load(`${f} \"Titillium Web\"`))\n"
             "    .concat(['400 40px','700 40px','italic 400 40px'].map(f => document.fonts.load(`${f} \"Lato\"`)), [document.fonts.load('400 40px \"Permanent Marker\"')],\n"
             "      ['500 40px','italic 500 40px'].map(f => document.fonts.load(`${f} \"Fraunces\"`)))); } catch {}") + s[j:]
# the opening page is their low-poly statement, with no photo needed
i = s.index("  // the opening page is a real graphic: everything here starts from a photo")
j = s.index("  await fontsReady(); render();", i)
s = s[:i] + "  if (S.bg.kind === 'paper' && !IMG.tex[S.bg.ground]) { S.bg.ground = TEMPLATE_PAGE[S.template] || 'lowpoly'; }\n" + s[j:]

for bad in ['Integrity', 'integrity', 'Larry', 'larrys', 'Figtree', 'Anton', 'oak', 'Oak', 'beforeafter', 'brandOf']:
    hits = [s[max(0, m.start()-60):m.start()+40].replace('\n', ' ') for m in re.finditer(re.escape(bad), s)]
    if hits: print('leftover', bad, len(hits), hits[:3])
(ROOT / 'src/template-brilliant-impact.html').write_text(s)
print('template-brilliant-impact.html written')
