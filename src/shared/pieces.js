// ---------- fades, lines and statement headlines (shared) ----------
// Three kinds of piece every studio can put on a graphic, drawn live rather than from artwork, so
// each one can be adjusted and any number can sit on one graphic:
//   • a fade from any edge or corner (colour, opacity, how far it reaches, how soft it is, and how
//     much of it stays solid). One handle on the graphic drags how far it reaches.
//   • a thin line along an edge (thickness, colour, length, distance from the edge)
//   • a statement headline: one big word sized to the width of the page with a smaller line under
//     it, which stay together as one headline. Either can be edited, and any word can be the big one.
// They are ordinary elements in S.els (types 'fade' and 'rule', and text with `fit` / `stack`), so
// they save with the design, export exactly as previewed, and layer like everything else.
// Sizes are fractions of the page, so a piece keeps its place when the page size changes.
// Nothing here touches a graphic that has none of these pieces.
const isFade = e => !!e && e.type === 'fade', isRule = e => !!e && e.type === 'rule';
const isPiece = e => isFade(e) || isRule(e);
const FADE_FROM = { tl:'Top left corner', top:'Top', tr:'Top right corner', left:'Left', right:'Right', bl:'Bottom left corner', bottom:'Bottom', br:'Bottom right corner' };
const fadeCorner = f => f === 'tl' || f === 'tr' || f === 'bl' || f === 'br';
const pieceName = el => isFade(el) ? (fadeCorner(el.from) ? FADE_FROM[el.from].replace(' corner', '') + ' fade' : FADE_FROM[el.from || 'top'] + ' fade') : 'Line';

// where a fade starts, and how far it reaches, on a page w by h
function fadeGeom(el, w, h){
  const f = el.from || 'top', d = Math.max(0.02, el.depth == null ? 0.4 : el.depth);
  if (fadeCorner(f)) {
    const cx = f === 'tl' || f === 'bl' ? 0 : w, cy = f === 'tl' || f === 'tr' ? 0 : h, r = d * Math.max(w, h);
    return { corner:true, cx, cy, r, box:{ x: cx ? Math.max(0, w - r) : 0, y: cy ? Math.max(0, h - r) : 0, w: Math.min(w, r), h: Math.min(h, r) } };
  }
  const vert = f === 'top' || f === 'bottom', reach = d * (vert ? h : w);
  const box = f === 'top' ? { x:0, y:0, w, h:Math.min(h, reach) } : f === 'bottom' ? { x:0, y:Math.max(0, h - reach), w, h:Math.min(h, reach) }
    : f === 'left' ? { x:0, y:0, w:Math.min(w, reach), h } : { x:Math.max(0, w - reach), y:0, w:Math.min(w, reach), h };
  return { corner:false, vert, reach, box };
}
// how strong the fade is at t (0 at the edge, 1 where it ends): solid for `hold`, then easing out
function fadeAlpha(el, t){
  const hold = Math.min(0.9, Math.max(0, el.hold || 0)), soft = el.soft == null ? 1 : el.soft;
  if (t <= hold) return 1;
  const e = 1 - (t - hold) / (1 - hold), s = e * e * (3 - 2 * e);
  return Math.pow(s, Math.max(0.3, soft));
}
function pieceRGBA(hex, a){
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')) || [0, '000000'], n = parseInt(m[1], 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(4)})`;
}
function drawFade(c, el){ drawFadeIn(c, el, W(), H()); }
function drawFadeIn(c, el, w, h){
  const g = fadeGeom(el, w, h), a = el.alpha == null ? 0.9 : el.alpha, col = el.color || '#000000';
  if (a <= 0) return;
  let grad;
  if (g.corner) grad = c.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.r);
  else {
    const f = el.from || 'top';
    grad = f === 'top' ? c.createLinearGradient(0, 0, 0, g.reach) : f === 'bottom' ? c.createLinearGradient(0, h, 0, h - g.reach)
      : f === 'left' ? c.createLinearGradient(0, 0, g.reach, 0) : c.createLinearGradient(w, 0, w - g.reach, 0);
  }
  const N = 24;
  for (let i = 0; i <= N; i++) grad.addColorStop(i / N, pieceRGBA(col, a * fadeAlpha(el, i / N)));
  c.save(); c.fillStyle = grad; c.fillRect(g.box.x, g.box.y, g.box.w, g.box.h); c.restore();
}
function ruleBox(el, w, h){
  const e = el.edge || 'bottom', t = Math.max(1, (el.thick == null ? 0.008 : el.thick) * h), len = Math.max(0.05, Math.min(1, el.len == null ? 1 : el.len)), ins = Math.max(0, el.inset || 0);
  if (e === 'top' || e === 'bottom') return { x:(1 - len) / 2 * w, y: e === 'top' ? ins * h : h - ins * h - t, w: len * w, h: t };
  return { x: e === 'left' ? ins * w : w - ins * w - t, y:(1 - len) / 2 * h, w: t, h: len * h };
}
function drawRule(c, el){ drawRuleIn(c, el, W(), H()); }
function drawRuleIn(c, el, w, h){
  const b = ruleBox(el, w, h);
  c.save(); c.globalAlpha = el.alpha == null ? 1 : el.alpha; c.fillStyle = el.color || '#000000'; c.fillRect(b.x, b.y, b.w, b.h); c.restore();
}
// called from drawScene for these two types, in layer order
function drawPiece(c, el){
  const b = isFade(el) ? fadeGeom(el, W(), H()).box : ruleBox(el, W(), H());
  el.x = b.x; el.y = b.y; el.w = b.w; el.h = b.h;      // kept current for the layers list and anything that reads a piece's box
  if (isFade(el)) drawFade(c, el); else drawRule(c, el);
}
// the point on the graphic that drags how far a fade reaches
function fadeHandle(el){
  const w = W(), h = H(), g = fadeGeom(el, w, h), f = el.from || 'top', pad = Math.min(w, h) * 0.03;
  const cl = (v, max) => Math.max(pad, Math.min(max - pad, v));
  if (g.corner) { const k = g.r / Math.SQRT2; return [cl(g.cx ? w - k : k, w), cl(g.cy ? h - k : k, h)]; }
  return f === 'top' ? [w / 2, cl(g.reach, h)] : f === 'bottom' ? [w / 2, cl(h - g.reach, h)] : f === 'left' ? [cl(g.reach, w), h / 2] : [cl(w - g.reach, w), h / 2];
}

// Fades and lines on one photo (image.fades / image.rules): drawn onto the picture as it shows in
// its frame, so they move, tilt and crop with the photo and never touch the page behind it.
if (typeof drawImageEl === 'function' && typeof drawCover === 'function') {
  const _img = drawImageEl, made = new Map();
  drawImageEl = function(c, el){
    const im = IMG.lib[el.src], n = ((el.fades || []).length + (el.rules || []).length);
    if (!n || !im) return _img.apply(this, arguments);
    const w = Math.max(2, Math.round(el.w)), h = Math.max(2, Math.round(imageH(el)));
    const key = [el.src, w, h, el.zoom || 1, el.px || 0, el.py || 0, JSON.stringify(el.fades || []), JSON.stringify(el.rules || [])].join('|');
    let pic = made.get(key);
    if (!pic) {
      pic = document.createElement('canvas'); pic.width = w; pic.height = h;
      const g = pic.getContext('2d');
      drawCover(g, im, 0, 0, w, h, { zoom: el.zoom || 1, px: el.px || 0, py: el.py || 0 });
      (el.fades || []).forEach(f => drawFadeIn(g, f, w, h));
      (el.rules || []).forEach(r => drawRuleIn(g, r, w, h));
      pic.naturalWidth = w; pic.naturalHeight = h;
      if (made.size > 40) made.clear();
      made.set(key, pic);
    }
    const keep = { im, zoom: el.zoom, px: el.px, py: el.py };
    IMG.lib[el.src] = pic; el.zoom = 1; el.px = el.py = 0;
    try { return _img.apply(this, arguments); }
    finally { IMG.lib[el.src] = keep.im; el.zoom = keep.zoom; el.px = keep.px; el.py = keep.py; }
  };
}

(() => {
  if (typeof drawScene !== 'function' || typeof bbox !== 'function') return;
  const ACC = '#7c5cff';
  const sc = () => W() / cv.getBoundingClientRect().width;
  const selPiece = () => { const el = S.sel && byId(S.sel); return isPiece(el) ? el : null; };
  const accent = () => { const c = (window.BI_CLIENTS || []).find(x => x.slug === STUDIO.slug); return (c && c.accent) || '#000000'; };
  const save = () => { try { persist(); } catch {} };

  // ---------- where a click lands ----------
  // A fade is picked up over its stronger part only, so the faint end of it doesn't get in the way
  // of the photo or the page behind it; a thin line gets a little room either side.
  const _bbox = bbox;
  bbox = function(c, el){
    if (isFade(el)) {
      const w = W(), h = H(), g = fadeGeom(el, w, h), hold = Math.min(0.9, Math.max(0, el.hold || 0)), k = hold + (1 - hold) * 0.6;
      if (g.corner) { const r = g.r * k * 0.8; return { x: g.cx ? Math.max(0, w - r) : 0, y: g.cy ? Math.max(0, h - r) : 0, w: Math.min(w, r), h: Math.min(h, r) }; }
      const b = g.box, f = el.from || 'top';
      return f === 'top' ? { x:0, y:0, w, h:b.h * k } : f === 'bottom' ? { x:0, y:h - b.h * k, w, h:b.h * k } : f === 'left' ? { x:0, y:0, w:b.w * k, h } : { x:w - b.w * k, y:0, w:b.w * k, h };
    }
    if (isRule(el)) { const b = ruleBox(el, W(), H()), p = Math.max(0, 14 * U() - Math.min(b.w, b.h) / 2); return (el.edge === 'left' || el.edge === 'right') ? { x:b.x - p, y:b.y, w:b.w + p * 2, h:b.h } : { x:b.x, y:b.y - p, w:b.w, h:b.h + p * 2 }; }
    return _bbox.apply(this, arguments);
  };
  const _hitHandle = hitHandle;
  hitHandle = function(){ return selPiece() ? -1 : _hitHandle.apply(this, arguments); };

  // ---------- drawing: the selection, and words that size themselves ----------
  const _scene = drawScene;
  drawScene = function(c, w, hh, forExport){
    refit();
    const el = !forExport && selPiece();
    if (!el) return _scene(c, w, hh, forExport);
    const keep = S.sel; S.sel = null;
    try { _scene(c, w, hh, forExport); } finally { S.sel = keep; }
    const s = sc(), b = isFade(el) ? fadeGeom(el, W(), H()).box : ruleBox(el, W(), H());
    c.save(); c.strokeStyle = ACC; c.lineWidth = 2 * s; c.setLineDash([7 * s, 5 * s]);
    if (isFade(el) && fadeCorner(el.from)) { const g = fadeGeom(el, W(), H()); c.beginPath(); c.rect(0, 0, W(), H()); c.clip(); c.beginPath(); c.arc(g.cx, g.cy, g.r, 0, Math.PI * 2); c.stroke(); }
    else c.strokeRect(b.x, b.y, b.w, b.h);
    c.restore();
    if (isFade(el)) {
      const [hx, hy] = fadeHandle(el);
      c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 8 * s; c.fillStyle = '#fff'; c.strokeStyle = ACC; c.lineWidth = 3 * s;
      c.beginPath(); c.arc(hx, hy, 11 * s, 0, Math.PI * 2); c.fill(); c.shadowColor = 'transparent'; c.stroke();
      // two small arrows, the way the handle moves
      const vert = el.from === 'top' || el.from === 'bottom', a = 4.5 * s;
      c.fillStyle = ACC; c.beginPath();
      if (fadeCorner(el.from)) c.arc(hx, hy, 3.5 * s, 0, Math.PI * 2);
      else if (vert) { c.moveTo(hx, hy - a - s); c.lineTo(hx - a, hy - s); c.lineTo(hx + a, hy - s); c.moveTo(hx, hy + a + s); c.lineTo(hx - a, hy + s); c.lineTo(hx + a, hy + s); }
      else { c.moveTo(hx - a - s, hy); c.lineTo(hx - s, hy - a); c.lineTo(hx - s, hy + a); c.moveTo(hx + a + s, hy); c.lineTo(hx + s, hy - a); c.lineTo(hx + s, hy + a); }
      c.fill(); c.restore();
    }
  };

  // ---------- on the graphic: drag the handle for reach, drag a line to move it off its edge ----------
  let mine = null;
  cv.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const [x, y] = toDesign(e), sel = selPiece(), r = 20 * sc();
    let el = null, kind = '';
    if (isFade(sel)) { const [hx, hy] = fadeHandle(sel); if (Math.hypot(x - hx, y - hy) <= r) { el = sel; kind = 'reach'; } }
    if (!el) { const hit = hitEl(x, y); if (isRule(hit)) { el = hit; kind = 'inset'; } else if (isFade(hit)) { el = hit; kind = 'pick'; } }
    if (!el) return;
    e.stopImmediatePropagation(); e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch {}
    pushUndo(); S.sel = el.id;
    // a fade stays on its edge, so dragging across it moves the photo behind it, as on empty page
    if (kind === 'pick') drag = { kind:'pan', sx:x, sy:y, ox:S.bg.ox, oy:S.bg.oy };
    else { drag = { kind:'piece' }; mine = { el, kind, sx:x, sy:y, inset0: el.inset || 0 }; }
    cv.classList.add('dragging'); renderInspector(); render();
  }, true);
  cv.addEventListener('pointermove', e => {
    if (!mine || !drag) return;
    const [x, y] = toDesign(e), w = W(), h = H(), el = mine.el;
    if (mine.kind === 'reach') {
      const f = el.from || 'top';
      const d = f === 'top' ? y / h : f === 'bottom' ? (h - y) / h : f === 'left' ? x / w : f === 'right' ? (w - x) / w
        : Math.hypot(x - (f === 'tl' || f === 'bl' ? 0 : w), y - (f === 'tl' || f === 'tr' ? 0 : h)) / Math.max(w, h);
      el.depth = Math.round(Math.max(0.04, Math.min(1.6, d)) * 1000) / 1000;
    } else {
      const e2 = el.edge || 'bottom', dx = (x - mine.sx) / w, dy = (y - mine.sy) / h;
      const v = mine.inset0 + (e2 === 'top' ? dy : e2 === 'bottom' ? -dy : e2 === 'left' ? dx : -dx);
      el.inset = Math.round(Math.max(0, Math.min(0.92, v)) * 1000) / 1000;
    }
    syncPanel();
  }, true);
  const drop = () => { if (mine) { mine = null; save(); } };
  cv.addEventListener('pointerup', drop, true); cv.addEventListener('pointercancel', drop, true);

  // ---------- a layout keeps these pieces ----------
  // Layouts rebuild the page from the headline and photo, which would drop anything they don't
  // know. Fades, lines and a statement headline stay, under the piece they were under before.
  const front = e => ['text', 'logo', 'sticker', 'note', 'shape', 'box', 'tape'].includes(e.type);
  const kept = e => isPiece(e) || (e.type === 'text' && e.keep);
  function putBack(list){
    for (const { e, above } of list) {
      if (S.els.includes(e)) continue;
      let i = above ? S.els.findIndex(x => x.id === above) : -1;
      if (i < 0) { i = e.type === 'text' ? S.els.length : S.els.findIndex(front); if (i < 0) i = S.els.length; }
      S.els.splice(i, 0, e);
    }
  }
  if (typeof layout === 'function') {
    const _layout = layout;
    layout = function(){
      const was = S.els || [];
      const list = was.map((e, i) => kept(e) ? { e, above: (was.slice(i + 1).find(x => !kept(x)) || {}).id } : null).filter(Boolean);
      const r = _layout.apply(this, arguments);
      if (list.length) putBack(list);
      return r;
    };
  }

  // ---------- words that size themselves, and lines that stay together ----------
  // text.fit = { mode:'line', max }   one line, as big as fits its width (never bigger than max)
  // text.fit = { mode:'box', max, maxH }   wraps, shrinking until it is no taller than maxH
  // text.stack = { id, i, gap, anchor:'top'|'bottom', at }   pieces with the same id sit one under
  //   another with their gaps, hanging from `at` (a top or bottom edge, as a fraction of the page)
  function lineWidth(el, size){
    ctx.font = fontStr(el, size);
    if ('letterSpacing' in ctx) ctx.letterSpacing = ((el.ls || 0) * size) + 'px';
    const t = String(el.text || '');
    const wd = Math.max(...(el.upper ? t.toUpperCase() : t).split('\n').map(l => ctx.measureText(l.trim()).width), 0);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    return wd;
  }
  function refit(){
    const els = S.els || []; let any = false;
    for (const el of els) {
      if (el.type !== 'text' || !el.fit) continue; any = true;
      const f = el.fit, u = U();
      // a size set by hand (the slider, or a corner drag) becomes the biggest it may be
      if (f.got != null && Math.abs(el.size - f.got) > 0.01) f.max = el.size / u;
      const max = (f.max || 120) * u, min = (f.min || 18) * u;
      let size = max;
      if (f.mode === 'line') { const wd = lineWidth(el, max); if (wd > el.w) size = Math.max(min, max * el.w / wd * 0.995); }
      else { el.size = size; const maxH = (f.maxH || 0.3) * H(); let n = 0; while (size > min && n++ < 60 && (_bbox(ctx, el).h > maxH || lineWidthWord(el, size) > el.w)) { size *= 0.95; el.size = size; } }
      el.size = size; f.got = size;
    }
    const stacks = {};
    for (const el of els) if (el.stack && el.stack.id) { (stacks[el.stack.id] = stacks[el.stack.id] || []).push(el); any = true; }
    for (const list of Object.values(stacks)) {
      // a studio whose lines are separate text boxes (STUDIO.looseStacks): dragging one by hand lets
      // the whole group go, so each stays exactly where it is and moves on its own from then on
      if (STUDIO.looseStacks && drag && drag.kind === 'move' && list.includes(drag.el)) { list.forEach(el => { delete el.stack; }); continue; }
      list.sort((a, b) => (a.stack.i || 0) - (b.stack.i || 0));
      const st = list[0].stack, hh = H(), hs = list.map(el => _bbox(ctx, el).h), gaps = list.map(el => (el.stack.gap || 0) * hh);
      const total = hs.reduce((a, b) => a + b, 0) + gaps.slice(1).reduce((a, b) => a + b, 0);
      const place = at => { let y = st.anchor === 'bottom' ? at * hh - total : at * hh; return list.map((el, i) => { if (i) y += gaps[i]; const v = y; y += hs[i]; return v; }); };
      let ys = place(st.at);
      // dragging one line of the headline moves the whole headline
      if (drag && drag.kind === 'move' && list.includes(drag.el)) {
        const at = st.at + (drag.el.y - ys[list.indexOf(drag.el)]) / hh;
        list.forEach(el => { el.stack.at = at; }); ys = place(at);
      }
      list.forEach((el, i) => { el.y = ys[i]; });
    }
    return any;
  }
  function lineWidthWord(el, size){
    ctx.font = fontStr(el, size);
    if ('letterSpacing' in ctx) ctx.letterSpacing = ((el.ls || 0) * size) + 'px';
    const t = el.upper ? String(el.text || '').toUpperCase() : String(el.text || '');
    const wd = Math.max(...t.split(/\s+/).map(x => ctx.measureText(x).width), 0);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    return wd;
  }

  // ---------- adding them ----------
  function addAt(el){
    let i = S.els.findIndex(front); if (i < 0) i = S.els.length;
    S.els.splice(i, 0, el);
    S.sel = el.id; renderInspector(); render(); save();
  }
  // A selected photo takes the fades and lines itself (kept on the photo); with anything else
  // selected, or nothing, they go on the whole graphic.
  const CAN_PHOTO = typeof drawImageEl === 'function' && typeof drawCover === 'function';
  let sub = null;                                  // the photo's fade or line being adjusted: { img, kind, key }
  const photoTarget = () => { const el = S.sel && byId(S.sel); return CAN_PHOTO && el && el.type === 'image' && el.src ? el : null; };
  const subPiece = t => !t || !sub || sub.img !== t.id ? null : sub.kind === 'fade' ? (t.fades || []).find(f => (f.from || 'top') === sub.key) : (t.rules || []).find(r => (r.edge || 'bottom') === sub.key);
  const newFade = from => ({ type:'fade', from, color: from === 'top' ? '#ffffff' : '#000000', alpha: from === 'top' ? 0.92 : (from === 'bottom' || fadeCorner(from)) ? 0.7 : 0.6,
    depth: fadeCorner(from) ? 0.6 : 0.4, soft: 1, hold: 0 });
  // one fade per edge or corner: clicking a place that has one picks it up to adjust
  function pickFade(from){
    const t = photoTarget();
    if (t) {
      if (!(t.fades || []).some(f => (f.from || 'top') === from)) { pushUndo(); (t.fades = t.fades || []).push(newFade(from)); }
      sub = { img: t.id, kind:'fade', key: from }; renderInspector(); render(); save(); return;
    }
    const had = S.els.find(e => isFade(e) && (e.from || 'top') === from);
    if (had) { S.sel = had.id; renderInspector(); render(); return; }
    pushUndo();
    addAt(Object.assign({ id:'fade-' + Date.now().toString(36), x:0, y:0, w:0, h:0 }, newFade(from)));
  }
  function pickRule(edge){
    const t = photoTarget();
    if (t) {
      if (!(t.rules || []).some(r => (r.edge || 'bottom') === edge)) { pushUndo(); (t.rules = t.rules || []).push({ type:'rule', edge, thick: 0.012, len: 1, inset: 0, color: accent() }); }
      sub = { img: t.id, kind:'rule', key: edge }; renderInspector(); render(); save(); return;
    }
    const had = S.els.find(e => isRule(e) && (e.edge || 'bottom') === edge);
    if (had) { S.sel = had.id; renderInspector(); render(); return; }
    pushUndo();
    addAt({ id:'rule-' + Date.now().toString(36), type:'rule', edge, thick: 0.008, len: 1, inset: 0, color: accent(), x:0, y:0, w:0, h:0 });
  }

  const css = document.createElement('style');
  css.textContent = `
.pc-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;width:120px;aspect-ratio:4/5;margin:0 0 8px}
.pc-grid button{border:1px solid var(--line-strong);border-radius:6px;background:var(--panel-2);cursor:pointer;padding:0;position:relative;overflow:hidden}
.pc-grid button:hover{border-color:${ACC}}
.pc-grid button[aria-pressed="true"]{border-color:${ACC};box-shadow:0 0 0 2px ${ACC} inset}
.pc-grid button i{position:absolute;inset:0;display:block}
.pc-grid button.on{border-color:${ACC}}
.pc-grid span{display:flex;align-items:center;justify-content:center;font-size:10px;color:var(--muted);text-align:center;line-height:1.2}
.pc-top{display:flex;gap:12px;align-items:flex-start}
.pc-top .hint{margin:0;flex:1;min-width:0}
.pc-ctl{margin-top:4px;padding-top:10px;border-top:1px solid var(--line)}
.pc-ctl .row label{flex:0 0 86px}
.pc-ctl .seg button{padding-left:6px;padding-right:6px;min-width:0;flex:1 1 auto}
.pc-ctl details{margin:2px 0 8px}
.pc-ctl summary{cursor:pointer;font-size:12px;color:var(--muted)}
.pc-name{display:flex;align-items:center;justify-content:space-between;font-weight:600;font-size:13px;margin-bottom:8px}
.pc-words{display:flex;gap:5px;flex-wrap:wrap}
.pc-val{flex:0 0 38px;text-align:right;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}`;
  document.head.append(css);
  const swatchBg = f => {
    const ink = 'color-mix(in srgb, var(--ink) 70%, transparent)';
    const dir = { top:'to bottom', bottom:'to top', left:'to right', right:'to left' }[f];
    if (dir) return `linear-gradient(${dir}, ${ink}, transparent 75%)`;
    const at = { tl:'0 0', tr:'100% 0', bl:'0 100%', br:'100% 100%' }[f];
    return `radial-gradient(circle at ${at}, ${ink}, transparent 85%)`;
  };
  function fromGrid(){
    const t = photoTarget(), sp = subPiece(t), sel = t ? (sp && sp.type === 'fade' ? sp : null) : selPiece();
    const fades = t ? (t.fades || []) : S.els.filter(isFade);
    const g = h('div', { class:'pc-grid', role:'group', 'aria-label':'Fades: click an edge or a corner' });
    for (const f of ['tl', 'top', 'tr', 'left', '', 'right', 'bl', 'bottom', 'br']) {
      if (!f) { g.append(h('span', {}, t ? 'this photo' : 'your graphic')); continue; }
      const on = fades.some(e => (e.from || 'top') === f), cur = isFade(sel) && (sel.from || 'top') === f;
      g.append(h('button', { type:'button', title: FADE_FROM[f] + (on ? ': click to adjust' : ': click to add a fade'), 'aria-label': FADE_FROM[f] + (on ? ' fade, on' : ' fade, off'), 'aria-pressed': String(cur),
        class: on ? 'on' : '', onclick: () => pickFade(f) }, h('i', { style:'background:' + swatchBg(f) + (on ? '' : ';opacity:.28') })));
    }
    return g;
  }

  // ---------- the controls for one fade or line (shown under Fades, and in the right panel) ----------
  const COLS = () => {
    const base = typeof SHADE_COLORS !== 'undefined' ? SHADE_COLORS : [['#000000', 'Black'], ['#ffffff', 'White']];
    const a = accent().toLowerCase(), have = new Set(base.map(([c]) => c.toLowerCase()));
    return have.has(a) ? base : base.concat([[a, 'Brand colour']]);
  };
  let panelSync = [], stepped = 0;
  function syncPanel(){ panelSync.forEach(fn => fn()); }
  const step = () => { if (Date.now() - stepped > 800) pushUndo(); stepped = Date.now(); };
  const redraw = () => { render(); renderInspector(); save(); };
  function controls(box, el, onRemove){
    const row = (label, ...c) => h('div', { class:'row' }, h('label', {}, label), ...c);
    const range = (label, min, max, get, set, unit) => {
      const out = h('span', { class:'pc-val' }), inp = h('input', { type:'range', min, max, 'aria-label': label });
      const show = () => { inp.value = get(); out.textContent = Math.round(get()) + (unit == null ? '%' : unit); };
      inp.addEventListener('pointerdown', step); inp.addEventListener('keydown', step);
      inp.addEventListener('input', () => { set(+inp.value); out.textContent = Math.round(+inp.value) + (unit == null ? '%' : unit); render(); });
      inp.addEventListener('change', save);
      show(); panelSync.push(show);
      return row(label, inp, out);
    };
    // brand colours to click, and the colour tool for any other
    const colours = (get, set) => {
      const wrap = h('div', { class:'swatches' });
      for (const [hex, name] of COLS()) wrap.append(h('button', { class:'sw', title:name, style:'background:' + hex, 'aria-pressed': String(String(get()).toLowerCase() === hex.toLowerCase()),
        onclick: () => { pushUndo(); set(hex); redraw(); } }));
      const any = colourButton(get, v => { step(); set(v); render(); }, (v, changed) => { if (changed) redraw(); });
      any.title = 'Any colour'; wrap.append(any);
      return wrap;
    };
    const remove = h('button', { class:'btn sm link', title:'Take it off the graphic', onclick: () => { if (onRemove) { pushUndo(); onRemove(); redraw(); } else { S.sel = el.id; removeSel(); } } }, 'Remove');
    const wrap = h('div', { class:'pc-ctl' }, h('div', { class:'pc-name' }, h('span', {}, pieceName(el)), remove));
    if (isFade(el)) {
      wrap.append(row('Colour', colours(() => el.color || '#000000', v => { el.color = v; })),
        range('Transparency', 0, 95, () => 100 - (el.alpha == null ? 0.9 : el.alpha) * 100, v => { el.alpha = (100 - v) / 100; }),
        range('Reach', 4, 160, () => (el.depth == null ? 0.4 : el.depth) * 100, v => { el.depth = v / 100; }),
        range('Softness', 3, 30, () => (el.soft == null ? 1 : el.soft) * 10, v => { el.soft = v / 10; }, ''),
        h('details', { open: (el.hold || 0) > 0 ? '' : null }, h('summary', {}, 'More'),
          range('Solid part', 0, 90, () => (el.hold || 0) * 100, v => { el.hold = v / 100; }),
          h('p', { class:'hint', style:'margin:0' }, 'Keeps the fade full strength before it starts to thin, for a logo or headline to sit on.')),
        onRemove ? null : h('p', { class:'hint', style:'margin:0' }, 'Or drag the white handle on the graphic to set how far it reaches.'));
    } else {
      wrap.append(row('Colour', colours(() => el.color || '#000000', v => { el.color = v; })),
        range('Thickness', 1, 60, () => (el.thick == null ? 0.008 : el.thick) * 1000, v => { el.thick = v / 1000; }, ''),
        range('Length', 5, 100, () => (el.len == null ? 1 : el.len) * 100, v => { el.len = v / 100; }),
        range('From edge', 0, 92, () => (el.inset || 0) * 100, v => { el.inset = v / 100; }));
    }
    box.append(wrap);
  }

  // ---------- the Fades and lines section ----------
  const left = document.getElementById('left');
  const body = h('div', {});
  let secKey = '';
  // the picker, the line row and the controls for whichever fade or line is picked
  function panel(box, withHint){
    const t = photoTarget(), sp = subPiece(t), sel = t ? sp : selPiece();
    const rules = t ? (t.rules || []) : S.els.filter(isRule);
    const lines = h('div', { class:'seg', role:'group', 'aria-label':'Lines' });
    for (const [v, l] of [['top', 'Top'], ['bottom', 'Bottom'], ['left', 'Left'], ['right', 'Right']]) {
      const on = rules.some(e => (e.edge || 'bottom') === v);
      lines.append(h('button', { type:'button', title: on ? 'Click to adjust this line' : 'Add a thin line along this edge', 'aria-pressed': String(isRule(sel) && (sel.edge || 'bottom') === v),
        style: on ? 'font-weight:700' : '', onclick: () => pickRule(v) }, (on ? '● ' : '') + l));
    }
    const hint = t ? 'These go on the selected photo only, and move with it. Click the page to work on the whole graphic.'
      : 'Click an edge or a corner to fade it. Click it again to adjust that fade. Use as many as you need, such as white at the top and dark at the bottom.' + (CAN_PHOTO ? ' Select a photo first to fade just that photo.' : '');
    box.append(h('div', { class:'pc-top' }, fromGrid(), withHint === false ? null : h('p', { class:'hint' }, hint)),
      h('div', { class:'subh' }, 'Thin line'), h('div', { class:'pc-ctl', style:'border:0;margin:0;padding:0' }, lines));
    if (sel) controls(box, sel, t ? () => { if (sp.type === 'fade') t.fades = t.fades.filter(x => x !== sp); else t.rules = t.rules.filter(x => x !== sp); sub = null; } : null);
  }
  function renderSec(){
    body.replaceChildren();
    const head = body.parentElement && body.parentElement.querySelector('h2');
    if (head) head.textContent = photoTarget() ? 'Fades and lines on this photo' : 'Fades and lines';
    panel(body);
  }
  if (left && !(typeof CLIENT_EDIT !== 'undefined' && CLIENT_EDIT)) {
    const sec = h('div', { class:'sec', id:'piecesSec' }, h('h2', {}, 'Fades and lines'), body);
    // It takes the place of the old Edge fade box, in the same panel. Where that box no longer drew
    // anything (the studios whose backgrounds are drawn their own way) it is put away; its
    // controls stay in the page, unseen, because start-up code still reads them.
    const pos = document.getElementById('fadePos'), old = pos && pos.closest('.sec');
    if (old) {
      old.after(sec);
      if (typeof setGround === 'function') {
        const kids = [...old.children], at = kids.findIndex(n => n.classList.contains('subh') && /edge fade/i.test(n.textContent));
        if (at >= 0) kids.slice(at).forEach(n => { n.style.display = 'none'; });
      }
    } else left.append(sec);
    renderSec();
  }

  // ---------- the right panel ----------
  const _insp = renderInspector;
  renderInspector = function(){
    _insp.apply(this, arguments);
    panelSync = [];
    try { renderSec(); } catch {}
    const box = $('#inspector'); if (!box) return;
    const el = S.sel && byId(S.sel); if (!el) return;
    if (isPiece(el)) { box.innerHTML = ''; controls(box, el); const c = box.querySelector('.pc-ctl'); if (c) { c.style.border = '0'; c.style.padding = '0'; } }
    // a photo carries its own fades and lines: the same picker, here with the photo's other settings
    else if (photoTarget()) { const wrap = h('div', { style:'margin-top:12px;padding-top:10px;border-top:1px solid var(--line)' }, h('div', { class:'subh', style:'margin-top:0' }, 'Fades and lines on this photo')); panel(wrap, false); box.append(wrap); }
    else if (el.type === 'text' && el.stack) {
      // a two-part headline: which word is the big one
      const mates = S.els.filter(e => e.stack && e.stack.id === el.stack.id).sort((a, b) => (a.stack.i || 0) - (b.stack.i || 0));
      const big = mates.find(e => e.role === 'emphasis'), sub = mates.find(e => e.role === 'support');
      if (big && sub) {
        const words = (String(big.text || '') + ' ' + String(sub.text || '')).split(/\s+/).filter(Boolean);
        const chips = h('div', { class:'pc-words' });
        words.forEach((wd, i) => chips.append(h('button', { class:'chip', 'aria-pressed': String(i === 0 && String(big.text).trim().split(/\s+/).length === 1), title:'Make this the big word',
          onclick: () => { pushUndo(); big.text = wd; sub.text = words.filter((_, k) => k !== i).join(' '); try { renderQuickFields(); } catch {} render(); renderInspector(); save(); } }, wd)));
        box.prepend(h('div', { class:'field' }, h('label', {}, 'Big word'), chips,
          h('p', { class:'hint', style:'margin-top:4px' }, el === big ? 'This is the big word. It sizes itself to fill the width; Size sets the largest it can be.' : 'The line under the big word. Click the big word on the graphic to edit that.')));
      }
    }
  };
  // the section follows what's on the graphic (undo, a new layout, a template)
  const _scene2 = drawScene;
  drawScene = function(c, w, hh, forExport){
    const r = _scene2.apply(this, arguments);
    if (!forExport && c === ctx) { const k = (S.sel || '') + '|' + (S.els || []).filter(isPiece).map(e => e.id + (e.from || e.edge || '')).join() + '|' + (S.els || []).filter(e => e.type === 'image').map(e => ((e.fades || []).length) + '.' + ((e.rules || []).length)).join(); if (k !== secKey) { secKey = k; try { renderSec(); } catch {} } }
    return r;
  };
})();
