
// ---------- designed layouts: Learner Spotlight, Question of the Day, Events ----------
// Three families the team picked from the November 2026 mockups. Spotlight and Event layouts are
// bold blue pages around one to three photos; the Question layouts are the paper-and-card look.
// Each one is an ordinary set of elements (text, photos, shapes, stickers), so everything on it
// can still be edited by hand. A post's topic decides which family its options come from.
// writing on gold is their black (from their summer posts): blue or white on gold is too faint to read
const ON_GOLD = '#151515';
const DESIGN_FAMILIES = { spotlight:'Learner Spotlight', question:'Question of the Day', event:'Events and Enrollment' };
const DESIGNS = {};
let DESIGN_FRESH = false;            // true while a layout is first put on the page: photos are placed, decorations added
function design(id, o){ DESIGNS[id] = Object.assign({ id, photos:0, ground:'paper', frame:null, fields:[['headline','Headline','textarea']] }, o); }
const isDesign = t => !!DESIGNS[t || S.template];
const MOVABLE_SHAPES = new Set(['rect', 'ruled', 'calendar', 'circle', 'burst', 'ring']);
const BLUE_FOOT = { style:'a', wave:'bottom' }, WHITE_FOOT = { style:'c', wave:'bottom' };

// ---------- drawing: shapes, styled photos, pill labels ----------
function drawShape(c, el){
  const { x, y } = el, sw = el.w, sh = el.h, k = el.kind;
  c.save();
  if (el.alpha != null) c.globalAlpha = el.alpha;
  if (el.rot) { c.translate(x + sw/2, y + sh/2); c.rotate(el.rot); c.translate(-(x + sw/2), -(y + sh/2)); }
  const shadow = () => { if (el.shadow) { const m = Math.min(sw, sh); c.shadowColor = el.shadow; c.shadowBlur = m*0.07; c.shadowOffsetY = m*0.03; } };
  const plain = () => { c.shadowColor = 'transparent'; };
  if (k === 'rect' || k === 'slot' || k === 'ruled' || k === 'calendar') {
    shadow(); c.fillStyle = el.fill || '#e3eef1'; c.beginPath(); c.roundRect(x, y, sw, sh, el.r || 0); c.fill(); plain();
    if (el.stroke) { c.strokeStyle = el.stroke; c.lineWidth = el.lw || 4; c.stroke(); }
    if (k === 'slot') {
      c.strokeStyle = 'rgba(3,162,198,0.55)'; c.lineWidth = 3; c.setLineDash([12, 8]); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#6d7f88'; c.font = `500 ${Math.max(16, Math.min(sw, sh)*0.07)}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('Pick a photo', x + sw/2, y + sh/2);
    }
    if (k === 'ruled') {
      c.save(); c.beginPath(); c.roundRect(x, y, sw, sh, el.r || 0); c.clip();
      c.fillStyle = el.rule || '#bfe3ee';
      for (let ry = y + el.gap; ry < y + sh; ry += el.gap) c.fillRect(x, ry, sw, Math.max(2, el.gap*0.035));
      if (el.margin) { c.fillStyle = '#f3a7a0'; c.fillRect(x + el.margin, y, Math.max(2, sw*0.004), sh); }
      c.restore();
    }
    if (k === 'calendar') {
      c.save(); c.beginPath(); c.roundRect(x, y, sw, sh, el.r || 0); c.clip();
      c.fillStyle = el.band || GOLD; c.fillRect(x, y, sw, el.bandH || sh*0.22); c.restore();
    }
  } else if (k === 'circle' || k === 'ring') {
    c.beginPath(); c.ellipse(x + sw/2, y + sh/2, sw/2, sh/2, 0, 0, Math.PI*2);
    if (k === 'circle') { shadow(); c.fillStyle = el.fill; c.fill(); }
    else { c.strokeStyle = el.stroke || GOLD; c.lineWidth = el.lw || 5; c.setLineDash(el.dash || [18, 12]); c.stroke(); }
  } else if (k === 'burst') {
    const n = el.points || 20, cx = x + sw/2, cy = y + sh/2, ro = sw/2, ri = ro*0.86;
    c.beginPath();
    for (let i = 0; i < n*2; i++) { const a = Math.PI*i/n - Math.PI/2, r = i % 2 ? ri : ro; c.lineTo(cx + Math.cos(a)*r, cy + Math.sin(a)*r); }
    c.closePath(); shadow(); c.fillStyle = el.fill || GOLD; c.fill();
  } else if (k === 'wave' || k === 'vwave') {
    // their wave band, drawn to any size: a sky crest over the deep blue, a gold line at the edge
    const amp = el.amp || sh*0.08, crest = el.crest || amp*0.6, ph = el.phase || 0, N = 64;
    const along = k === 'wave' ? sw : sh;
    const bump = (f, p) => amp*(1 + Math.sin((f*(el.waves || 1.3) + p)*Math.PI*2))/2;
    const band = (off, p) => {
      c.beginPath();
      if (k === 'wave' && !el.flip) { c.moveTo(x, y + sh); for (let i = 0; i <= N; i++) c.lineTo(x + i/N*sw, y + off + bump(i/N, p)); c.lineTo(x + sw, y + sh); }
      else if (k === 'wave') { c.moveTo(x, y); for (let i = 0; i <= N; i++) c.lineTo(x + i/N*sw, y + sh - off - bump(i/N, p)); c.lineTo(x + sw, y); }
      else { c.moveTo(x + sw, y); for (let i = 0; i <= N; i++) c.lineTo(x + off + bump(i/N, p), y + i/N*sh); c.lineTo(x + sw, y + sh); }
      c.closePath(); c.fill();
    };
    if (el.crestFill) { c.fillStyle = el.crestFill; band(0, ph + 0.07); }
    c.fillStyle = el.fill || DEEP; band(el.crestFill ? crest : 0, ph);
    if (el.bar && k === 'wave') { c.fillStyle = el.bar; c.fillRect(x, el.flip ? y : y + sh - (el.barH || 12), sw, el.barH || 12); }
    void along;
  } else if (k === 'slant') {
    c.beginPath(); c.moveTo(x, y + el.left); c.lineTo(x + sw, y + el.right); c.lineTo(x + sw, y + sh); c.lineTo(x, y + sh); c.closePath();
    c.fillStyle = el.fill || DEEP; c.fill();
    if (el.edge) { c.beginPath(); c.moveTo(x, y + el.left); c.lineTo(x + sw, y + el.right); c.strokeStyle = el.edge; c.lineWidth = el.edgeW || 20; c.stroke(); }
  } else if (k === 'fade') {
    const g = c.createLinearGradient(0, y, 0, y + sh);
    for (const [at, col] of el.stops) g.addColorStop(at, col);
    c.fillStyle = g; c.fillRect(x, y, sw, sh);
  } else if (k === 'lines') {
    c.strokeStyle = el.stroke || '#ffffff'; c.lineWidth = el.lw || 6; c.lineCap = 'round';
    for (const ly of el.ys) {
      c.beginPath();
      for (let i = 0; i <= 60; i++) { const f = i/60; c.lineTo(x + f*sw, ly + Math.sin((f*1.4 + (el.phase || 0))*Math.PI*2)*(el.amp || 40)); }
      c.stroke();
    }
  } else if (k === 'tape') {
    drawTape(c, x + sw/2, y + sh/2, sw, 0, el.fill || TAPE_FILLS[0]);
  }
  c.restore();
}
// photos without the taped scrapbook frame: edge to edge ('bare'), rounded corners ('rounded'),
// a white rounded border ('round'), or a circle with a white ring ('circle')
function drawStyledPhoto(c, img, x, y, cw, ch, style, rot, crop){
  c.save();
  c.translate(x + cw/2, y + ch/2); c.rotate(rot || 0); c.translate(-cw/2, -ch/2);
  const r = style === 'bare' ? 0 : Math.min(cw, ch)*0.045;
  const path = pad => { c.beginPath(); if (style === 'circle') c.ellipse(cw/2, ch/2, cw/2 + pad, ch/2 + pad, 0, 0, Math.PI*2); else c.roundRect(-pad, -pad, cw + pad*2, ch + pad*2, r + pad); };
  if (style === 'round' || style === 'circle') {
    const pad = Math.min(cw, ch)*(style === 'circle' ? 0.022 : 0.02);
    c.shadowColor = 'rgba(0,40,60,0.32)'; c.shadowBlur = cw*0.05; c.shadowOffsetY = cw*0.02;
    c.fillStyle = '#ffffff'; path(pad); c.fill(); c.shadowColor = 'transparent';
  }
  c.save(); path(0); c.clip(); drawCover(c, img, 0, 0, cw, ch, crop); c.restore();
  c.restore();
}
const STYLED_PHOTOS = ['bare', 'rounded', 'round', 'circle'];
// a label set on a filled pill (or an outlined one), hugging the words
function drawPill(c, el){
  if (!String(el.text || '').trim()) return;
  const b = textExtent(c, el), px = el.size*(el.padX ?? 0.75), py = el.size*(el.padY ?? 0.42), lift = el.size*0.07;
  const bx = b.x - px, by = b.y - py - lift, bw = b.w + px*2, bh = b.h + py*2;
  c.save();
  c.letterSpacing = '0px';
  if (el.pillShadow) { c.shadowColor = el.pillShadow; c.shadowBlur = el.pillBlur || 0; c.shadowOffsetY = el.size*(el.pillDrop ?? 0.28); }
  c.fillStyle = el.pill; c.beginPath(); c.roundRect(bx, by, bw, bh, el.pillR != null ? el.pillR*el.size : Math.min(bh/2, el.size*1.2)); c.fill();
  if (el.pillLine) { c.shadowColor = 'transparent'; c.strokeStyle = el.pillLine; c.lineWidth = Math.max(2, el.size*0.06); c.stroke(); }
  c.restore();
}

// ---------- building a layout ----------
// Every layout is written for the 1080 x 1350 page and scales to the others. Writing keeps what
// the team typed; photos keep where they were moved, until the layout or the page size changes.
function designKit(){
  const w = W(), h = H(), u = U(), kx = w/1080, ky = h/1350;
  const X = v => v*kx, Y = v => v*ky, Z = v => v*u;
  const list = []; let n = 0;
  const had = id => (S.els || []).find(e => e.id === id);
  const add = (el, z) => { list.push({ el, z: z ?? 10 }); return el; };
  const t = (id, def, o = {}) => {
    const z = o.z; delete o.z;
    const prev = had(id), str = prev && prev.type === 'text' ? prev.text : def;
    return add(text(id, str, Object.assign({ color:'#ffffff', align:'left', lh:1.04, shadow:false }, o)), z ?? 20);
  };
  const label = (id, def, o = {}) => t(id, def, Object.assign({ font:'sans', weight:700, upper:true, ls:0.14, lh:1.1 }, o));
  const body = (id, def, o = {}) => t(id, def, Object.assign({ font:'sans', weight:400, lh:1.38 }, o));
  // tape is its own piece, so the team can move, resize or turn it like a sticker
  const shape = (kind, o = {}) => { const z = o.z; delete o.z;
    if (kind === 'tape') return add(Object.assign({ id:'tape-' + (++n), type:'tape', art:null }, o), z ?? 5);
    // cards and badges can be picked up and moved; bands that run the width of the page stay put
    const el = Object.assign({ id:'shape-' + (++n), type:'shape', kind }, o);
    if (!MOVABLE_SHAPES.has(kind) || (el.w || 0) >= w*0.9) el.lock = true;
    return add(el, z ?? 5); };
  const photo = (slot, box, o = {}) => {
    const id = 'photo-' + slot, el = had(id);
    if (!el || el.type !== 'image') return add({ id, type:'shape', kind:'slot', x:box.x, y:box.y, w:box.w, h:box.h, r:o.r || 0, rot:o.rot || 0, fill:'#e3eef1' }, o.z ?? 2);
    if (el.fresh || el.at !== S.size) {
      Object.assign(el, { x:box.x, y:box.y, w:box.w, h:box.h, rot:o.rot || 0, style:o.style || 'bare', at:S.size, zoom:1, px:0, py:0 });
      // a little of the top shows: faces, not shoes
      el.py = cropRoom(el).my*(o.lift ?? 0.35);
      delete el.fresh;
    }
    return add(el, o.z ?? 2);
  };
  // decorations land once, when the layout is first put on the page; after that they're the team's
  const once = (el, z) => { if (DESIGN_FRESH && !had(el.id)) add(el, z ?? 30); return el; };
  const sticker = (id, name, x, y, sw, rot) => IMG.stickers[name] ? once({ id:'deco-' + id, type:'sticker', name, x, y, w:sw, rot:rot || 0 }) : null;
  const mark = (id, x, y, mw, variant) => once(logoEl({ id:'deco-' + id, x, y, w:mw, variant: variant || 'mark-white' }), 31);
  const hOf = el => bbox(ctx, el).h;
  const wOf = el => textExtent(ctx, el).w;
  const end = el => el.y + hOf(el);
  const fit = (el, maxH, min) => { let g = 0; while (hOf(el) > maxH && el.size > (min || Z(18)) && g++ < 60) el.size *= 0.95; return el; };
  const lines = (el, max, min) => { let g = 0; while (wrapLines(ctx, el).length > max && el.size > (min || Z(18)) && g++ < 60) el.size *= 0.95; return el; };
  // pills in a row, centred (or from a left edge), shrinking together until they fit the width
  const row = (els, y, gap, o = {}) => {
    const live = els.filter(e => e && String(e.text || '').trim());
    if (!live.length) return y;
    const pad = e => e.size*(e.padX ?? 0.75)*2;
    for (const e of live) { e.w = W(); e.align = 'left'; }
    let g = 0, total;
    const measure = () => live.reduce((s, e) => s + wOf(e) + pad(e), 0) + gap*(live.length - 1);
    while ((total = measure()) > (o.max || w*0.92) && g++ < 40) live.forEach(e => e.size *= 0.95);
    let cx = o.left != null ? o.left : (w - total)/2;
    for (const e of live) { e.x = cx + pad(e)/2; e.y = y; e.w = wOf(e) + 2; cx += wOf(e) + pad(e) + gap; }
    return y + Math.max(...live.map(e => e.size*(e.lh || 1.1) + e.size*(e.padY ?? 0.42)*2));
  };
  const done = () => {
    const out = list.map((r, i) => [r, i]).sort((a, b) => a[0].z - b[0].z || a[1] - b[1]).map(([r]) => r.el);
    // a card carries the words sitting on it (a layout can also name them, like a step's number beside its card)
    out.forEach((c, i) => {
      if (c.type !== 'shape' || c.lock || c.kids) return;
      c.kids = out.slice(i + 1).filter(e => { if (e.type !== 'text') return false;
        const b = bbox(ctx, e), cx = b.x + b.w/2, cy = b.y + b.h/2;
        return cx > c.x && cx < c.x + c.w && cy > c.y && cy < c.y + c.h; }).map(e => e.id);
    });
    return out;
  };
  return { w, h, u, X, Y, Z, t, label, body, shape, photo, sticker, mark, hOf, wOf, end, fit, lines, row, done };
}
// the brand's gold pill label ("LEARNER SPOTLIGHT")
const goldPill = (k, id, def, x, y, size, o = {}) => k.label(id, def, Object.assign({ x: x + size*0.75, y, w: k.w*0.8, size, color: ON_GOLD, pill: GOLD }, o));
const centredPill = (k, id, def, y, size, o = {}) => k.label(id, def, Object.assign({ x: 0, y, w: k.w, size, align:'center', color: ON_GOLD, pill: GOLD }, o));

// ================= Template 1: Learner Spotlight =================
design('spot-wave', { family:'spotlight', name:'Wave panel', photos:1, ground:'deep',
  fields:[['headline','Headline','textarea'],['sub','Second line','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w } = k;
    const head = k.lines(k.t('headline', 'Made it herself.', { x:X(72), w:X(800), size:Z(100) }), 2);
    const sub = k.fit(k.body('sub', 'No worksheet told her how. She planned it, shaped it and showed it off.', { x:X(76), w:X(720), size:Z(29), color:'#ffffff' }), Z(29)*1.38*3);
    sub.y = Y(1300) - k.hOf(sub); head.y = sub.y - Y(16) - k.hOf(head);
    const top = head.y - Y(118);
    k.photo(1, { x:0, y:0, w, h: top + Y(150) });
    k.shape('wave', { x:0, y:top, w, h:Y(1350) - top, fill:DEEP, crestFill:SKY, amp:Y(52), crest:Y(30), bar:GOLD, barH:Z(12) });
    goldPill(k, 'kicker', 'Learner Spotlight', X(72), top - Y(4), Z(28), { tilt:-0.05 });
    k.sticker('star', 'star-sketch-1', X(900), top - Y(70), X(110), 0.2);
    k.mark('mark', X(946), Y(1186), X(96));
  } });

design('spot-top', { family:'spotlight', name:'Headline up top', photos:1, ground:'deep',
  fields:[['headline','Headline','textarea'],['sub','Line at the bottom','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w, h } = k;
    goldPill(k, 'kicker', 'Learner Spotlight', X(72), Y(74), Z(26));
    const head = k.lines(k.t('headline', 'Science happens outside too.', { x:X(72), y:Y(150), w:X(800), size:Z(96) }), 2);
    const bottom = k.end(head) + Y(110);
    k.photo(1, { x:0, y:bottom - Y(90), w, h: h - bottom + Y(90) }, { lift:0.2 });
    k.shape('wave', { x:0, y:0, w, h:bottom, fill:DEEP, crestFill:SKY, amp:Y(50), crest:Y(30), flip:true });
    k.shape('fade', { x:0, y:Y(1190), w, h:Y(160), stops:[[0, 'rgba(3,162,198,0)'], [1, 'rgba(3,162,198,0.92)']] });
    k.shape('rect', { x:0, y:h - Z(12), w, h:Z(12), fill:GOLD });
    const sub = k.lines(k.body('sub', 'How tall is this tree? He found a way to measure it.', { x:X(72), w:X(936), size:Z(30), weight:500 }), 2);
    sub.y = Y(1300) - k.hOf(sub);
    k.mark('mark', X(912), Y(60), X(100));
  } });

design('spot-side', { family:'spotlight', name:'Side panel', photos:1, ground:'deep',
  fields:[['headline','Headline','textarea'],['sub','Second line','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, h } = k;
    k.photo(1, { x:0, y:0, w:X(660), h }, { lift:0.15 });
    k.shape('vwave', { x:X(560), y:0, w:X(140), h, fill:DEEP, crestFill:SKY, amp:X(70), crest:X(30), waves:1.1 });
    k.shape('rect', { x:X(690), y:0, w:X(390), h, fill:DEEP });
    goldPill(k, 'kicker', 'Spotlight', X(720), Y(90), Z(22));
    const head = k.fit(k.t('headline', 'Kitchen chemistry.', { x:X(720), y:Y(160), w:X(318), size:Z(88), lh:1 }), Y(520));
    const rule = k.shape('rect', { x:X(722), y:k.end(head) + Y(28), w:X(80), h:Z(6), r:Z(3), fill:GOLD, z:21 });
    const sub = k.body('sub', 'Measure it. Mix it. Watch what happens. Then try it again a little differently.', { x:X(720), y:rule.y + Y(40), w:X(318), size:Z(27), color:'#ffffff' });
    k.fit(sub, Y(1120) - sub.y);
    k.mark('mark', X(722), Y(1150), X(92));
    k.body('site', 'springforthsv.org', { x:X(720), y:Y(1268), w:X(330), size:Z(21) });
  } });

design('spot-circle', { family:'spotlight', name:'Circle portrait', photos:1, ground:'deep',
  fields:[['headline','Headline (a second line turns gold)','textarea'],['sub','Second line','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w } = k;
    k.shape('lines', { x:0, y:0, w, h:k.h, ys:[Y(250), Y(1130), Y(1270)], amp:Y(40), stroke:'#ffffff', alpha:0.14, lw:Z(6) });
    centredPill(k, 'kicker', 'Learner Spotlight', Y(72), Z(28));
    const d = Math.min(X(740), Y(740)), cy = Y(530);
    k.shape('ring', { x:(w - d)/2, y:cy - d/2, w:d, h:d, stroke:GOLD, lw:Z(5) });
    const pd = d*0.92;
    k.photo(1, { x:(w - pd)/2, y:cy - pd/2, w:pd, h:pd }, { style:'circle', z:6 });
    k.sticker('sun', 'sun', X(820), Y(170), X(170), 0.17);
    const head = k.lines(k.t('headline', 'Cut, glue,\ncreate.', { x:X(60), y:Y(944), w:X(960), size:Z(100), align:'center', color2:GOLD }), 2);
    const sub = k.lines(k.body('sub', 'Every card in this stack was his idea, start to finish.', { x:X(170), y:k.end(head) + Y(14), w:X(740), size:Z(29), align:'center', color:'#ffffff' }), 2);
    if (k.end(sub) > Y(1318)) { head.size *= 0.86; sub.y = k.end(head) + Y(14); }
    k.mark('mark', X(962), Y(1226), X(72));
  } });

design('spot-duo', { family:'spotlight', name:'Two photos on a slant', photos:2, ground:'mint',
  fields:[['headline','Headline','textarea'],['sub','Second line','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w, h } = k;
    k.shape('slant', { x:0, y:0, w, h, left:Y(640), right:Y(420), fill:DEEP, edge:GOLD, edgeW:Y(18) });
    k.photo(1, { x:X(76), y:Y(76), w:X(568), h:Y(528) }, { style:'round', rot:-0.07, z:6 });
    k.photo(2, { x:X(456), y:Y(316), w:X(528), h:Y(488) }, { style:'round', rot:0.07, z:7 });
    k.sticker('arrow', 'arrow', X(830), Y(110), X(130), 0.35);
    goldPill(k, 'kicker', 'In the Studio', X(72), Y(892), Z(26));
    const head = k.lines(k.t('headline', 'Quiet focus. Big ideas.', { x:X(72), y:Y(968), w:X(840), size:Z(100) }), 2);
    const sub = k.body('sub', 'Some days are puzzles on the map rug. Some days are a good book and a balloon.', { x:X(72), y:k.end(head) + Y(16), w:X(760), size:Z(29), color:'#ffffff' });
    k.fit(sub, Y(1310) - sub.y);
    k.mark('mark', X(946), Y(1196), X(90));
  } });

design('spot-polaroid', { family:'spotlight', name:'Polaroid on blue', photos:1, ground:'deep',
  fields:[['headline','Headline (a second line turns gold)','textarea'],['caption','Written on the polaroid','input'],['sub','Line at the bottom','textarea']],
  build(k){
    const { X, Y, Z, w } = k;
    k.shape('lines', { x:0, y:0, w, h:k.h, ys:[Y(110)], amp:Y(46), stroke:SKY, alpha:0.6, lw:Z(10) });
    const head = k.lines(k.t('headline', 'Friends who\ncheer you on.', { x:X(72), y:Y(96), w:X(936), size:Z(100), align:'center', color2:GOLD }), 2);
    const pw = X(768), top = k.end(head) + Y(56), ph = Math.max(Y(380), Y(1080) - top - pw*0.16);
    const p = k.photo(1, { x:(w - pw)/2, y:top, w:pw, h:ph }, { style:'polaroid', rot:-0.05 });
    k.shape('tape', { x:w/2 - X(80), y:top - Y(44), w:X(160), h:X(50), fill:'#f3e3c4', rot:0.05, z:8 });
    k.t('caption', 'best studio ever', { x:(w - pw)/2, y:top + ph + pw*0.045, w:pw, size:Z(44), align:'center', color:DEEP, tilt:-0.05, z:9 });
    k.sticker('heart', 'heart-outline-1', X(890), top + ph - Y(40), X(120), 0.24);
    const sub = k.lines(k.body('sub', 'Mixed ages, one team. The big kids help the little ones, and everyone grows.', { x:X(110), y:Y(1176), w:X(860), size:Z(29), align:'center', color:'#ffffff' }), 3);
    sub.y = Math.max(Y(1160), Math.min(Y(1310) - k.hOf(sub), top + ph + pw*0.16 + Y(40)));
    k.shape('rect', { x:0, y:k.h - Z(12), w, h:Z(12), fill:GOLD });
    void p;
  } });

design('spot-week', { family:'spotlight', name:'Week in photos', photos:3, ground:'deep',
  fields:[['headline','Headline','textarea'],['sub','Second line','textarea'],['chip-1','First photo label','input'],['chip-2','Second photo label','input'],['chip-3','Third photo label','input']],
  build(k){
    const { X, Y, Z } = k;
    const gx = X(40), gy = Y(40), gw = X(1000), gh = Y(900), gap = X(16), half = (gh - gap)/2, col = (gw - gap)/2;
    k.photo(1, { x:gx, y:gy, w:gw, h:half }, { style:'rounded' });
    k.photo(2, { x:gx, y:gy + half + gap, w:col, h:half }, { style:'rounded' });
    k.photo(3, { x:gx + col + gap, y:gy + half + gap, w:col, h:half }, { style:'rounded' });
    const chip = (id, def, x, y, gold) => k.label(id, def, { x: x + Z(24)*0.75, y, w:X(460), size:Z(24), color: gold ? ON_GOLD : DEEP, pill: gold ? GOLD : '#ffffff' });
    chip('chip-1', 'Monday', gx + X(32), gy + half - Y(66), true);
    chip('chip-2', 'Wednesday', gx + X(32), gy + gh - Y(66));
    chip('chip-3', 'Friday', gx + col + gap + X(32), gy + gh - Y(66));
    const head = k.lines(k.t('headline', 'This week in the studio', { x:X(72), y:Y(986), w:X(800), size:Z(100) }), 2);
    const sub = k.body('sub', 'A few favorite moments from this week.', { x:X(76), y:k.end(head) + Y(16), w:X(780), size:Z(28), color:'#ffffff' });
    k.fit(sub, Y(1310) - sub.y);
    k.mark('mark', X(940), Y(1180), X(100));
  } });

design('spot-hero', { family:'spotlight', name:'Hero of the week', photos:1, ground:'deep',
  fields:[['headline','Headline','textarea'],['kicker','Name line','input'],['sub','Second line','textarea'],['badge-1','Badge, small line','input'],['badge-2','Badge, big line','input']],
  build(k){
    const { X, Y, Z, w, h } = k;
    k.photo(1, { x:0, y:0, w, h }, { lift:0.15 });
    k.shape('fade', { x:0, y:0, w, h, stops:[[0.38, 'rgba(11,60,77,0)'], [0.66, 'rgba(11,60,77,0.75)'], [1, 'rgba(3,162,198,0.98)']] });
    const d = Z(290), bx = w - X(60) - d, by = Y(60);
    k.shape('burst', { x:bx, y:by, w:d, h:d, fill:GOLD, rot:-0.14 });
    k.label('badge-1', 'Hero of', { x:bx, y:by + d*0.3, w:d, size:Z(22), align:'center', color:ON_GOLD, ls:0.16, tilt:-0.14 });
    k.t('badge-2', 'the Week', { x:bx, y:by + d*0.41, w:d, size:Z(62), align:'center', color:ON_GOLD, tilt:-0.14 });
    const sub = k.lines(k.body('sub', 'Chosen by the studio for showing grit on this week’s writing quest.', { x:X(72), w:X(820), size:Z(30), color:'#ffffff' }), 3);
    const head = k.lines(k.t('headline', 'Kept going when it got hard.', { x:X(72), w:X(936), size:Z(106) }), 3);
    const kick = k.label('kicker', 'Learner name here', { x:X(72), w:X(936), size:Z(28), color:GOLD, ls:0.16 });
    sub.y = Y(1268) - k.hOf(sub); head.y = sub.y - Y(20) - k.hOf(head); kick.y = head.y - Y(20) - k.hOf(kick);
    k.shape('rect', { x:0, y:h - Z(12), w, h:Z(12), fill:GOLD });
    k.mark('mark', X(66), Y(60), X(100));
  } });

design('spot-gallery', { family:'spotlight', name:'Gallery frame', photos:1, ground:'ivory',
  fields:[['headline','Headline','textarea'],['sub','Second line','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w, h } = k;
    k.photo(1, { x:X(64), y:Y(64), w:X(952), h:Y(860) }, { style:'rounded' });
    goldPill(k, 'kicker', 'Field Trip', X(100), Y(100), Z(24));
    const head = k.lines(k.t('headline', 'Growing things.', { x:X(72), y:Y(968), w:X(740), size:Z(96), color:DEEP }), 2);
    const sub = k.body('sub', 'A morning in the greenhouse turned into a week of questions about seeds, soil and sunlight.', { x:X(72), y:k.end(head) + Y(14), w:X(740), size:Z(28), color:DEEP });
    k.fit(sub, Y(1300) - sub.y);
    k.mark('logo', X(866), Y(972), X(150), 'lockup');
    k.shape('rect', { x:0, y:h - Z(20), w, h:Z(6), fill:GOLD });
    k.shape('rect', { x:0, y:h - Z(14), w, h:Z(14), fill:DEEP });
  } });

design('spot-word', { family:'spotlight', name:'Word of the week', photos:1, ground:'deep',
  fields:[['headline','The word','input'],['say','How to say it','input'],['sub','What it means','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w } = k;
    k.photo(1, { x:0, y:0, w, h:Y(960) }, { lift:0.3 });
    k.shape('fade', { x:0, y:Y(700), w, h:Y(262), stops:[[0, 'rgba(3,162,198,0)'], [1, 'rgba(3,162,198,1)']] });
    goldPill(k, 'kicker', 'Word of the Week', X(72), Y(64), Z(26));
    const word = k.lines(k.t('headline', 'Curious', { x:X(40), y:Y(812), w:X(1000), size:Z(250), align:'center', color:GOLD, lh:1 }), 1, Z(80));
    const say = k.body('say', 'cur·i·ous  (adjective)', { x:0, y:k.end(word) + Y(8), w, size:Z(26), align:'center', color:'#ffffff', ls:0.1 });
    const sub = k.body('sub', 'Eager to know or learn something. Also: every kid in this picture.', { x:X(140), y:(say.text.trim() ? k.end(say) : k.end(word)) + Y(18), w:X(800), size:Z(31), align:'center' });
    k.fit(sub, Y(1250) - sub.y);
    k.mark('mark', X(500), Y(1262), X(80));
  } });

// ================= Template 2: Question of the Day =================
design('q-sky', { family:'question', name:'Sky card', ground:'paper', frame:BLUE_FOOT,
  fields:[['headline','Question','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z } = k;
    const card = k.shape('rect', { x:X(110), y:Y(150), w:X(860), h:Y(820), r:Z(30), fill:'#00bcd1', rot:0.035, shadow:'rgba(40,40,40,0.26)' });
    k.shape('tape', { x:X(70), y:Y(150), w:X(170), h:X(53), fill:'#cfe8cf', rot:-0.5, z:8 });
    k.shape('tape', { x:X(840), y:Y(170), w:X(170), h:X(53), fill:'#cfe8cf', rot:0.55, z:8 });
    const kick = k.label('kicker', 'Dinner Table Question', { x:card.x, w:card.w, size:Z(28), align:'center', ls:0.2, tilt:0.035 });
    const head = k.fit(k.t('headline', 'If you could build anything, what would it be?', { x:card.x + X(70), w:card.w - X(140), size:Z(112), align:'center', lh:1.02, tilt:0.035 }), Y(560));
    const rule = k.shape('rect', { x:card.x + card.w/2 - X(60), w:X(120), h:Z(8), r:Z(4), fill:GOLD, rot:0.035, z:21 });
    const total = k.hOf(kick) + Y(34) + k.hOf(head) + Y(34) + rule.h;
    kick.y = card.y + (card.h - total)/2; head.y = k.end(kick) + Y(34); rule.y = k.end(head) + Y(34);
    k.sticker('bulb', 'lightbulb', X(60), Y(880), X(170), -0.2);
    k.sticker('star', 'star-sketch-1', X(860), Y(880), X(130), 0.28);
  } });

design('q-blank', { family:'question', name:'Fill in the blank', photos:1, ground:'paper', frame:BLUE_FOOT,
  fields:[['headline','Start of the sentence','textarea'],['sub','Below the blank','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z } = k, rot = -0.025;
    const card = k.shape('ruled', { x:X(110), y:Y(110), w:X(860), h:Y(880), r:Z(8), fill:'#fffdf6', rule:'#bfe3ee', gap:Y(81), margin:X(110), rot, shadow:'rgba(40,40,40,0.24)' });
    k.shape('tape', { x:X(445), y:Y(84), w:X(190), h:X(59), fill:'#f8c97a', rot:-0.07, z:8 });
    const x0 = card.x + X(150), cw = card.w - X(210);
    const kick = k.label('kicker', 'Finish the sentence', { x:x0, y:card.y + Y(66), w:cw, size:Z(27), color:BRONZE, ls:0.18, tilt:rot });
    const head = k.lines(k.t('headline', 'Today I learned', { x:x0, y:k.end(kick) + Y(26), w:cw, size:Z(92), color:DEEP, tilt:rot }), 2);
    const l1 = k.shape('rect', { x:x0, y:k.end(head) + Y(70), w:cw - X(20), h:Z(6), r:Z(3), fill:DEEP, rot, z:21 });
    k.shape('rect', { x:x0, y:l1.y + Y(110), w:cw - X(20), h:Z(6), r:Z(3), fill:DEEP, alpha:0.5, rot, z:21 });
    const sub = k.body('sub', 'Ask your learner at pickup. Then tell us their answer in the comments.', { x:x0, y:l1.y + Y(170), w:X(470), size:Z(30), color:DEEP, tilt:rot });
    k.fit(sub, card.y + card.h - Y(40) - sub.y);
    k.photo(1, { x:X(650), y:Y(830), w:X(320), h:Y(220) }, { style:'plain', rot:0.1, z:9 });
    k.sticker('heart', 'heart-outline-1', X(560), Y(700), X(110), 0.17);
  } });

design('q-thisthat', { family:'question', name:'This or that', photos:2, ground:'paper', frame:BLUE_FOOT,
  fields:[['headline','Headline','input'],['item-1','Left photo','input'],['item-2','Right photo','input'],['sub','Ask','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w } = k;
    k.label('kicker', 'Comment to vote', { x:0, y:Y(58), w, size:Z(28), align:'center', color:BRONZE, ls:0.2 });
    k.lines(k.t('headline', 'This or that?', { x:X(40), y:Y(128), w:X(1000), size:Z(132), align:'center', color:DEEP }), 1, Z(60));
    const pw = X(424), ph = Y(500);
    k.photo(1, { x:X(78), y:Y(338), w:pw, h:ph }, { style:'polaroid', rot:-0.07 });
    k.photo(2, { x:X(578), y:Y(378), w:pw, h:ph }, { style:'polaroid', rot:0.07 });
    k.shape('tape', { x:X(215), y:Y(304), w:X(150), h:X(47), fill:'#f8c97a', rot:-0.05, z:8 });
    k.shape('tape', { x:X(715), y:Y(344), w:X(150), h:X(47), fill:'#bfe3f5', rot:0.06, z:8 });
    k.lines(k.t('item-1', 'Make it', { x:X(78), y:Y(338) + ph + pw*0.035, w:pw, size:Z(52), align:'center', color:DEEP, tilt:-0.07, z:9 }), 1);
    k.lines(k.t('item-2', 'Read it', { x:X(578), y:Y(378) + ph + pw*0.035, w:pw, size:Z(52), align:'center', color:DEEP, tilt:0.07, z:9 }), 1);
    const d = Z(136);
    k.shape('circle', { x:w/2 - d/2, y:Y(612), w:d, h:d, fill:GOLD, shadow:'rgba(40,40,40,0.25)', z:10 });
    k.t('or', 'or', { x:w/2 - d/2, y:Y(612) + d*0.2, w:d, size:Z(62), align:'center', color:ON_GOLD, z:22 });
    k.lines(k.body('sub', 'Which one would your kid pick? Tell us below!', { x:X(100), y:Y(1004), w:X(880), size:Z(31), align:'center', color:DEEP, weight:500 }), 2);
  } });

design('q-torn', { family:'question', name:'Torn page scene', ground:'torn', frame:WHITE_FOOT,
  fields:[['headline','In the sky','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w, h } = k;
    k.label('kicker', 'Something to think about', { x:0, y:Y(88), w, size:Z(28), align:'center', color:BRONZE, ls:0.2 });
    const top = TORN.sky[0]*h, bot = TORN.sky[1]*h;
    const head = k.fit(k.t('headline', 'Who is the hero of your story?', { x:X(110), w:X(860), size:Z(110), align:'center', color:DEEP, lh:1.04 }), bot - top + Y(40), Z(44));
    head.y = top - Y(20) + Math.max(0, (bot - top + Y(40) - k.hOf(head))/2);
    k.sticker('sun', 'sun', X(830), Y(170), X(170), 0);
    k.sticker('star', 'star', X(150), (TORN.hills + 0.06)*h, X(110), -0.17);
    k.sticker('star2', 'star-sketch-1', X(820), (TORN.hills + 0.05)*h, X(100), 0.24);
  } });

design('q-tips', { family:'question', name:'Three tips', ground:'paper', frame:BLUE_FOOT,
  fields:[['headline','Headline','textarea'],['item-1','First tip','textarea'],['item-2','Second tip','textarea'],['item-3','Third tip','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z } = k;
    k.label('kicker', 'Parent Tip', { x:X(80), y:Y(68), w:X(800), size:Z(28), color:BRONZE, ls:0.2 });
    const head = k.lines(k.t('headline', 'Try these instead of “How was school?”', { x:X(80), y:Y(124), w:X(800), size:Z(88), color:DEEP }), 3);
    k.sticker('bulb', 'lightbulb', X(900), Y(60), X(120), 0.24);
    const fills = ['#e5f4ee', '#f4ede0', '#faece2'], defs = ['What made you laugh today?', 'What was hard, and what did you try?', 'Who did you help today?'];
    const items = [1, 2, 3].map(i => k.t('item-' + i, defs[i - 1], { x:X(238), w:X(722), size:Z(60), color:DEEP, lh:1.05, tilt:i === 2 ? 0.017 : -0.017 }));
    const top = k.end(head) + Y(44), floor = Y(1060), gap = Y(30), padY = Y(42);
    let g = 0;
    const total = () => items.reduce((s, e) => s + k.hOf(e) + padY*2, 0) + gap*2;
    while (total() > floor - top && g++ < 30) items.forEach(e => e.size *= 0.94);
    let y = top + Math.max(0, (floor - top - total())/2);
    items.forEach((e, i) => {
      const ch = k.hOf(e) + padY*2;
      k.shape('rect', { x:X(198), y, w:X(802), h:ch, r:Z(22), fill:fills[i], rot:e.tilt, shadow:'rgba(40,40,40,0.18)', kids:['item-' + (i + 1), 'num-' + (i + 1)] });
      e.y = y + padY;
      k.t('num-' + (i + 1), String(i + 1), { x:X(76), y: y + ch/2 - Z(120)*0.5, w:X(100), size:Z(120), align:'center', color:GOLD, lh:1 });
      y += ch + gap;
    });
  } });

design('q-verse', { family:'question', name:'Verse card', ground:'paper', frame:BLUE_FOOT,
  fields:[['headline','Verse','textarea'],['ref','Reference','input'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z } = k, rot = -0.017;
    const card = k.shape('rect', { x:X(100), y:Y(140), w:X(880), h:Y(860), r:Z(28), fill:'#f4ede0', rot, shadow:'rgba(40,40,40,0.22)' });
    k.shape('tape', { x:X(60), y:Y(150), w:X(180), h:X(56), fill:'#f8c97a', rot:-0.6, z:8 });
    k.shape('tape', { x:X(840), y:Y(960), w:X(180), h:X(56), fill:'#f8c97a', rot:-0.6, z:8 });
    const kick = k.label('kicker', 'Verse of the Week', { x:card.x, w:card.w, size:Z(28), align:'center', color:BRONZE, ls:0.22, tilt:rot });
    const head = k.fit(k.t('headline', 'I can do all things through Christ which strengtheneth me.', { x:card.x + X(90), w:card.w - X(180), size:Z(90), align:'center', color:DEEP, lh:1.08, tilt:rot }), Y(560), Z(40));
    const ref = k.body('ref', 'Philippians 4:13', { x:card.x + X(170), w:card.w - X(340), size:Z(32), align:'center', color:DEEP, weight:500, rules:true, tilt:rot });
    const total = k.hOf(kick) + Y(40) + k.hOf(head) + Y(40) + k.hOf(ref);
    kick.y = card.y + (card.h - total)/2; head.y = k.end(kick) + Y(40); ref.y = k.end(head) + Y(40);
    k.sticker('sun', 'sun', X(850), Y(66), X(150), 0.14);
  } });

design('q-tip', { family:'question', name:'Parent tip', photos:1, ground:'paper', frame:BLUE_FOOT,
  fields:[['headline','Headline','textarea'],['sub','The tip','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z } = k, rot = -0.026;
    k.photo(1, { x:X(108), y:Y(84), w:X(864), h:Y(400) }, { style:'plain', rot:0.03 });
    k.shape('tape', { x:X(460), y:Y(56), w:X(160), h:X(50), fill:'#bfe3f5', rot:-0.05, z:8 });
    const x0 = X(180), cw = X(720);
    const kick = goldPill(k, 'kicker', 'Parent Tip', x0, 0, Z(24), { tilt:rot });
    const head = k.lines(k.t('headline', 'Let them struggle a little.', { x:x0, w:cw, size:Z(90), color:DEEP, tilt:rot }), 3);
    const sub = k.body('sub', 'When your learner gets stuck, count to ten before you jump in. That pause is where grit grows.', { x:x0, w:cw, size:Z(30), color:DEEP, tilt:rot });
    k.fit(sub, Y(260));
    const pad = Y(56), cy = Y(516), ch = Y(1050) - cy;
    let content = () => k.hOf(kick) + Y(26) + k.hOf(head) + Y(20) + k.hOf(sub), g = 0;
    while (content() > ch - pad*2 && g++ < 20) { head.size *= 0.94; sub.size *= 0.97; }
    k.shape('rect', { x:X(110), y:cy, w:X(860), h:ch, r:Z(26), fill:'#faece2', rot, shadow:'rgba(40,40,40,0.22)', z:6 });
    kick.y = cy + (ch - content())/2; head.y = k.end(kick) + Y(26); sub.y = k.end(head) + Y(20);
    k.sticker('squig', 'squiggle', X(910), cy + ch - Y(80), X(130), 0.17);
  } });

design('q-words', { family:'question', name:'Sticky wall', ground:'paper', frame:BLUE_FOOT,
  fields:[['headline','Headline','textarea'],['item-1','First word','input'],['why-1','Under it','input'],['item-2','Second word','input'],['why-2','Under it','input'],
    ['item-3','Third word','input'],['why-3','Under it','input'],['item-4','Fourth word','input'],['why-4','Under it','input'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w } = k;
    k.label('kicker', 'Heard in the studio', { x:0, y:Y(58), w, size:Z(28), align:'center', color:BRONZE, ls:0.2 });
    const head = k.lines(k.t('headline', 'Words we lived this week', { x:X(80), y:Y(126), w:X(920), size:Z(98), align:'center', color:DEEP }), 2);
    const fills = ['#e5f4ee', '#f4ede0', '#faece2', '#00bcd1'], tapes = ['#cfe8cf', '#f3e3c4', '#f8c97a', '#bfe3f5'], rots = [-0.05, 0.035, 0.035, -0.035];
    const words = ['Grit', 'Kind', 'Curious', 'Brave'], whys = ['kept going on a hard puzzle', 'helped a friend zip a coat', 'asked why seeds sprout', 'presented at exhibition'];
    const inks = [DEEP, BRONZE, DEEP, '#ffffff'];
    const top = k.end(head) + Y(50), gap = X(44), cw = (X(900) - gap)/2, ch = Math.min(Y(290), (Y(1064) - top - gap)/2);
    for (let i = 0; i < 4; i++) {
      const cx = X(90) + (i % 2)*(cw + gap), cy = top + Math.floor(i/2)*(ch + gap);
      k.shape('rect', { x:cx, y:cy, w:cw, h:ch, r:Z(22), fill:fills[i], rot:rots[i], shadow:'rgba(40,40,40,0.2)' });
      k.shape('tape', { x:cx + cw/2 - X(65), y:cy - X(20), w:X(130), h:X(40), fill:tapes[i], rot:rots[i]*1.5, z:8 });
      const word = k.lines(k.t('item-' + (i + 1), words[i], { x:cx + X(20), w:cw - X(40), size:Z(92), align:'center', color:inks[i], lh:1, tilt:rots[i] }), 1, Z(40));
      const why = k.lines(k.body('why-' + (i + 1), whys[i], { x:cx + X(30), w:cw - X(60), size:Z(23), align:'center', color:i === 3 ? '#ffffff' : DEEP, lh:1.25, tilt:rots[i] }), 2);
      const blk = k.hOf(word) + Y(10) + (why.text.trim() ? k.hOf(why) : 0);
      word.y = cy + (ch - blk)/2; why.y = k.end(word) + Y(10);
    }
  } });

// ================= Template 3: Events and Enrollment =================
const eventLines = (k, ys) => k.shape('lines', { x:0, y:0, w:k.w, h:k.h, ys, amp:k.Y(46), stroke:'#ffffff', alpha:0.16, lw:k.Z(6) });
const outlineChip = (k, id, def, size) => k.body(id, def, { size, weight:500, pill:'rgba(255,255,255,0.14)', pillLine:'rgba(255,255,255,0.55)', pillR:0.5, padX:0.8, padY:0.5, lh:1.1 });
const whiteChip = (k, id, def, size, ink) => k.body(id, def, { size, weight:700, color:ink || DEEP, pill:'#ffffff', pillR:0.5, padX:0.85, padY:0.5, lh:1.1 });
const cta = (k, id, def, size, o = {}) => k.body(id, def, Object.assign({ size, weight:700, color:DEEP, pill:'#ffffff', pillShadow:GOLD, pillDrop:0.3, padX:1.1, padY:0.62, lh:1.1 }, o));

design('e-open', { family:'event', name:'Open house', photos:1, ground:'deep',
  fields:[['headline','Headline','textarea'],['chip-1','First detail','input'],['chip-2','Second detail','input'],['chip-3','Third detail','input'],['cta','Button','input'],['badge-1','Badge, big','input'],['badge-2','Badge, small','input'],['tagline','Bottom line','input']],
  build(k){
    const { X, Y, Z, w } = k;
    eventLines(k, [Y(900), Y(1060), Y(1220)]);
    k.mark('foot', X(390), Y(70), X(300), 'footer-white');
    k.photo(1, { x:X(114), y:Y(208), w:X(852), h:Y(564) }, { style:'round', rot:-0.035, z:6 });
    const d = Z(230), bx = w - X(52) - d, by = Y(140);
    k.shape('circle', { x:bx, y:by, w:d, h:d, fill:GOLD, shadow:'rgba(0,40,60,0.3)', z:8 });
    k.lines(k.t('badge-1', 'Join us!', { x:bx + d*0.08, y:by + d*0.3, w:d*0.84, size:Z(52), align:'center', color:ON_GOLD, tilt:0.17, z:22 }), 1, Z(24));
    k.label('badge-2', 'Ages 4 to 14', { x:bx + d*0.1, y:by + d*0.58, w:d*0.8, size:Z(19), align:'center', color:ON_GOLD, ls:0.08, tilt:0.17, z:22 });
    k.sticker('sun', 'sun', X(40), Y(740), X(150), -0.21);
    const head = k.lines(k.t('headline', 'Come see it live!', { x:X(60), y:Y(846), w:X(960), size:Z(124), align:'center', shadow:false }), 2);
    const chips = [outlineChip(k, 'chip-1', 'Open House', Z(34)), outlineChip(k, 'chip-2', 'Sat, Jan 9', Z(34)), outlineChip(k, 'chip-3', '10 AM', Z(34))];
    const c = cta(k, 'cta', 'Save your spot →', Z(36), { align:'center', x:0, w });
    // the headline gives way so the details and the button always fit above the bottom line
    let after, g = 0;
    while ((after = k.row(chips, k.end(head) + Y(36), X(22))) + Y(48) + c.size*2.4 > Y(1236) && g++ < 12) head.size *= 0.92;
    c.y = after + Y(48);
    k.body('tagline', 'Learner driven · Christ centered · Spring Valley, WI', { x:0, y:Y(1262), w, size:Z(27), align:'center', color:'#ffffff', ls:0.06 });
  } });

design('e-date', { family:'event', name:'Big date', photos:1, ground:'deep',
  fields:[['headline','Event','input'],['month','Month','input'],['day','Day','input'],['weekday','Weekday','input'],['chip-1','First detail','input'],['chip-2','Second detail','input'],['chip-3','Third detail','input'],['cta','Bottom line','input'],['caption','Written on the photo','input'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w } = k, rot = -0.04;
    k.shape('lines', { x:0, y:0, w, h:k.h, ys:[Y(1180)], amp:Y(46), stroke:SKY, alpha:0.55, lw:Z(10) });
    k.label('kicker', 'Mark your calendar', { x:X(72), y:Y(70), w:X(900), size:Z(30), color:GOLD, ls:0.2 });
    k.lines(k.t('headline', 'Open House', { x:X(72), y:Y(128), w:X(936), size:Z(128) }), 1, Z(56));
    const cx = X(80), cy = Y(320), cw = X(500), chh = Y(620);
    k.shape('calendar', { x:cx, y:cy, w:cw, h:chh, r:Z(28), fill:'#ffffff', band:GOLD, bandH:Y(140), rot, shadow:'rgba(0,40,60,0.35)' });
    k.label('month', 'JAN', { x:cx, y:cy + Y(36), w:cw, size:Z(64), align:'center', color:ON_GOLD, ls:0.2, tilt:rot });
    k.lines(k.t('day', '9', { x:cx, y:cy + Y(150), w:cw, size:Z(320), align:'center', color:DEEP, lh:1, tilt:rot }), 1, Z(120));
    k.body('weekday', 'Saturday', { x:cx, y:cy + chh - Y(110), w:cw, size:Z(40), align:'center', color:DEEP, weight:500, tilt:rot });
    const pw = X(438), ph = Y(420), px = w - X(70) - pw, py = Y(430);
    k.photo(1, { x:px, y:py, w:pw, h:ph }, { style:'polaroid', rot:0.07, z:6 });
    k.t('caption', 'meet our learners', { x:px, y:py + ph + pw*0.035, w:pw, size:Z(38), align:'center', color:DEEP, tilt:0.07, z:9 });
    k.shape('tape', { x:px + pw/2 - X(75), y:py - Y(40), w:X(150), h:X(47), fill:'#cfe8cf', rot:0.14, z:8 });
    k.row([whiteChip(k, 'chip-1', '10 AM to Noon', Z(32)), outlineChip(k, 'chip-2', 'Tour the studios', Z(32)), outlineChip(k, 'chip-3', 'Meet the guides', Z(32))], Y(1020), X(18), { left:X(72), max:X(936) });
    k.mark('mark', X(72), Y(1196), X(72));
    const c = k.body('cta', 'RSVP at springforthsv.org', { x:X(170), y:Y(1226), w:X(860), size:Z(32) });
    k.lines(c, 1);
  } });

design('e-enroll', { family:'event', name:'Now enrolling', photos:1, ground:'deep',
  fields:[['headline','Headline','textarea'],['kicker','Label','input'],['cta','Button','input']],
  build(k){
    const { X, Y, Z, w, h } = k;
    k.photo(1, { x:0, y:0, w, h:Y(880) }, { lift:0.3 });
    k.shape('wave', { x:0, y:Y(790), w, h:h - Y(790), fill:DEEP, crestFill:SKY, amp:Y(60), crest:Y(30), bar:GOLD, barH:Z(12) });
    const kick = k.label('kicker', 'Ages 4 to 14', { x:X(72), y:Y(906), w:X(660), size:Z(28), color:GOLD, ls:0.18 });
    const head = k.lines(k.t('headline', 'Find your hero’s journey.', { x:X(72), y:k.end(kick) + Y(16), w:X(590), size:Z(100) }), 2);
    const c = cta(k, 'cta', 'Schedule a tour', Z(32), { x:X(72) + Z(32)*1.1, w:X(600) });
    c.y = k.end(head) + Y(46);
    if (c.y > Y(1240)) { head.size *= 0.85; c.y = k.end(head) + Y(46); }
    k.sticker('badge', 'badge-now-enrolling', X(680), Y(900), X(370), 0.12);
    k.mark('mark', X(66), Y(56), X(100));
  } });

design('e-gold', { family:'event', name:'Gold invitation', photos:1, ground:'deep',
  fields:[['headline','Event','textarea'],['sub','What happens','textarea'],['chip-1','First detail','input'],['chip-2','Second detail','input'],['chip-3','Third detail','input'],['kicker','Label','input']],
  // an invitation: their deep blue with a fine gold frame and gold touches, the words in white
  build(k){
    const { X, Y, Z, w, h } = k;
    eventLines(k, [Y(140), Y(1250)]).alpha = 0.1;
    k.shape('rect', { x:X(30), y:Y(30), w:w - X(60), h:h - Y(60), r:Z(24), fill:'rgba(0,0,0,0)', stroke:GOLD, lw:Z(4) });
    k.label('kicker', 'You are invited', { x:X(72), y:Y(76), w:X(900), size:Z(30), color:GOLD, ls:0.2 });
    const head = k.lines(k.t('headline', 'Exhibition Night', { x:X(72), y:Y(132), w:X(936), size:Z(132), lh:0.96 }), 2);
    const top = k.end(head) + Y(28);
    k.photo(1, { x:X(72), y:top, w:X(936), h:Math.max(Y(380), Y(930) - top) }, { style:'round' });
    k.sticker('star', 'star-sketch-1', X(900), top - Y(60), X(130), 0.24);
    const sub = k.lines(k.body('sub', 'Our learners present what they built this session. You ask the questions.', { x:X(72), y:Y(962), w:X(936), size:Z(34), lh:1.32 }), 3);
    const goldLine = (id, def) => k.body(id, def, { size:Z(32), weight:700, pill:'rgba(255,192,0,0.12)', pillLine:GOLD, pillR:0.5, padX:0.85, padY:0.5, lh:1.1 });
    k.row([goldLine('chip-1', 'Thu, Feb 18'), goldLine('chip-2', '6 to 7:30 PM'),
           k.body('chip-3', 'All families welcome', { size:Z(32), weight:700, color:ON_GOLD, pill:GOLD, pillR:0.5, padX:0.85, padY:0.5, lh:1.1 })],
           Math.max(Y(1100), k.end(sub) + Y(40)), X(18), { left:X(72), max:X(936) });
    k.mark('foot', X(706), Y(1222), X(300), 'footer-white');
  } });

design('e-count', { family:'event', name:'Countdown', photos:3, ground:'deep',
  fields:[['num','Number','input'],['headline','Days until…','textarea'],['details','Bottom line','input'],['kicker','Above the number','input']],
  build(k){
    const { X, Y, Z, w } = k;
    k.label('kicker', 'Only', { x:0, y:Y(80), w, size:Z(32), align:'center', ls:0.24 });
    const d = Z(500), cy = Y(140);
    k.shape('circle', { x:w/2 - d/2, y:cy, w:d, h:d, fill:GOLD, shadow:'rgba(0,60,80,0.2)' });
    const num = k.lines(k.t('num', '3', { x:w/2 - d/2, y:0, w:d, size:Z(400), align:'center', color:DEEP, lh:1 }), 1, Z(120));
    num.y = cy + d/2 - num.size*0.42;
    k.sticker('star', 'star-sketch-1', X(190), Y(150), X(120), -0.28);
    k.sticker('star2', 'star-sketch-1', X(810), Y(520), X(90), 0.35);
    const head = k.lines(k.t('headline', 'days until Open House', { x:X(72), y:Y(676), w:X(936), size:Z(108), align:'center' }), 2);
    const top = Math.max(Y(910), k.end(head) + Y(40)), cw = (X(960) - X(40))/3, chh = Math.min(Y(250), Y(1200) - top);
    [1, 2, 3].forEach(i => k.photo(i, { x:X(60) + (i - 1)*(cw + X(20)), y:top, w:cw, h:chh }, { style:'round', rot:[-0.05, 0.035, -0.035][i - 1] }));
    k.lines(k.body('details', 'Sat, Jan 9 · 10 AM · RSVP at springforthsv.org', { x:X(40), y:Y(1258), w:X(1000), size:Z(31), align:'center' }), 1);
  } });

design('e-tour', { family:'event', name:'Book a tour', photos:3, ground:'deep',
  fields:[['headline','Headline','textarea'],['sub','Second line','textarea'],['cta','Button','input'],['site','Beside the button','input'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w, h } = k;
    const cw = w/3;
    [1, 2, 3].forEach(i => k.photo(i, { x:(i - 1)*cw, y:0, w:cw + 1, h:Y(660) }, { lift:0.25 }));
    k.shape('wave', { x:0, y:Y(590), w, h:h - Y(590), fill:DEEP, crestFill:SKY, amp:Y(56), crest:Y(30) });
    const kick = k.label('kicker', 'Read · Make · Explore', { x:X(72), y:Y(706), w:X(900), size:Z(28), color:GOLD, ls:0.18 });
    const head = k.lines(k.t('headline', 'See a real day in the studio.', { x:X(72), y:k.end(kick) + Y(20), w:X(936), size:Z(108) }), 2);
    const sub = k.lines(k.body('sub', 'Walk through while learners work, meet a guide and ask anything. Tours take about 30 minutes.', { x:X(72), y:k.end(head) + Y(20), w:X(820), size:Z(29), color:'#ffffff' }), 3);
    const c = cta(k, 'cta', 'Book a tour', Z(33), { x:X(72) + Z(33)*1.1, w:X(500), color:ON_GOLD, pill:GOLD, pillShadow:null });
    c.y = Math.min(Y(1236), k.end(sub) + Y(48));
    k.body('site', 'springforthsv.org', { x:X(72) + Z(33)*2.2 + k.wOf(c) + X(28), y:c.y + Z(4), w:X(400), size:Z(27) });
    k.mark('mark', X(946), Y(1190), X(96));
  } });

design('e-qa', { family:'event', name:'Ask us anything', ground:'deep',
  fields:[['headline','Headline','textarea'],['item-1','First question','textarea'],['item-2','Second question','textarea'],['item-3','Third question','textarea'],
    ['chip-1','First detail','input'],['chip-2','Second detail','input'],['chip-3','Third detail','input'],['sub','Bottom line','textarea'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w, h } = k;
    k.label('kicker', 'Parent Q&A Night', { x:X(72), y:Y(70), w:X(900), size:Z(30), color:GOLD, ls:0.2 });
    const head = k.lines(k.t('headline', 'Ask us anything.', { x:X(72), y:Y(128), w:X(936), size:Z(124) }), 1, Z(60));
    const bubble = (id, def, fill, ink) => k.t(id, def, { w:X(620), size:Z(58), color:ink, pill:fill, pillR:0.75, padX:0.85, padY:0.62, lh:1.05, pillShadow:'rgba(0,60,80,0.18)', pillDrop:0.2 });
    const b1 = bubble('item-1', 'What does a guide actually do?', '#ffffff', DEEP);
    const b2 = bubble('item-2', 'How do they learn math?', GOLD, ON_GOLD);
    const b3 = bubble('item-3', 'Where does faith fit in the day?', '#e5f4ee', DEEP);
    b1.x = X(72) + b1.size*0.85; b1.y = k.end(head) + Y(60);
    b2.align = 'right'; b2.x = w - X(72) - b2.size*0.85 - b2.w; b2.y = k.end(b1) + Y(76);
    b3.x = X(140) + b3.size*0.85; b3.y = k.end(b2) + Y(76);
    k.sticker('bulb', 'lightbulb', X(830), Y(760), X(150), 0.21);
    const line = Math.max(Y(960), k.end(b3) + Y(50));
    k.shape('rect', { x:X(72), y:line, w:X(936), h:Z(3), fill:'#ffffff', alpha:0.35 });
    const after = k.row([whiteChip(k, 'chip-1', 'Tue, Jan 26', Z(32)), whiteChip(k, 'chip-2', '6:30 PM', Z(32)), outlineChip(k, 'chip-3', 'Childcare provided', Z(32))], line + Y(40), X(18), { left:X(72), max:X(936) });
    const sub = k.lines(k.body('sub', 'Bring your questions. Leave with a clear picture of how learner-driven school works.', { x:X(72), y:after + Y(28), w:X(780), size:Z(29), color:'#ffffff' }), 2);
    void sub;
    k.shape('rect', { x:0, y:h - Z(12), w, h:Z(12), fill:GOLD });
    k.mark('mark', X(950), Y(1196), X(90));
  } });

design('e-save', { family:'event', name:'Save the date', photos:1, ground:'ivory', frame:WHITE_FOOT,
  fields:[['headline','Event','textarea'],['chip-1','First detail','input'],['chip-2','Second detail','input'],['chip-3','Third detail','input'],['kicker','Label','input']],
  build(k){
    const { X, Y, Z, w } = k;
    k.label('kicker', 'Save the Date', { x:0, y:Y(80), w, size:Z(32), align:'center', color:BRONZE, ls:0.3 });
    const head = k.lines(k.t('headline', 'The Great Acton Carnival', { x:X(80), y:Y(138), w:X(920), size:Z(128), align:'center', color:DEEP, lh:0.98 }), 2);
    const top = k.end(head) + Y(40), d = Math.min(Z(500), Y(950) - top);
    k.shape('circle', { x:w/2 - d/2 - Z(14), y:top - Z(14), w:d + Z(28), h:d + Z(28), fill:GOLD });
    k.photo(1, { x:w/2 - d/2 + Z(10), y:top + Z(10), w:d - Z(20), h:d - Z(20) }, { style:'circle', z:6 });
    k.sticker('star', 'star', w/2 - d/2 - X(110), top, X(100), -0.24);
    k.sticker('heart', 'heart-outline-1', w/2 + d/2, top + d - Y(110), X(110), 0.21);
    const items = [1, 2, 3].map(i => k.body('chip-' + i, ['May 14', '4 to 7 PM', 'Games + food'][i - 1], { size:Z(42), weight:700, color:DEEP, padX:0.9 }));
    const y = top + d + Y(44);
    k.row(items, y, X(30));
    const live = items.filter(e => e.text.trim());
    live.slice(1).forEach(e => k.shape('circle', { x:e.x - e.size*0.9 - X(15) - Z(5), y:y + e.size*0.42, w:Z(10), h:Z(10), fill:GOLD, z:21 }));
  } });

design('e-last', { family:'event', name:'Last call', photos:1, ground:'deep',
  fields:[['headline','Headline','textarea'],['band','On the gold band','input'],['cta','Button','input'],['note','Beside the button','input']],
  build(k){
    const { X, Y, Z, w, h } = k;
    k.photo(1, { x:0, y:0, w, h:Y(900) }, { lift:0.4 });
    k.shape('rect', { x:-X(100), y:Y(640), w:X(1280), h:Y(200), fill:GOLD, rot:-0.12, shadow:'rgba(0,40,60,0.3)' });
    k.lines(k.t('band', 'Last call!', { x:X(40), y:Y(672), w:X(1000), size:Z(136), align:'center', color:DEEP, lh:1, tilt:-0.12 }), 1, Z(60));
    const head = k.lines(k.t('headline', 'Enrollment closes soon.', { x:X(72), y:Y(932), w:X(936), size:Z(92) }), 2);
    const c = cta(k, 'cta', 'Apply at springforthsv.org', Z(32), { x:X(72) + Z(32)*1.1, w:X(700) });
    c.y = Math.min(Y(1230), k.end(head) + Y(46));
    k.body('note', 'Ages 4 to 14', { x:X(72) + Z(32)*2.2 + k.wOf(c) + X(28), y:c.y + Z(4), w:X(360), size:Z(28), color:'#ffffff' });
    k.shape('rect', { x:0, y:h - Z(12), w, h:Z(12), fill:GOLD });
    k.mark('mark', X(66), Y(56), X(100));
  } });

design('e-thanks', { family:'event', name:'Thank you recap', photos:1, ground:'deep',
  fields:[['headline','Headline (a second line turns gold)','textarea'],['caption','Written on the polaroid','input'],['sub','Bottom line','textarea']],
  build(k){
    const { X, Y, Z, w, h } = k;
    const head = k.lines(k.t('headline', 'Thank you\nfor coming!', { x:X(72), y:Y(80), w:X(936), size:Z(136), align:'center', lh:0.95, color2:GOLD }), 2);
    const pw = X(816), top = Math.max(Y(400), k.end(head) + Y(56)), ph = Math.max(Y(400), Y(1070) - top - pw*0.16);
    k.photo(1, { x:(w - pw)/2, y:top, w:pw, h:ph }, { style:'polaroid', rot:-0.035 });
    k.t('caption', 'what a night, Spring Forth families', { x:(w - pw)/2, y:top + ph + pw*0.04, w:pw, size:Z(44), align:'center', color:DEEP, tilt:-0.035, z:9 });
    k.shape('tape', { x:X(100), y:top - Y(30), w:X(160), h:X(50), fill:'#f3e3c4', rot:-0.52, z:8 });
    k.shape('tape', { x:X(820), y:top - Y(40), w:X(160), h:X(50), fill:'#f3e3c4', rot:0.49, z:8 });
    k.sticker('star', 'star', X(50), Y(120), X(90), -0.24);
    k.sticker('heart', 'heart-outline-1', X(930), Y(160), X(100), 0.24);
    k.sticker('star2', 'star-sketch-1', X(850), top + ph + Y(60), X(110), 0.17);
    k.lines(k.body('sub', 'More photos are on our page. Tag yourself and share with a friend who should see this school.', { x:X(120), y:Math.max(Y(1110), top + ph + pw*0.16 + Y(36)), w:X(840), size:Z(30), align:'center', color:'#ffffff' }), 2);
    k.shape('rect', { x:0, y:h - Z(12), w, h:Z(12), fill:GOLD });
  } });

// ---------- putting a layout on the page ----------
function buildDesign(d){
  const k = designKit();
  d.build(k);
  return k.done();
}
// Switch to a designed layout: its page colour and border, and photos for each of its frames
// (the photos already on the page come along first, then library photos to fill the rest).
async function useDesign(id, chosen){
  const d = DESIGNS[id]; if (!d) return;
  const pool = [], seen = new Set();
  const take = p => { if (p && p.url && !seen.has(p.url)) { seen.add(p.url); pool.push(p); } };
  (chosen || []).forEach(take);
  if (!chosen || chosen.length < d.photos) {
    S.els.filter(e => e.type === 'image' && e.src).forEach(e => take({ url:e.src, id:e.libId }));
    if (S.bg.kind === 'photo' && IMG.src && IMG.src.url) take(IMG.src);
    const groups = new Set(pool.map(p => (LIB.find(x => x.url === p.url) || {}).group).filter(Boolean));
    const fresh = LIB.filter(p => !(p.tags || []).includes('weak') && !photoMem.used[p.id]);
    const from = (fresh.length >= d.photos ? fresh : LIB).slice().sort(() => Math.random() - 0.5);
    for (const p of from) { if (pool.length >= d.photos) break; if (p.group && groups.has(p.group)) continue; groups.add(p.group); take(p); }
  }
  // the headline and second line stay (and anything typed onto the page); the old layout's labels,
  // photos, shapes, border, logo and decorations go
  const labels = new Set((DESIGNS[S.template] ? DESIGNS[S.template].fields.map(f => f[0]) : []).filter(f => f !== 'headline' && f !== 'sub'));
  S.els = S.els.filter(e => (e.type === 'text' && !labels.has(e.id)) || ((e.type === 'sticker' || e.type === 'logo') && !/^deco-/.test(e.id) && !/^footer/.test(e.variant || '')));
  for (let i = 1; i <= d.photos; i++) {
    const p = pool[i - 1]; if (!p) continue;
    try { await libImage(p.url); } catch { continue; }
    S.els.push({ id:'photo-' + i, type:'image', src:p.url, libId:p.id, x:0, y:0, w:100, h:100, style:'bare', seed:Math.floor(Math.random()*9999), fresh:true });
  }
  S.template = id;
  S.bg.kind = 'paper'; S.bg.ground = d.ground; S.bg.cells = null; S.bg.dim = 0; S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0;
  IMG.bg = null; IMG.src = { kind:'ground', ground:d.ground };
  S.wave = d.frame ? d.frame.wave : 'none'; S.waveStyle = d.frame ? d.frame.style : 'a'; S.waveWas = null;
  DESIGN_FRESH = true;
  try { layout(); } finally { DESIGN_FRESH = false; }
  if (d.frame) separateLogo();
}
// A library photo clicked while a designed layout is up: it goes into the selected photo (or the
// empty frame), otherwise into the first one.
const _usePhotoBeforeDesigns = usePhoto;
usePhoto = async function(p){
  if (!isDesign()) return _usePhotoBeforeDesigns(p);
  try {
    const im = await libImage(p.url);
    pushUndo();
    const sel = S.sel && byId(S.sel);
    const slot = sel && /^photo-\d+$/.test(sel.id) ? sel : S.els.find(e => e.type === 'shape' && e.kind === 'slot') || byId('photo-1');
    if (!slot) { toast('This layout has no photo'); return; }
    if (slot.type === 'image') { slot.src = p.url; slot.libId = p.id; slot.zoom = 1; slot.px = 0; slot.py = cropRoom(slot).my*0.35; void im; }
    else { S.els[S.els.indexOf(slot)] = { id:slot.id, type:'image', src:p.url, libId:p.id, x:0, y:0, w:100, h:100, style:'bare', fresh:true }; layout(); }
    syncControls(); renderInspector(); renderResults(); render();
  } catch { toast('Couldn’t load that image'); }
};
// the layout buttons on the Design tab, one row per family
function renderDesignPicks(){
  const box = document.getElementById('designPicks'); if (!box) return;
  if (!box.childElementCount) {
    for (const [fam, name] of Object.entries(DESIGN_FAMILIES)) {
      box.append(h('div', { class:'subh' }, name));
      const row = h('div', { class:'chips' });
      for (const d of Object.values(DESIGNS).filter(x => x.family === fam))
        row.append(h('button', { class:'chip', 'data-design':d.id, 'aria-pressed':'false', onclick:() => setTemplate(d.id) }, d.name));
      box.append(row);
    }
  }
  box.querySelectorAll('button[data-design]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.design === S.template)));
}
