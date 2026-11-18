#!/usr/bin/env python3
"""Derive Integrity Flooring's studio template from Spring Forth's.

Integrity gets everything Spring Forth has (AI art direction, the calendar, carousels, the
editor), so it starts from Spring Forth's finished template rather than the bare engine. Only the
look differs: where Spring Forth is a scrapbook of paper and waves, Integrity is photo first, with
red bands, a white fade behind the words and the Before/After labels from their 2026 posts. Those
parts live in src/integrity-flooring/*.js and are swapped in here.

Run:  python3 src/make-springforth.py && python3 src/make-integrity.py   (then src/build.py)
"""
import pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
s = (ROOT / 'src/template-springforth.html').read_text()
blk = lambda name: (ROOT / 'src/integrity-flooring' / name).read_text()
sf = lambda name: (ROOT / 'src/springforth' / name).read_text()

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ('anchor', s.count(a), a[:90])
    s = s.replace(a, b)

def rep_between(start, end, new):
    global s
    i = s.index(start); j = s.index(end, i); s = s[:i] + new + s[j:]

# ================= identity / fonts / theme =================
rep("<title>Spring Forth Graphics</title>", "<title>Integrity Flooring Graphics</title>")
rep('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chewy&family=Roboto+Slab:wght@300;400;500;600;700&family=Quicksand:wght@400;500;600;700&display=swap">',
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Big+Shoulders+Display:wght@800&family=IBM+Plex+Mono:wght@500&family=Instrument+Sans:wght@500;600&family=Figtree:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,500;1,600;1,700;1,800&display=swap">')
s = s.replace('"Quicksand",sans-serif', '"Figtree",sans-serif')
s = s.replace('font:400 15px "Chewy",cursive', 'font:800 13px "Figtree",sans-serif')
s = s.replace('font:400 25px/1.1 "Chewy",cursive', 'font:800 22px/1.1 "Figtree",sans-serif')
rep('.welcome-card h2{margin:0 0 10px;font:400 42px/1.05 "Chewy",cursive;color:var(--ink)}',
    '.welcome-card h2{margin:0 0 10px;font:800 36px/1.05 "Figtree",sans-serif;color:var(--ink)}')
# Canva's body and band face is Proxima Nova, which has no free webfont, so Figtree stands in, and
# the tall block letters of their BEAUTIFUL posts get Anton. A machine with Proxima Nova uses it.
rep("const HAND = '\"More Sugar\", \"Chewy\", \"Comic Sans MS\", cursive';\nconst SERIF = HAND;\nconst SANS = '\"Roboto Slab\", Georgia, serif';",
    "const HAND = '\"Anton\", \"Arial Narrow\", Impact, sans-serif';\nconst SERIF = HAND;\nconst SANS = '\"Proxima Nova\", \"Figtree\", \"Helvetica Neue\", Arial, sans-serif';\n"
    "const FONT_STACKS = { sans:SANS, hand:HAND, display:'\"Big Shoulders Display\", Impact, sans-serif', inst:'\"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif', mono:'\"IBM Plex Mono\", Menlo, monospace' };")
rep("function fontStr(el, size){ return `${el.italic?'italic ':''}${el.weight} ${size||el.size}px ${el.font === 'sans' ? SANS : SERIF}`; }",
    "function fontStr(el, size){ return `${el.italic?'italic ':''}${el.weight} ${size||el.size}px ${FONT_STACKS[el.font] || SERIF}`; }")
rep('<select id="profileSel" class="profile" aria-label="Client"><option value="springforth">Spring Forth</option></select>\n    <span>Academy</span>',
    '<select id="profileSel" class="profile" aria-label="Client"><option value="integrity-flooring">Integrity Flooring</option></select>\n    <span>Social graphics</span>')
s = s.replace("--accent:#03a2c6; --accent-ink:#ffffff; --accent-soft:#ddeef8;", "--accent:#8f0000; --accent-ink:#ffffff; --accent-soft:#f6e3e1;")
s = s.replace("--focus:#03a2c6;", "--focus:#8f0000;")
s = s.replace("--accent:#1cc1e0; --accent-ink:#04222b; --accent-soft:#123945;", "--accent:#d8574f; --accent-ink:#1f0505; --accent-soft:#3f1a18;")
s = s.replace("--focus:#1cc1e0;", "--focus:#d8574f;")
s = s.replace("background:rgba(3,162,198,.8)", "background:rgba(143,0,0,.8)")
s = s.replace("background:linear-gradient(135deg,#03a2c6,#1cc1e0);color:#fff;border-color:#03a2c6", "background:linear-gradient(135deg,#8f0000,#6c0d0f);color:#fff;border-color:#8f0000")
s = s.replace("ctx.strokeStyle = '#03a2c6'; ctx.lineWidth = 1.5*k;", "ctx.strokeStyle = '#8f0000'; ctx.lineWidth = 1.5*k;")
s = s.replace("rgba(3,162,198,.55)", "rgba(143,0,0,.55)").replace("rgba(3,162,198,0)", "rgba(143,0,0,0)")

# ================= text defaults =================
rep("size:60, italic:false, weight:400, color:'#03a2c6', align:'center', lh:1.2, shadow:false, upper:false, ls:0, font:'hand', shade:NO_SHADE() }, o);",
    "size:60, italic:false, weight:800, color:'#8f0000', align:'center', lh:1.14, shadow:false, upper:false, ls:0, font:'sans', shade:NO_SHADE() }, o);")

# ================= constants / state =================
rep_between("const COLORS = [", "const LOGO_SRCS = {",
"""const COLORS = [
  ['#8f0000','Integrity red'],['#6c0d0f','Deep red'],['#ffffff','White'],['#5c4b55','Review grey'],['#f4b400','Star gold'],['#c08a3e','Oak'],['#1f1a1a','Charcoal']
];
const SHADE_COLORS = [['#000000','Black'],['#8f0000','Integrity red'],['#6c0d0f','Deep red'],['#ffffff','White']];
const LS = { prefs:'ifl-prefs-v1', drafts:'ifl-drafts-v1', photos:'ifl-photos-v1', calendar:'ifl-calendar-v1' };
""")
rep_between("const LOOKS = {", "let S = {",
"""const LOOKS = {
  red:      { label:'Red writing',      accent:'#8f0000', text:'#5c4b55', shadow:false, dim:null, fade:null, swatch:['#ffffff','#8f0000'] },
  charcoal: { label:'Charcoal writing', accent:'#1f1a1a', text:'#5c4b55', shadow:false, dim:null, fade:null, swatch:['#ffffff','#1f1a1a'] },
};
""")
i = s.index("let S = {"); j = s.index("\n", s.index("els:[]", i))
s = s[:i] + ("let S = { template:'band', size:'portrait', textPos:'tc', look:'red', style:'classic', brand:'integrity', wave:'both', waveStyle:'b', noteFill:'#ffffff', noteRot:0,\n"
             "          bg:{kind:'paper', ground:'paper', seed:11, zoom:1, ox:0, oy:0, dim:0, fadePos:'none', fade:0.45, fadeSize:0.55, fadeColor:'#000000'}, els:[], sel:null };") + s[j:]
s = s.replace("waveWas:S.waveWas,", "waveWas:S.waveWas, frameFor:S.frameFor, logoOff:S.logoOff, brand:S.brand, style:S.style || 'classic',")

# ================= the art layer: Spring Forth's, with their grounds and cards swapped =================
rep("const SKY = '#1cc1e0', DEEP = '#03a2c6', GOLD = '#ffc000', BRONZE = '#bb8a2d';", "const RED = '#8f0000', QUOTE_INK = '#5c4b55';")
rep_between("const GROUNDS = {", "IMG.tex = {};",
"""const GROUNDS = { paper:'Oak floor', white:'White', cream:'Warm white', red:'Integrity red', black:'Charcoal' };
const COLOR_GROUNDS = { white:'#ffffff', cream:'#f5f0e8', red:'#8f0000', black:'#1f1a1a', gallery:'#F3F0EA' };
const DARK_GROUNDS = ['red', 'black'];
const isDarkGround = () => S.bg.kind !== 'photo' && DARK_GROUNDS.includes(S.bg.ground);
const NOTE_FILLS = [['#ffffff','White'],['#f5f0e8','Warm white'],['#8f0000','Red']];
const DARK_CARDS = ['#8f0000'];
const TAPE_FILLS = ['#f3e3c4'];
""")
rep("    one('art/cork.jpg').then(i => IMG.tex.cork = i),\n    one('art/torn-page.png').then(i => IMG.tex.torn = i),\n", "")
rep("""        one('art/waves/' + st + '-' + part + '.png').then(im => { IMG.waves[st + '-' + part] = im; })
          // the bottom pieces also come without their logo, for when the logo is its own piece on top
          .then(() => part === 'bottom' ? Promise.all(['plain'].map(v => one('art/waves/' + st + '-bottom-' + v + '.png').then(im => { if (im) IMG.waves[st + '-bottom-' + v] = im; }))) : null))));""",
"""        one('art/waves/' + st + '-' + part + '.png').then(im => { IMG.waves[st + '-' + part] = im; }))));""")
rep_between("function drawGround(ctx, w, h, style){", "// ---------- the wave frame ----------",
"""function drawGround(ctx, w, h, style){
  if (COLOR_GROUNDS[style]) { ctx.fillStyle = COLOR_GROUNDS[style]; ctx.fillRect(0, 0, w, h); return; }
  const im = IMG.tex.paper;
  if (!im) { ctx.fillStyle = '#b98a58'; ctx.fillRect(0,0,w,h); return; }
  const s = Math.max(w/im.naturalWidth, h/im.naturalHeight);
  const dw = im.naturalWidth*s, dh = im.naturalHeight*s;
  ctx.drawImage(im, (w-dw)/2, (h-dh)/2, dw, dh);
}

""")
# Gallery keeps its photos as pieces on a plain page, and those pieces carry no border at all
rep("function drawFramedPhoto(ctx, img, x, y, cw, ch, style, rot, seed, crop){\n", "function drawFramedPhoto(ctx, img, x, y, cw, ch, style, rot, seed, crop){\n  if (style === 'bare') { ctx.save(); ctx.translate(x + cw/2, y + ch/2); ctx.rotate(rot || 0); ctx.translate(-cw/2, -ch/2); drawCover(ctx, img, 0, 0, cw, ch, crop); ctx.restore(); return; }\n")
rep("function drawPhoto(ctx, w, h, bg){\n  if (bg.kind === 'photo' && IMG.bg) {", "function drawPhoto(ctx, w, h, bg){\n  const gallery = S.style === 'gallery';\n  if (bg.kind === 'photo' && IMG.bg && !gallery) {")
rep("  drawGround(ctx, w, h, bg.ground || 'paper');\n  if (bg.kind === 'collage'", "  drawGround(ctx, w, h, gallery && !bg.pageSet ? 'gallery' : bg.ground || 'paper');\n  if (bg.kind === 'collage'")
rep("  drawPhoto(ctx, w, h, S.bg);\n  if (S.bg.kind === 'photo' && S.bg.dim > 0) {", "  if (IMG.bg && IMG.src && (IMG.src.url || IMG.src.data)) IMG.lib[IMG.src.url || IMG.src.data] = IMG.bg;   // Gallery's photo piece reads it from here\n  drawPhoto(ctx, w, h, S.bg);\n  if (S.style !== 'gallery' && (S.bg.kind === 'photo' || S.style === 'reveal') && S.bg.dim > 0) {")
# a collage fills the page in a tight grid, with the footer over it (page 10 of their master)
rep_between("function collageCells(grid, w, h){", "function hexA(hex, a){",
"""function collageCells(grid, w, h){
  if (S.style === 'gallery') { const p = w*0.059, g = w*0.015, cw = (w - p*2 - g)/2, ch = (h*0.72 - p - g)/2;
    return grid === '2x2' ? [[p,p,cw,ch],[p+cw+g,p,cw,ch],[p,p+ch+g,cw,ch],[p+cw+g,p+ch+g,cw,ch]] : [[p,p,cw,ch],[p+cw+g,p,cw,ch],[p,p+ch+g,w-p*2,ch]]; }
  const g = w*0.03, cw = (w - g)/2, ch = (h - g)/2;
  if (grid === '2x2') return [[0,0,cw,ch],[cw+g,0,cw,ch],[0,ch+g,cw,ch],[cw+g,ch+g,cw,ch]];
  return [[0,0,cw,ch],[cw+g,0,cw,ch],[0,ch+g,w,ch]];
}
""")

# ================= layout + look =================
rep(sf('layout.js'), blk('layout.js'))
# Spring Forth's designed layouts (src/springforth/designs.js) are theirs alone
rep_between('// ---------- designed layouts: Learner Spotlight', '// Apply the look: handwriting', "const DESIGNS = {};\nconst isDesign = () => false;\nconst STYLED_PHOTOS = [];\nfunction renderDesignPicks(){}\n")
# colours are the layout's: it knows what each word sits on
rep_between("// Apply the look: handwriting", "// ---------- text measuring ----------",
"""// The layout colours everything, since it knows what each word sits on; a look change just
// lays the page out again.
function applyLook(withPhoto){ if (withPhoto) { templateDefaults(); layout(); } }

""")
# photos run at full strength on their posts, so nothing dims one unless Auto-adjust is pressed
rep("function autoContrast(announce){\n  if (S.bg.kind !== 'photo' || !IMG.bg)", "function autoContrast(announce){\n  if (announce === false) return;\n  if (S.bg.kind !== 'photo' || !IMG.bg)")

# ================= HTML: template tiles, controls, background section =================
tile = lambda t, label, svg: (f'        <button class="tile" data-t="{t}" aria-pressed="false">\n'
    f'          <svg viewBox="0 0 44 44"><rect x="2" y="2" width="40" height="40" rx="4" fill="#b98a58"/>{svg}</svg><span>{label}</span></button>\n')
W = '#ffffff'; R = '#8f0000'
rep_between('      <div class="tiles" id="tiles">', '      </div>\n      <div id="designPicks"></div>\n      <div class="row" style="margin-top:10px"><label for="size">Size</label>',
'      <div class="tiles" id="tiles">\n' +
tile('band', 'Red band', f'<path d="M4 4h22v9H4z" fill="{W}" opacity=".8"/><rect x="2" y="32" width="40" height="10" fill="{R}"/><path d="M10 37h24" stroke="{W}" stroke-width="2.4"/>') +
tile('beforeafter', 'Before + after', f'<rect x="7" y="7" width="17" height="20" fill="#6f4a28" stroke="{W}" stroke-width="2" transform="rotate(-6 15 17)"/><path d="M7 36h12" stroke="{W}" stroke-width="3.2"/><rect x="2" y="40" width="40" height="2" fill="{R}"/>') +
tile('stage', 'Stage label', f'<path d="M7 36h14" stroke="{W}" stroke-width="3.6"/><path d="M28 36h9" stroke="{W}" stroke-width="2"/><rect x="2" y="40" width="40" height="2" fill="{R}"/>') +
tile('headline', 'Top band', f'<rect x="2" y="2" width="40" height="10" fill="{R}"/><path d="M10 7h24" stroke="{W}" stroke-width="2.4"/><path d="M6 37h13" stroke="{R}" stroke-width="3"/>') +
tile('photo', 'Big word', f'<path d="M2 2h40v14H2z" fill="{W}" opacity=".85"/><path d="M8 9h28" stroke="{R}" stroke-width="5"/><rect x="2" y="34" width="40" height="8" fill="{R}"/>') +
tile('quote', 'Review', f'<path d="M2 2h40v24H2z" fill="{W}" opacity=".85"/><path d="M12 8h20" stroke="#f4b400" stroke-width="3" stroke-dasharray="3 1"/><path d="M9 14h26M12 19h20" stroke="#5c4b55" stroke-width="2"/><path d="M14 35h16" stroke="{W}" stroke-width="3"/>') +
tile('list', 'Checklist', f'<rect x="2" y="2" width="40" height="9" fill="{R}"/><rect x="7" y="14" width="30" height="6" fill="{W}"/><rect x="7" y="22" width="30" height="6" fill="{W}"/><rect x="7" y="30" width="30" height="6" fill="{W}"/>') +
tile('collage', 'Grid', f'<path d="M22 2v40M2 22h40" stroke="{W}" stroke-width="2"/>') +
tile('note', 'Card', f'<rect x="10" y="9" width="24" height="20" fill="{W}"/><path d="M15 16h14M17 21h10" stroke="{R}" stroke-width="2.4"/><rect x="2" y="34" width="40" height="8" fill="{R}"/>') +
tile('logo', 'Photo only', f'<path d="M26 35h12" stroke="{W}" stroke-width="3"/><rect x="2" y="40" width="40" height="2" fill="{R}"/>'))
rep("""          <button data-v="a" aria-pressed="true">Blue wave</button>
          <button data-v="b" aria-pressed="false">Plain wave</button>
          <button data-v="c" aria-pressed="false">White footer</button>""",
"""          <button data-v="a" aria-pressed="true">Integrity</button>
          <button data-v="b" aria-pressed="false">Larry’s top</button>
          <button data-v="c" aria-pressed="false">Red footer</button>
          <button data-v="d" aria-pressed="false">Larry’s foot</button>""")
rep('<label>Wave</label>', '<label>Frame</label>')
# the feed is two businesses, so which one a graphic is for is a choice of its own
rep('''      <div class="row" id="noteFillRow">''', '''      <div class="row"><label>Style</label>
        <div class="seg" id="styleSeg">
          <button data-v="classic" aria-pressed="true">Canva</button>
          <button data-v="reveal" aria-pressed="false">Reveal</button>
          <button data-v="gallery" aria-pressed="false">Gallery</button>
        </div></div>
      <div class="row"><label>Brand</label>
        <div class="seg" id="brandSeg">
          <button data-v="integrity" aria-pressed="true">Integrity</button>
          <button data-v="larrys" aria-pressed="false">Larry’s</button>
        </div></div>
      <div class="row" id="noteFillRow">''')
rep('<div class="subh" style="margin-top:0">Paper</div>', '<div class="subh" style="margin-top:0">Page</div>')
rep('<div class="subh">Spring Forth photos</div>', '<div class="subh">Integrity photos</div>')
rep('title="3–4 library photos, taped and tilted"', 'title="Four library photos in a grid"')
rep('title="Generate a photo collage"', 'title="Generate a photo grid"')
s = s.replace('>⊞ Collage</button>', '>⊞ Grid</button>')
rep('On a paper layout a photo lands framed on the page; on Photo or Logo it fills the background. You can also drag a photo onto the canvas or paste one (⌘V).',
    'A photo fills the background. On Before + after, click the small photo first and the next one you pick goes there. You can also drag a photo onto the canvas or paste one (⌘V).')
rep_between('        <button data-v="note" aria-pressed="false">Note</button>', '      </div></div>',
"""        <button data-v="band" aria-pressed="false">Red band</button>
        <button data-v="beforeafter" aria-pressed="false">Before + after</button>
        <button data-v="headline" aria-pressed="false">Top band</button>
        <button data-v="quote" aria-pressed="false">Review</button>
        <button data-v="list" aria-pressed="false">Checklist</button>
        <button data-v="note" aria-pressed="false">Card</button>
""")
i = s.index('<p>Type the headline (first line)'); j = s.index('</p>', i)
s = s[:i] + '<p>Type the headline (first line) and an optional second line. Type <b>Before</b> or <b>After</b> for a labelled photo. Paste a customer review in quotation marks for a five star post. Leave it blank for a photo. Keep pressing Generate until you like one' + s[j:]
rep('placeholder="Ownership&#10;&#10;…or paste the whole caption here"', 'placeholder="Your floor, your way.&#10;&#10;…or paste a review in quotation marks"')
rep('''    <div class="chips" id="topicChips" style="margin-bottom:6px"></div>''', '''    <div class="row" style="margin-bottom:8px"><label>Style</label><div class="seg" id="genStyle">
        <button data-v="classic" aria-pressed="true">Canva</button>
        <button data-v="reveal" aria-pressed="false">Reveal</button>
        <button data-v="gallery" aria-pressed="false">Gallery</button>
      </div></div>
    <div class="chips" id="topicChips" style="margin-bottom:6px"></div>''')
rep('<div class="kicker">Spring Forth studio</div>', '<div class="kicker">Integrity Flooring studio</div>')

# the Style and Brand switches sit in a narrow panel: three short words have to fit
s = s.replace('</style>', '#styleSeg button,#brandSeg button,#genStyle button{padding-left:4px;padding-right:4px;font-size:12px;min-width:0}\n#styleSeg,#brandSeg{flex:1 1 auto;min-width:0}\n.row:has(> #styleSeg) label,.row:has(> #brandSeg) label{flex:0 0 44px}\n</style>', 1)

# ================= controls / sync =================
rep_between("async function setTemplate(t){", "$('#tiles').addEventListener('click'",
"""async function setTemplate(t){
  pushUndo(); S.template = t;
  // everything here is photo first; only a card can go without one
  if (t === 'collage') { if (S.bg.kind !== 'collage' && await randomBackground('collage') === 'none') toast('A grid needs at least 3 library photos'); }
  else if (t === 'note') { if (S.bg.kind === 'collage') await randomBackground('note'); }
  else if (S.bg.kind !== 'photo') { if (await randomBackground(t) === 'none') toast('Add Integrity photos to the library, or upload one below'); }
  if (t === 'beforeafter' && !byId('photo')) { const pair = pickPair(); if (pair) { await setBackgroundPhoto(pair.after); addPhoto(pair.before, await libImage(pair.before.url)); } }
  // these two carry a one word label, not a headline, so a long line doesn't follow them in
  const hl = byId('headline');
  if ((t === 'stage' || t === 'beforeafter') && hl && hl.text.length > 12) hl.text = t === 'stage' && IMG.src && IMG.src.stage ? IMG.src.stage[0].toUpperCase() + IMG.src.stage.slice(1) : 'After';
  templateDefaults(); layout();
  syncControls(); renderInspector(); renderResults(); render();
}
""")
rep("  $('#textPosRow').style.display = S.template === 'headline' ? '' : 'none';", "  $('#textPosRow').style.display = 'none';\n  document.querySelectorAll('#brandSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === (S.brand || 'integrity'))));")
rep("$('#waveSeg').addEventListener('click',", "$('#styleSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.v === (S.style || 'classic')) return; pushUndo(); S.style = b.dataset.v; templateDefaults(); layout(); syncControls(); renderInspector(); render(); persist(); });\n$('#waveSeg').addEventListener('click',")
rep("  document.querySelectorAll('#frameSeg button').forEach(", "  document.querySelectorAll('#styleSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === (S.style || 'classic'))));\n  document.querySelectorAll('#frameSeg button').forEach(")
rep("$('#waveSeg').addEventListener('click',", "$('#brandSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pushUndo(); S.brand = b.dataset.v; S.logoOff = null; layout(); syncControls(); renderInspector(); render(); persist(); });\n$('#waveSeg').addEventListener('click',")
rep("  if (st === 'c') S.wave = 'bottom';\n", "")
rep("  if (['logo','headline','photo','collage','quote','note','list','scene'].includes(o.template) || DESIGNS[o.template]) S.template = o.template;",
    "  if (['band','beforeafter','stage','logo','headline','photo','collage','quote','note','list'].includes(o.template)) S.template = o.template;")
rep_between("  const defs = DESIGNS[S.template] ? DESIGNS[S.template].fields\n", "\n  ",
"""  const defs = ['band','headline'].includes(S.template) ? [['headline','Headline','textarea'],['sub','Second line','input']]
             : S.template === 'photo' ? [['headline','Big word','input'],['sub','Second line','input']]
             : S.template === 'note' ? [['headline','On the card','textarea'],['sub','Second line','textarea']]
             : S.template === 'quote' ? [['quote','Review','textarea'],['attr','Name','input']]
             : S.template === 'list' ? [['headline','Headline','textarea'],['item-1','First line','textarea'],['item-2','Second line','textarea'],['item-3','Third line','textarea']]
             : S.template === 'beforeafter' ? [['headline','Main label','input'],['sub','Small photo label','input']]
             : S.template === 'stage' || S.template === 'collage' ? [['headline','Label','input']]
             : [];""")
rep("\n             : S.template === 'headline' ? [['headline','Headline','textarea'],['sub','Second line','input']]\n             : S.template === 'note' ? [['headline','On the note'",
    "\n             : S.template === 'note' ? [['headline','On the note'")
i = s.index("             : S.template === 'note' ? [['headline','On the note','textarea']]") if "On the note" in s else -1
if i >= 0: j = s.index("\n", s.index(": [['headline','Headline','textarea']];", i)); s = s[:i].rstrip() + s[j:]
rep("  // the site line lives in the wave artwork itself, so there is nothing to edit for it\n", "")
rep("  const el = byId(S.sel);\n  // a deleted collage photo stays deleted",
    "  const el = byId(S.sel);\n  // a deleted frame logo stays deleted, rather than being rebuilt by the next layout\n  if (el && el.auto) (S.logoOff = S.logoOff || {})[el.id] = 1;\n  // a deleted collage photo stays deleted")
rep("box.append(row('Logo', seg([['lockup','Stacked'],['mark','Shield'],['wordmark','Wide']],", "box.append(row('Logo', seg([['lockup','Integrity'],['wordmark','+ tagline'],['mark','Larry’s'],['footer','Division tag']],")
rep("box.append(row('Colour', seg([['color','Full colour'],['white','White']],", "box.append(row('Colour', seg([['color','Red'],['white','White']],")
rep("'A piece of the wave frame. Drag to move, corners to resize, Delete to take it off.'", "'A piece of the frame. Drag to move, corners to resize, Delete to take it off.'")
rep("box.append(row('Style', seg([['a','With lockup'],['b','Plain'],['c','White footer']], ()=>el.style||'a', v=>{ el.style=v; if (v === 'c') { el.part='bottom'; el.id='wave-bottom'; } })));",
    "box.append(row('Style', seg([['a','Fade'],['b','Band'],['c','Red'],['d','Light']], ()=>el.style||'a', v=>{ el.style=v; })));")
rep("'A sticker from Spring Forth’s sheet. Drag to move, corners to resize.'", "'A sticker. Drag to move, corners to resize.'")
rep("box.append(row('Font', seg([['hand','Handwriting'],['sans','Clean sans']], ()=>el.font||'hand', v=>el.font=v)));",
    "box.append(row('Font', seg([['sans','Clean'],['hand','Block'],['display','Big'],['inst','Modern'],['mono','Mono']], ()=>el.font||'sans', v=>el.font=v)));")
rep("box.append(row('Frame', seg([['tape','Taped'],['polaroid','Polaroid'],['plain','Plain']], ()=>el.style||'tape', v=>el.style=v)));", "box.append(row('Border', seg([['bare','None'],['plain','White'],['polaroid','Polaroid']], ()=>el.style||'bare', v=>el.style=v)));")
rep("  for (const s of STICKERS) {\n    const name", "  for (const s of STICKERS.filter(x => x.file !== 'reveal-slider.png')) {\n    const name")
rep("  box.append(h('button',{class:'btn sm',title:'Same paper, a fresh crumple',onclick:()=>setGround(S.bg.ground, true)}, '↻ Variation'));\n", "")
rep("`springforth-${slug}-${w}x${hh}.png`", "`integrity-flooring-${slug}-${w}x${hh}.png`")
rep("if (S.bg.ground === 'cork') S.bg.ground = 'paper';\n    S.bg.seed = S.bg.seed", "S.bg.seed = S.bg.seed")
rep("  if (S.bg.ground === 'cork') S.bg.ground = 'paper';\n  if (!S.bg.seed)", "  if (!S.bg.seed)")

# ================= photo library =================
s = s.replace("// ---------- Spring Forth image library (their own photos; no stock search) ----------\n// springforth/library/manifest.json: { \"images\": [ { \"file\": \"x.jpg\", \"kind\": \"classroom\", \"tags\": [...] } ] }\n",
              "// ---------- Integrity image library (their own photos; no stock search) ----------\n// integrity-flooring/library/manifest.json: each photo's kind, tags, description, and for a job\n// its project and stage (before, during, after), so a before and an after can be paired.\n")
rep("const KINDS = { all:'All', classroom:'Classroom', students:'Students', outdoor:'Outdoor', event:'Events', team:'Guides', other:'Other' };",
    "const KINDS = { all:'All', after:'Finished', before:'Before', during:'In progress', showroom:'Showroom', team:'Team', product:'Products' };")
rep("url:'library/' + x.file, tiny:'library/' + (x.thumb || x.file), desc:x.desc || '' }));",
    "url:'library/' + x.file, tiny:'library/' + (x.thumb || x.file), desc:x.desc || '', stage:x.stage || '', project:x.project || '', folder:x.folder || '', brand:x.brand || '', pick:x.pick }));")
rep("    if (S.template === 'photo' || S.template === 'logo') {\n      IMG.bg = im; IMG.src = Object.assign({ kind:'lib' }, p);",
    "    if (S.template !== 'collage' && !(S.template === 'beforeafter' && S.sel === 'photo')) {\n      IMG.bg = im; IMG.src = Object.assign({ kind:'lib' }, p);")
rep("S.bg.kind = 'photo'; S.bg.cells = null; S.bg.ox = S.bg.oy = 0; S.bg.zoom = 1; $('#zoom').value = 100;\n      templateDefaults(); layout(); autoContrast(false);",
    "S.bg.kind = 'photo'; S.bg.cells = null; S.bg.ox = S.bg.oy = 0; S.bg.zoom = 1; $('#zoom').value = 100;\n      templateDefaults(); layout();")
rep_between("// A framed photo on the paper", "function setGround(style, newSeed){",
"""// The small Before photo tilted over the corner of the After. layout() sizes and places it.
function addPhoto(p, im){
  let el = byId('photo');
  if (!el) { el = { id:'photo', type:'image', src:p.url, libId:p.id, x:0, y:0, w:0, style:'plain', rot:-0.04, seed:Math.floor(Math.random()*9999) }; S.els.unshift(el); }
  el.src = p.url; el.libId = p.id; el.zoom = 1; el.px = el.py = 0;
  if (S.template === 'beforeafter') layout();
}
""")
rep("// Stickers: the hand-drawn marks off Spring Forth's own sheet. One click drops one in the\n// middle of the page; from there it is an ordinary element you can drag, resize and tilt.\n",
    "// Stickers: five stars and a check mark. One click drops one on the page; from there it is an\n// ordinary element you can drag, resize and tilt.\n")
rep_between("// The \"Now Enrolling\" badge isn't a doodle", "function addSticker(name){", "")
rep("  if (/^badge-/.test(name)) { S.sel = placeBadge(name).id; renderInspector(); render(); persist(); return; }\n", "")
rep("  // the master tucks these into the corners of the page, often lapping over a card edge.\n  // Drop each new one in the next free corner; from there it is yours to drag anywhere.\n", "")
rep("const grid = picked.length >= 4 && Math.random() < 0.5 ? '2x2' : (Math.random() < 0.5 ? '2+1' : '1+2');", "const grid = picked.length >= 4 ? '2x2' : '2+1';")
rep("""  const styles = ['tape','polaroid','plain'];
  const cells = picked.slice(0, n).map(p => ({ url:p.url, id:p.id, kind:p.kind, style:styles[Math.floor(Math.random()*styles.length)],
    rot:(Math.random()-0.5)*0.10, seed:Math.floor(Math.random()*9999) }));""",
"""  const cells = picked.slice(0, n).map(p => ({ url:p.url, id:p.id, kind:p.kind, style:'plain', rot:0, seed:Math.floor(Math.random()*9999) }));""")
rep_between("  if (forceGrid === 'duo' && chosen && chosen.length >= 2) {", "  const pool0 = LIB.filter", "")
rep("// Collage: 3–4 library photos, framed and tilted, never two crops of the same shot.", "// Grid: 3–4 library photos, never two of the same shot.")

# ================= generator =================
rep(sf('generate.js'), blk('generate.js'))

# ================= fonts / boot =================
rep_between("  try { await Promise.all([document.fonts.load('400 40px \\\"Chewy\\\"')", "async function", "") if False else None
i = s.index("  try { await Promise.all([document.fonts.load('400 40px \"Chewy\"'),"); j = s.index("catch {}", i) + len("catch {}")
s = s[:i] + ("  try { await Promise.all([document.fonts.load('400 40px \"Anton\"'), document.fonts.load('800 40px \"Big Shoulders Display\"'), document.fonts.load('600 40px \"Instrument Sans\"'), document.fonts.load('500 40px \"Instrument Sans\"'), document.fonts.load('500 40px \"IBM Plex Mono\"'),\n"
             "    ...['500 40px','600 40px','700 40px','800 40px','900 40px','italic 500 40px','italic 600 40px','italic 800 40px'].map(f => document.fonts.load(`${f} \"Figtree\"`))]); } catch {}") + s[j:]
rep_between("  // the opening page obeys the same house rule as every other", "  await fontsReady(); render();",
"""  // the opening page is a real graphic: everything here starts from a photo
  if (S.bg.kind === 'paper' && S.template !== 'note' && LIB.length) {
    await randomBackground(S.template); templateDefaults(); layout();
    syncControls(); renderInspector(); render();
  }
""") if s.count("  await fontsReady(); render();") == 1 else None

rep("in the Spring Forth library", "in the Integrity library")
rep("Add Spring Forth’s photos to get started", "Add Integrity’s photos to get started")
rep("// ---------- Spring Forth art layer ----------\n// Everything here comes from the 2026 Canva master: the real crumpled-paper and cork\n// photographs, the wave frame and the stickers, all exported from the artwork itself.\n",
    "// ---------- Integrity art layer ----------\n// Frame pieces, stickers and the oak page: all made by src/integrity-flooring/make-art.py from\n// their logos and photos, to the measurements of their 2026 Canva master.\n")
s = re.sub(r"// ---------- the wave frame ----------\n(?://[^\n]*\n)*", "// ---------- the frame ----------\n// Transparent PNGs, a top and a bottom piece per style. They are ordinary elements on the page:\n// drag them, resize them, swap the style, flip them or delete them like anything else.\n", s, count=1)
s = re.sub(r"// The cards come from Spring Forth's own sheet\.[^\n]*\n(?://[^\n]*\n)*", "// A plain card with a soft shadow, and nothing taped to it.\n", s, count=1)
s = re.sub(r"// How far the tape hangs down into the card[^\n]*\n(?://[^\n]*\n)*", "", s, count=1)

for bad in ['Spring Forth', 'springforth', 'sfa-', 'Chewy', 'Roboto', 'Quicksand', 'More Sugar', 'cork', 'torn', 'Torn', 'parent', 'learner',
            'badge', 'scene', 'DEEP', 'GOLD', 'BRONZE', 'SKY', 'wave frame', 'Blue wave']:
    if bad == 'parent': continue          # "transparent"
    hits = [s[max(0, m.start()-60):m.start()+40].replace('\n', ' ') for m in re.finditer(re.escape(bad), s)]
    if hits: print('leftover', bad, len(hits), hits[:3])
(ROOT / 'src/template-integrity-flooring.html').write_text(s)
print('template-integrity-flooring.html written')
