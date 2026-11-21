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
  // snapping and guides can be switched off (remembered on this device); ⌘ still frees one drag
  let snapOn = true; try { snapOn = localStorage.getItem('studio-snap') !== 'off'; } catch {}
  const snapBtn = h('button', { class:'btn sm', id:'snapBtn', type:'button', 'aria-pressed': String(snapOn),
    title:'Snap to edges, centres and equal spacing, with guides while you drag. Hold ⌘ to place one piece freely.' }, 'Snap');
  const syncSnap = () => { snapBtn.setAttribute('aria-pressed', String(snapOn)); snapBtn.textContent = snapOn ? 'Snap on' : 'Snap off'; };
  snapBtn.addEventListener('click', () => { snapOn = !snapOn; try { localStorage.setItem('studio-snap', snapOn ? 'on' : 'off'); } catch {} syncSnap(); toast(snapOn ? 'Snapping and guides on' : 'Snapping and guides off. Pieces go exactly where you drop them.'); });
  syncSnap();
  { const lb = document.getElementById('layersBtn'), tb = document.querySelector('.toolbar'); if (lb) lb.after(snapBtn); else if (tb) tb.append(snapBtn); }

  const nameOf = o => o.type === 'text'
    ? '“' + String(o.text || '').trim().split(/\s+/).slice(0, 3).join(' ') + (String(o.text || '').trim().split(/\s+/).length > 3 ? '…' : '') + '”'
    : ({ image:'the photo', logo:'the logo', sticker:'the sticker', note:'the card', shape:'the card', rule:'the line', box:'the box', tape:'the tape' })[o.type] || 'that piece';
  // the pieces something can line up with: not itself, what moves with it, or a fade or border
  function others(el){
    const kids = new Set(el.kids || []);
    return (S.els || []).filter(o => o !== el && !kids.has(o.id) && !(o.kids || []).includes(el.id) && !o.lock && !o.hidden &&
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
    let dx = sx ? sx.d : 0, dy = sy ? sy.d : 0;
    // equal spacing wins over an edge it happens to be near, unless that edge lines up exactly
    const gy = spacing(el, list, thr, b, 'y', 0), gx = spacing(el, list, thr, b, 'x', 0);
    if (gy.snap != null && (!sy || Math.abs(gy.snap) < Math.abs(sy.d) - 0.5)) { dy = gy.snap; }
    if (gx.snap != null && (!sx || Math.abs(gx.snap) < Math.abs(sx.d) - 0.5)) { dx = gx.snap; }
    if (dx || dy) { el.x += dx; el.y += dy; for (const c of drag.kids || []) { c.k.x += dx; c.k.y += dy; } }
    const nb = bbox(ctx, el);
    guides = { xs: sx && dx === sx.d ? [sx.at] : [], ys: sy && dy === sy.d ? [sy.at] : [],
      gaps: gapsFor(nb, list, 'y').concat(gapsFor(nb, list, 'x')) };
  }

  // ---------- spacing: equal gaps, and how far it is to the next piece ----------
  // Along one direction, the pieces in its lane (overlapping it the other way): the nearest one
  // before it and after it, and the gaps those already keep with their own neighbours.
  const AX = { y:{ p:'y', L:'h', c:'x', CL:'w' }, x:{ p:'x', L:'w', c:'y', CL:'h' } };
  function lane(b, list, ax){
    const A = AX[ax];
    const inLane = list.filter(({ b:o }) => o[A.c] < b[A.c] + b[A.CL] - 1 && b[A.c] < o[A.c] + o[A.CL] - 1);
    const before = inLane.filter(({ b:o }) => o[A.p] + o[A.L] <= b[A.p] + 1).sort((p, q) => (q.b[A.p] + q.b[A.L]) - (p.b[A.p] + p.b[A.L]));
    const after = inLane.filter(({ b:o }) => o[A.p] >= b[A.p] + b[A.L] - 1).sort((p, q) => p.b[A.p] - q.b[A.p]);
    return { before, after };
  }
  function spacing(el, list, thr, b0, ax, already){
    const A = AX[ax], b = Object.assign({}, b0); b[A.p] += already;
    const { before, after } = lane(b, list, ax), cands = [];
    const P = before[0] && before[0].b, N = after[0] && after[0].b;
    if (P && N) cands.push((P[A.p] + P[A.L] + N[A.p] - b[A.L]) / 2);                 // the same gap above and below
    if (P) { const { before: pb } = lane(P, list.filter(x => x.b !== P), ax); const P2 = pb[0] && pb[0].b;
      if (P2) cands.push(P[A.p] + P[A.L] + (P[A.p] - (P2[A.p] + P2[A.L]))); }        // the gap the piece before keeps
    if (N) { const { after: na } = lane(N, list.filter(x => x.b !== N), ax); const N2 = na[0] && na[0].b;
      if (N2) cands.push(N[A.p] - (N2[A.p] - (N[A.p] + N[A.L])) - b[A.L]); }          // the gap the piece after keeps
    let snap = null;
    for (const at of cands) { const d = at - b[A.p]; if (Math.abs(d) <= thr && (snap == null || Math.abs(d) < Math.abs(snap - already))) snap = d + already; }
    return { snap };
  }
  // the measurements drawn while moving: to the nearest piece each way in the lane, with any
  // neighbouring gap of the same size marked too
  function gapsFor(b, list, ax){
    const A = AX[ax], out = [], { before, after } = lane(b, list, ax);
    const mid = (o) => (Math.max(o[A.c], b[A.c]) + Math.min(o[A.c] + o[A.CL], b[A.c] + b[A.CL])) / 2;
    const P = before[0] && before[0].b, N = after[0] && after[0].b;
    const gp = P ? b[A.p] - (P[A.p] + P[A.L]) : null, gn = N ? N[A.p] - (b[A.p] + b[A.L]) : null;
    if (P) out.push({ ax, from: P[A.p] + P[A.L], to: b[A.p], at: mid(P), v: gp });
    if (N) out.push({ ax, from: b[A.p] + b[A.L], to: N[A.p], at: mid(N), v: gn });
    // the same gap elsewhere in the lane (the rows above or below keep it too)
    const chain = (start, dir) => { let cur = start; for (let i = 0; i < 6 && cur; i++) {
      const l = lane(cur, list.filter(x => x.b !== cur), ax), nx = dir < 0 ? l.before[0] && l.before[0].b : l.after[0] && l.after[0].b; if (!nx) break;
      const g = dir < 0 ? cur[A.p] - (nx[A.p] + nx[A.L]) : nx[A.p] - (cur[A.p] + cur[A.L]);
      const m = (Math.max(nx[A.c], cur[A.c]) + Math.min(nx[A.c] + nx[A.CL], cur[A.c] + cur[A.CL])) / 2;
      out.push({ ax, from: dir < 0 ? nx[A.p] + nx[A.L] : cur[A.p] + cur[A.L], to: dir < 0 ? cur[A.p] : nx[A.p], at: m, v: g, far: true });
      cur = nx; } };
    if (P) chain(P, -1); if (N) chain(N, 1);
    const near = out.filter(g => !g.far);
    for (const g of out) g.eq = out.some(o => o !== g && Math.abs(o.v - g.v) < 1) && near.some(n => n === g || Math.abs(n.v - g.v) < 1);
    return out.filter(g => g.v > 0.5 && (!g.far || g.eq));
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
    if (snapOn && !(e.metaKey || e.ctrlKey)) {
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
    for (const g of guides.gaps || []) {
      const v = g.ax === 'y', a0 = g.from, a1 = g.to, m = g.at, t = 5 * s;
      c.save(); c.strokeStyle = PINK; c.lineWidth = (g.eq ? 2 : 1.2) * s; c.setLineDash([]);
      c.beginPath();
      if (v) { c.moveTo(m, a0); c.lineTo(m, a1); c.moveTo(m - t, a0); c.lineTo(m + t, a0); c.moveTo(m - t, a1); c.lineTo(m + t, a1); }
      else { c.moveTo(a0, m); c.lineTo(a1, m); c.moveTo(a0, m - t); c.lineTo(a0, m + t); c.moveTo(a1, m - t); c.lineTo(a1, m + t); }
      c.stroke();
      const label = (g.eq ? '= ' : '') + Math.round(g.v), fs = 11 * s, ph = 18 * s;
      c.font = '700 ' + fs + 'px system-ui, sans-serif'; c.textBaseline = 'middle';
      const tw = c.measureText(label).width + 10 * s, cx = v ? m + 8 * s : (a0 + a1) / 2 - tw / 2, cy = v ? (a0 + a1) / 2 - ph / 2 : m + 8 * s;
      c.fillStyle = g.eq ? PINK : '#ffffff'; c.strokeStyle = PINK; c.lineWidth = 1 * s;
      c.beginPath(); c.roundRect(cx, cy, tw, ph, ph / 2); c.fill(); c.stroke();
      c.fillStyle = g.eq ? '#ffffff' : PINK; c.fillText(label, cx + 5 * s, cy + ph / 2 + 0.5 * s);
      c.restore();
    }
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
