// ---------- snapping, guides and typed font sizes (shared) ----------
// Moving a piece snaps its edges and middle to the page's edges and centre and to the other
// pieces' edges and middles. Resizing snaps the moving edge the same way, and snaps the size to
// match another piece: a photo to another photo's width or height, text to another text's font
// size. A pink line (and a small label for a matched size) shows what it snapped to. Hold ⌘ (Ctrl
// on Windows) while dragging to place it freely. Nothing here is drawn into downloads.
//
// The text panel also gets a font size you can type, with the sizes already on the graphic offered
// in its list, so two pieces of text can be given exactly the same size.
(() => {
  if (typeof drawScene !== 'function' || typeof bbox !== 'function' || typeof cv === 'undefined') return;
  const PINK = '#ff2e93';
  const px = () => W() / cv.getBoundingClientRect().width;      // one screen pixel, in design units
  let guides = null;                                              // { xs, ys, label, at }

  const nameOf = o => o.type === 'text'
    ? '“' + String(o.text || '').trim().split(/\s+/).slice(0, 3).join(' ') + (String(o.text || '').trim().split(/\s+/).length > 3 ? '…' : '') + '”'
    : ({ image:'the photo', logo:'the logo', sticker:'the sticker', note:'the card', shape:'the card', rule:'the line', box:'the box', tape:'the tape' })[o.type] || 'that piece';
  // the pieces something can line up with: not itself, what moves with it, or a fade or border
  function others(el){
    const kids = new Set(el.kids || []);
    return (S.els || []).filter(o => o !== el && !kids.has(o.id) && !(o.kids || []).includes(el.id) && !o.lock &&
      o.type !== 'fade' && o.type !== 'wave' && !(o.stack && el.stack && o.stack.id === el.stack.id))
      .map(o => { try { const b = bbox(ctx, o); return b && b.w > 0 && b.h > 0 ? { o, b } : null; } catch { return null; } }).filter(Boolean);
  }
  const lines = (list, axis) => {
    const page = axis === 'x' ? W() : H(), out = [0, page / 2, page];
    for (const { b } of list) axis === 'x' ? out.push(b.x, b.x + b.w / 2, b.x + b.w) : out.push(b.y, b.y + b.h / 2, b.y + b.h);
    return out;
  };

  function snapMove(el, list, thr){
    const b = bbox(ctx, el);
    const best = (mine, targets) => { let r = null; for (const m of mine) for (const t of targets) { const d = t - m; if (Math.abs(d) <= thr && (!r || Math.abs(d) < Math.abs(r.d) - 0.01)) r = { d, at: t }; } return r; };
    const sx = best([b.x, b.x + b.w / 2, b.x + b.w], lines(list, 'x')), sy = best([b.y, b.y + b.h / 2, b.y + b.h], lines(list, 'y'));
    const dx = sx ? sx.d : 0, dy = sy ? sy.d : 0;
    if (dx || dy) { el.x += dx; el.y += dy; for (const c of drag.kids || []) { c.k.x += dx; c.k.y += dy; } }
    guides = { xs: sx ? [sx.at] : [], ys: sy ? [sy.at] : [] };
  }

  // the studio has already sized the piece by its own rule (factor raw); a snap swaps in another factor
  function setFactor(el, raw, f){
    const b0 = drag.b0, [ax, ay] = drag.anchor;
    for (const [p, base] of [['w', drag.w0], ['h', drag.h0], ['size', drag.size0]]) {
      if (base == null || el[p] == null || Math.abs(el[p] - base * raw) > 0.5) continue;      // only what the studio scaled
      el[p] = p === 'size' ? Math.max(8, base * f) : base * f;
    }
    el.x = ax <= b0.x + 1 ? ax : ax - b0.w * f;
    el.y = ay <= b0.y + 1 ? ay : ay - b0.h * f;
  }
  function snapScale(el, list, thr){
    const b0 = drag.b0, [ax, ay] = drag.anchor;
    if (!drag.w0 || !b0 || !b0.w || !b0.h) return;
    const raw = el.w / drag.w0, right = ax <= b0.x + 1, down = ay <= b0.y + 1, cands = [];
    // the moving edges onto the page's and the other pieces' lines
    for (const t of lines(list, 'x')) { const f = (right ? t - ax : ax - t) / b0.w; if (f > 0.05) cands.push({ f, d: Math.abs(f - raw) * b0.w, xs: [t] }); }
    for (const t of lines(list, 'y')) { const f = (down ? t - ay : ay - t) / b0.h; if (f > 0.05) cands.push({ f, d: Math.abs(f - raw) * b0.h, ys: [t] }); }
    // the same size as another piece: font size for text, width or height for the rest
    for (const { o, b } of list) {
      if (el.type === 'text') {
        if (o.type === 'text' && o.size && drag.size0) { const f = o.size / drag.size0; cands.push({ f, d: Math.abs(f - raw) * b0.h * 1.6, label: 'Same size as ' + nameOf(o) + ' (' + Math.round(o.size) + ')', match: o, rank: 1 }); }
        continue;
      }
      const kin = o.type === el.type || (['logo', 'sticker'].includes(o.type) && ['logo', 'sticker'].includes(el.type));
      if (!kin) continue;
      cands.push({ f: b.w / b0.w, d: Math.abs(b.w / b0.w - raw) * b0.w, label: 'Same width as ' + nameOf(o), match: o, rank: 1 });
      cands.push({ f: b.h / b0.h, d: Math.abs(b.h / b0.h - raw) * b0.h, label: 'Same height as ' + nameOf(o), match: o, rank: 1 });
    }
    let pick = null;
    for (const c of cands) if (c.d <= thr && (!pick || c.d < pick.d - 0.01 || (Math.abs(c.d - pick.d) <= 0.01 && (c.rank || 0) > (pick.rank || 0)))) pick = c;
    if (pick) setFactor(el, raw, pick.f);
    const b = bbox(ctx, el);
    guides = { xs: (pick && pick.xs) || [], ys: (pick && pick.ys) || [], match: pick && pick.match,
      label: pick && pick.label ? pick.label : el.type === 'text' ? 'Size ' + Math.round(el.size) : '', at: { x: b.x, y: b.y } };
  }

  // after the studio's own move and resize (its listener was added first, so it has run)
  cv.addEventListener('pointermove', e => {
    if (!drag || !drag.el || (drag.kind !== 'move' && drag.kind !== 'scale')) { if (guides) { guides = null; render(); } return; }
    guides = null;
    if (!(e.metaKey || e.ctrlKey)) {
      const list = others(drag.el), thr = 6 * px();
      if (drag.kind === 'move') snapMove(drag.el, list, thr); else snapScale(drag.el, list, thr);
    } else if (drag.kind === 'scale' && drag.el.type === 'text') { const b = bbox(ctx, drag.el); guides = { xs: [], ys: [], label: 'Size ' + Math.round(drag.el.size), at: { x: b.x, y: b.y } }; }
    render();
    try { syncInspectorValues(); } catch {}
  });
  const done = () => { if (guides) { guides = null; render(); } };
  cv.addEventListener('pointerup', done); cv.addEventListener('pointercancel', done);

  const _scene = drawScene;
  drawScene = function(c, w, h, forExport){
    const r = _scene.apply(this, arguments);
    if (forExport || !guides) return r;
    const s = px();
    c.save(); c.strokeStyle = PINK; c.lineWidth = 1.5 * s; c.setLineDash([6 * s, 4 * s]);
    for (const x of guides.xs) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (const y of guides.ys) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    if (guides.match) { try { const b = bbox(ctx, guides.match); c.setLineDash([]); c.lineWidth = 2 * s; c.strokeRect(b.x, b.y, b.w, b.h); } catch {} }
    c.restore();
    if (guides.label && guides.at) {
      const fs = 12 * s, padX = 8 * s, ph = 22 * s;
      c.save(); c.font = '600 ' + fs + 'px system-ui, sans-serif'; c.textBaseline = 'middle';
      const tw = c.measureText(guides.label).width + padX * 2;
      const x = Math.max(2 * s, Math.min(w - tw - 2 * s, guides.at.x)), y = Math.max(2 * s, guides.at.y - ph - 8 * s);
      c.fillStyle = PINK; c.beginPath(); c.roundRect(x, y, tw, ph, ph / 2); c.fill();
      c.fillStyle = '#fff'; c.fillText(guides.label, x + padX, y + ph / 2 + 0.5 * s);
      c.restore();
    }
    return r;
  };

  // ---------- a font size you can type ----------
  const _insp = renderInspector;
  renderInspector = function(){
    _insp.apply(this, arguments);
    const el = S.sel && byId(S.sel), slider = document.getElementById('insp-size');
    if (!el || el.type !== 'text' || !slider || document.getElementById('insp-size-num')) return;
    const sizes = [...new Set((S.els || []).filter(o => o.type === 'text' && o !== el && String(o.text || '').trim()).map(o => Math.round(o.size)))].sort((a, b) => b - a);
    const list = h('datalist', { id: 'insp-size-list' }, ...sizes.map(v => h('option', { value: String(v) })));
    const num = h('input', { type: 'number', id: 'insp-size-num', min: 6, max: 999, step: 1, value: Math.round(el.size),
      title: sizes.length ? 'Type a size, or pick one already used on this graphic' : 'Type a size', 'aria-label': 'Font size' });
    num.setAttribute('list', 'insp-size-list');
    num.style.cssText = 'width:64px;flex:none;padding:4px 6px';
    let undone = false;
    num.addEventListener('focus', () => num.select());
    num.addEventListener('input', () => {
      const v = Math.round(+num.value); if (!(v >= 6 && v <= 999)) return;
      if (!undone) { pushUndo(); undone = true; }
      el.size = v; slider.value = v; render();
    });
    num.addEventListener('change', () => { undone = false; num.value = Math.round(el.size); try { persist(); } catch {} });
    slider.addEventListener('input', () => { num.value = slider.value; });
    slider.style.minWidth = '0';
    slider.after(num, list);
    if (sizes.length) {
      const row = slider.closest('.row');
      if (row) row.after(h('p', { class: 'hint', style: 'margin:-2px 0 8px' }, 'Other text on this graphic: ' + sizes.join(', ') + '. Type one to match.'));
    }
  };
  if (typeof syncInspectorValues === 'function') {
    const _sync = syncInspectorValues;
    syncInspectorValues = function(){
      const r = _sync.apply(this, arguments);
      const el = S.sel && byId(S.sel), n = document.getElementById('insp-size-num');
      if (el && n && document.activeElement !== n) n.value = Math.round(el.size || 0);
      return r;
    };
  }
})();
