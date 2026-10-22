// ---------- editing controls (shared) ----------
// What can be changed in a graphic, made visible: a photo bar under the canvas to zoom and move a
// photo (inside its frame, or the full-page background), redo next to undo, and for whatever is
// selected: duplicate, layer order, centre on the page, opacity, and a few per-type extras
// (letter spacing, sticker flip, new tape, replace photo). Gestures that already worked (scroll to
// zoom, drag to move) keep working; these are the same changes with buttons.
(() => {
  const css = document.createElement('style');
  css.textContent = `
.photobar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:8px 12px;font-size:13px}
.photobar[hidden]{display:none}
.photobar b{font-weight:700}
.photobar .zr{display:flex;align-items:center;gap:6px;flex:1 1 220px;min-width:180px}
.photobar input[type=range]{flex:1;min-width:80px;accent-color:var(--accent)}
.photobar .pct{font-variant-numeric:tabular-nums;color:var(--muted);min-width:42px;text-align:right}
.photobar .hint{color:var(--muted)}
.ed-pad{display:inline-grid;grid-template-columns:repeat(3,28px);grid-template-rows:repeat(2,26px);gap:3px}
.ed-pad button{padding:0;display:flex;align-items:center;justify-content:center}
.ed-pad .u{grid-column:2;grid-row:1}.ed-pad .l{grid-column:1;grid-row:2}.ed-pad .d{grid-column:2;grid-row:2}.ed-pad .r{grid-column:3;grid-row:2}
.ed-grid{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.ed-sub{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:14px 0 6px}`;
  document.head.append(css);

  const has = name => { try { return typeof eval(name) === 'function'; } catch { return false; } };
  const btn = (label, title, onclick, extra) => h('button', Object.assign({ class:'btn sm', title, onclick }, extra || {}), label);
  const selEl = () => S.sel && byId(S.sel);
  const isBgPhoto = () => !!IMG.bg && (!S.bg.kind || S.bg.kind === 'photo');
  const after = () => { render(); renderInspector(); try { persist(); } catch {} };
  // one undo step per burst of slider or button changes
  let burstAt = 0;
  const step = () => { if (Date.now() - burstAt > 700) pushUndo(); burstAt = Date.now(); };

  // ---------- redo ----------
  let redo = [];
  const _pushUndo = pushUndo;
  pushUndo = function(){ _pushUndo(); redo = []; syncRedo(); };
  function stepBack(){
    if (!undo.length) return;
    redo.push(snapshot()); if (redo.length > 60) redo.shift();
    const snap = undo.pop(); Object.assign(S, JSON.parse(snap)); S.sel = null;
    $('#undoBtn').disabled = undo.length === 0;
    syncControls(); renderInspector(); fitCanvas(); syncRedo();
  }
  function stepForward(){
    const snap = redo.pop(); if (!snap) return;
    undo.push(snapshot()); $('#undoBtn').disabled = false;
    Object.assign(S, JSON.parse(snap)); S.sel = null;
    syncControls(); renderInspector(); fitCanvas(); syncRedo();
  }
  doUndo = stepBack;
  const undoBtn = $('#undoBtn');
  // the button's own listener was bound to the old function; this one takes over
  undoBtn.addEventListener('click', e => { e.stopImmediatePropagation(); stepBack(); }, true);
  const redoBtn = h('button', { class: undoBtn.className, id:'redoBtn', title:'Redo (⇧⌘Z)', disabled:true, onclick: stepForward }, 'Redo');
  undoBtn.after(redoBtn);
  function syncRedo(){ redoBtn.disabled = !redo.length; }

  // ---------- photo bar under the canvas ----------
  const bar = h('div', { class:'photobar', id:'photoBar', hidden:true, role:'group', 'aria-label':'Photo zoom and position' });
  const wrap = $('#wrap'); if (wrap) wrap.after(bar);
  function zoomOf(el){ return el ? (el.zoom || 1) : (S.bg.zoom || 1); }
  function setZoom(el, z){
    step();
    if (el) { el.zoom = Math.max(1, Math.min(4, z)); clampCrop(el); }
    else { S.bg.zoom = Math.max(1, Math.min(3, z)); const zs = $('#zoom'); if (zs) zs.value = Math.round(S.bg.zoom * 100); }
    render(); syncBar(); const iz = $('#insp-zoom'); if (iz && el) iz.value = Math.round(el.zoom * 100);
  }
  function clampCrop(el){ if (typeof cropRoom !== 'function') return; const r = cropRoom(el); el.px = Math.max(-r.mx, Math.min(r.mx, el.px || 0)); el.py = Math.max(-r.my, Math.min(r.my, el.py || 0)); }
  // move the photo: inside its frame for a framed photo, the page photo otherwise
  function nudgePhoto(el, dx, dy){
    step();
    if (el) {
      const stepPx = el.w * 0.04;
      if (typeof cropRoom === 'function') { const r = cropRoom(el); if (!r.mx && !r.my) { toast('Zoom in first, then the photo can move inside its frame'); return; } }
      el.px = (el.px || 0) + dx * stepPx; el.py = (el.py || 0) + dy * stepPx; clampCrop(el);
    } else { const s = W() * 0.03; S.bg.ox = (S.bg.ox || 0) + dx * s; S.bg.oy = (S.bg.oy || 0) + dy * s; }
    render();
  }
  const pad = target => h('span', { class:'ed-pad', role:'group', 'aria-label':'Move the photo' },
    btn('↑', 'Move up', () => nudgePhoto(target(), 0, -1), { class:'btn sm u', 'aria-label':'Move photo up' }),
    btn('←', 'Move left', () => nudgePhoto(target(), -1, 0), { class:'btn sm l', 'aria-label':'Move photo left' }),
    btn('↓', 'Move down', () => nudgePhoto(target(), 0, 1), { class:'btn sm d', 'aria-label':'Move photo down' }),
    btn('→', 'Move right', () => nudgePhoto(target(), 1, 0), { class:'btn sm r', 'aria-label':'Move photo right' }));
  function syncBar(){
    const el = selEl(), photo = el && el.type === 'image' ? el : null;
    const show = !!photo || (!el && isBgPhoto());
    bar.hidden = !show; if (!show) { bar.replaceChildren(); return; }
    // keep the slider the user is dragging; just move its value
    const live = bar.querySelector('input[type=range]');
    if (live && bar.dataset.for === (photo ? photo.id : 'bg') && document.activeElement === live) { bar.querySelector('.pct').textContent = Math.round(zoomOf(photo) * 100) + '%'; return; }
    bar.dataset.for = photo ? photo.id : 'bg';
    const max = photo ? 400 : 300, z = Math.round(zoomOf(photo) * 100);
    const range = h('input', { type:'range', min:100, max, value:z, 'aria-label':'Zoom', oninput: e => setZoom(photo, e.target.value / 100) });
    bar.replaceChildren(
      h('b', {}, photo ? 'Photo' : 'Background photo'),
      h('span', { class:'zr' },
        btn('−', 'Zoom out', () => setZoom(photo, zoomOf(photo) / 1.15), { 'aria-label':'Zoom out' }), range,
        btn('+', 'Zoom in', () => setZoom(photo, zoomOf(photo) * 1.15), { 'aria-label':'Zoom in' }),
        h('span', { class:'pct' }, z + '%')),
      pad(() => photo),
      photo ? btn(cropMode === photo.id ? '✓ Dragging moves the photo' : '✥ Drag to move the photo', 'Switch between dragging the frame and dragging the photo inside it',
        () => { cropMode = cropMode === photo.id ? null : photo.id; renderInspector(); render(); }, { 'aria-pressed': String(cropMode === photo.id) })
        : h('span', { class:'hint' }, 'Drag the photo to move it'),
      btn(photo ? 'Fit' : 'Re-center', photo ? 'The whole photo, centred' : 'Back to the photo’s full size, centred',
        () => { pushUndo(); if (photo) { photo.zoom = 1; photo.px = photo.py = 0; } else { S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0; const zs = $('#zoom'); if (zs) zs.value = 100; } after(); }));
  }
  // the bar follows every redraw (wheel zoom, pinch, drag) and every change of selection
  const _render = render;
  render = function(){ _render.apply(this, arguments); syncBar(); };

  // the photo-adjustment sliders become undoable
  ['#dim', '#zoom', '#fade', '#fadeSize', '#fadePos', '#bgReset'].forEach(sel => { const n = $(sel); if (n) { n.addEventListener('pointerdown', () => step()); n.addEventListener('keydown', () => step()); } });

  // ---------- extra controls for the selected piece ----------
  const moveBy = (el, dx, dy) => { el.x += dx; el.y += dy; (el.kids || []).forEach(id => { const k = byId(id); if (k) { k.x += dx; k.y += dy; } }); };
  function centre(el, axis){
    pushUndo();
    const b = bbox(ctx, el);
    if (axis === 'x') moveBy(el, (W() - b.w) / 2 - b.x, 0); else moveBy(el, 0, (H() - b.h) / 2 - b.y);
    after();
  }
  function layer(el, where){
    pushUndo();
    const i = S.els.indexOf(el); if (i < 0) return;
    S.els.splice(i, 1);
    const at = where === 'front' ? S.els.length : where === 'back' ? 0 : where === 'up' ? Math.min(S.els.length, i + 1) : Math.max(0, i - 1);
    S.els.splice(at, 0, el); after();
  }
  function duplicate(el){
    if (!el || el.type === 'wave' || el.cell != null) { toast(el && el.cell != null ? 'Collage photos can’t be copied; swap them from the library instead' : 'This piece can’t be copied'); return; }
    pushUndo();
    const copy = JSON.parse(JSON.stringify(el));
    copy.id = el.type + '-copy-' + Date.now().toString(36); delete copy.kids;
    const d = W() * 0.03; copy.x += d; copy.y += d;
    S.els.splice(S.els.indexOf(el) + 1, 0, copy); S.sel = copy.id; after();
  }
  const _renderInspector = renderInspector;
  renderInspector = function(){
    _renderInspector.apply(this, arguments);
    const box = $('#inspector'); if (!box) { syncBar(); return; }
    const el = selEl();
    const row = (label, ...c) => h('div', { class:'row' }, h('label', {}, label), ...c);
    if (!el) {
      if (isBgPhoto()) box.append(h('div', { class:'ed-sub' }, 'Background photo'), row('Move', pad(() => null)),
        h('p', { class:'hint' }, 'Zoom and move it with the bar under the graphic, or drag it and scroll over it.'));
      syncBar(); return;
    }
    // per type
    if (el.type === 'image') {
      box.append(h('div', { class:'ed-sub' }, 'Photo inside the frame'), row('Move', pad(() => el)),
        h('div', { class:'ed-grid' },
          btn('New tape', 'Re-place the tape on the frame', () => { pushUndo(); el.seed = Math.floor(Math.random() * 100000) + 1; after(); }),
          btn('Replace photo', 'Pick another photo from the library', () => { const t = document.querySelector('[data-tab="media"]'); if (t) t.click(); toast('Click a photo in the library to swap it in'); })));
    }
    if (el.type === 'text') {
      box.append(row('Letter spacing', h('input', { type:'range', min:-5, max:30, value: Math.round((el.ls || 0) * 100), 'aria-label':'Letter spacing',
        oninput: e => { step(); el.ls = e.target.value / 100; render(); } })));
    }
    if (el.type === 'sticker') {
      box.append(h('label', { class:'row', style:'cursor:pointer' }, h('input', { type:'checkbox', checked: !!el.flip, style:'flex:0 0 auto;accent-color:var(--accent)',
        onchange: e => { pushUndo(); el.flip = e.target.checked; render(); } }), h('span', {}, 'Flip it the other way')));
    }
    // every piece except the frame
    if (el.type !== 'wave') {
      box.append(row('Opacity', h('input', { type:'range', min:10, max:100, value: Math.round((el.opacity == null ? 1 : el.opacity) * 100), 'aria-label':'Opacity',
        oninput: e => { step(); el.opacity = e.target.value / 100; render(); } })));
    }
    box.append(h('div', { class:'ed-sub' }, 'Arrange'),
      h('div', { class:'ed-grid' },
        btn('Center across', 'Center it left to right on the page', () => centre(el, 'x')),
        btn('Center down', 'Center it top to bottom on the page', () => centre(el, 'y')),
        el.type !== 'wave' && el.cell == null ? btn('Duplicate', 'Make a copy (⌘D)', () => duplicate(el)) : null),
      h('div', { class:'ed-grid' },
        btn('Bring forward', 'One layer up (])', () => layer(el, 'up')),
        btn('Send backward', 'One layer down ([)', () => layer(el, 'down')),
        btn('Send to back', 'Behind everything else', () => layer(el, 'back'))));
    syncBar();
  };

  // ---------- drawing: opacity for any piece, flip for stickers ----------
  const withAlpha = name => {
    if (!has(name)) return;
    const f = eval(name);
    const g = function(c, el){ if (el && el.opacity != null && el.opacity < 1) { c.save(); c.globalAlpha *= el.opacity; try { return f.apply(this, arguments); } finally { c.restore(); } } return f.apply(this, arguments); };
    eval(name + ' = g');
  };
  if (has('drawSticker')) {
    const f = drawSticker;
    drawSticker = function(c, el){
      if (!el || !el.flip) return f.apply(this, arguments);
      c.save(); const cx = el.x + el.w / 2; c.translate(cx, 0); c.scale(-1, 1); c.translate(-cx, 0);
      try { return f.apply(this, arguments); } finally { c.restore(); }
    };
  }
  ['drawText', 'drawLogo', 'drawImageEl', 'drawNote', 'drawSticker', 'drawBox'].forEach(withAlpha);

  // ---------- keys: redo, duplicate, layer order ----------
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && (e.key === 'y' || (e.shiftKey && (e.key === 'z' || e.key === 'Z')))) { e.preventDefault(); e.stopImmediatePropagation(); stepForward(); return; }
    const el = selEl(); if (!el) return;
    if (mod && (e.key === 'd' || e.key === 'D')) { e.preventDefault(); duplicate(el); }
    else if (!mod && e.key === ']') { e.preventDefault(); layer(el, 'up'); }
    else if (!mod && e.key === '[') { e.preventDefault(); layer(el, 'down'); }
  }, true);

  syncBar();
})();
