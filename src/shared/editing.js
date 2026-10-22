// ---------- editing controls (shared) ----------
// What can be changed in a graphic, made visible: a photo bar under the canvas to zoom and move a
// photo (inside its frame, or the full-page background), redo next to undo, and for whatever is
// selected: duplicate, layer order, centre on the page, opacity, and a few per-type extras
// (letter spacing, sticker flip, new tape, replace photo). A framed photo has two modes: editing the
// frame (move, size, rotate the whole thing) and editing the photo inside it (zoom, move, rotate),
// where everything else on the page dims so it's clear which one is being changed. Gestures that
// already worked (scroll to zoom, drag to move) keep working; these are the same changes with buttons.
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
.photobar .seg button{padding:5px 10px}
.photobar .mode-photo{color:#b37f00;font-weight:700}
.photobar .rot{display:flex;align-items:center;gap:6px;flex:1 1 200px;min-width:170px}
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
    const mode = photo ? (cropMode === photo.id ? 'photo' : 'frame') : 'bg';
    bar.dataset.for = (photo ? photo.id : 'bg') + mode;
    const max = photo ? 400 : 300, z = Math.round(zoomOf(photo) * 100);
    const range = h('input', { type:'range', min:100, max, value:z, 'aria-label':'Zoom', oninput: e => setZoom(photo, e.target.value / 100) });
    if (photo && canRotatePhoto) {
      const modes = h('div', { class:'seg', role:'group', 'aria-label':'What dragging changes' },
        h('button', { 'aria-pressed': String(mode === 'frame'), title:'Move, resize and rotate the whole framed photo', onclick: () => setPhotoMode(photo, false) }, 'Edit frame'),
        h('button', { 'aria-pressed': String(mode === 'photo'), title:'Zoom, move and rotate the photo inside its frame', onclick: () => setPhotoMode(photo, true) }, 'Edit photo'));
      if (mode === 'frame') {
        bar.replaceChildren(h('b', {}, 'Frame'), modes,
          rotRow('Rotate frame', () => photo.rot || 0, v => { photo.rot = v; }),
          h('span', { class:'hint' }, 'Drag to move, corners to resize, the round handle to rotate. Double-click the photo to edit it.'));
      } else {
        bar.replaceChildren(h('b', { class:'mode-photo' }, 'Photo mode'), modes,
          h('span', { class:'zr' },
            btn('\u2212', 'Zoom out', () => setZoom(photo, zoomOf(photo) / 1.15), { 'aria-label':'Zoom out' }), range,
            btn('+', 'Zoom in', () => setZoom(photo, zoomOf(photo) * 1.15), { 'aria-label':'Zoom in' }),
            h('span', { class:'pct' }, z + '%')),
          rotRow('Rotate photo', () => photo.prot || 0, v => { photo.prot = v; }),
          pad(() => photo),
          btn('\u21c6 Flip', 'Flip the photo left to right', () => { pushUndo(); photo.pfx = !photo.pfx; after(); }, { 'aria-pressed': String(!!photo.pfx) }),
          btn('\u21c5 Flip', 'Flip the photo upside down', () => { pushUndo(); photo.pfy = !photo.pfy; after(); }, { 'aria-pressed': String(!!photo.pfy) }),
          btn('Fit', 'The whole photo, centred, straight and unflipped', () => { pushUndo(); photo.zoom = 1; photo.px = photo.py = 0; photo.prot = 0; photo.pfx = photo.pfy = false; after(); }),
          btn('Done', 'Back to editing the frame (Esc)', () => setPhotoMode(photo, false), { class:'btn sm primary' }));
      }
      return;
    }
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
  // a rotation slider in degrees, for a value kept in radians
  function rotRow(label, get, set){
    const deg = Math.round(norm180(get() * 180 / Math.PI));
    const out = h('span', { class:'pct' }, deg + '\u00b0');
    return h('span', { class:'rot' }, h('span', {}, label),
      h('input', { type:'range', min:-180, max:180, value: deg, 'aria-label': label, oninput: e => { step(); set(e.target.value * Math.PI / 180); out.textContent = e.target.value + '\u00b0'; render(); } }),
      out, btn('Straighten', 'Back to level', () => { pushUndo(); set(0); after(); }));
  }
  function setPhotoMode(photo, on){
    cropMode = on ? photo.id : null;
    if (on) toast('Photo mode: drag to move the photo, scroll to zoom. Esc or Done to go back to the frame.');
    renderInspector(); render();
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
    if (cropMode && (!el || el.id !== cropMode)) cropMode = null;
    const row = (label, ...c) => h('div', { class:'row' }, h('label', {}, label), ...c);
    if (!el) {
      if (isBgPhoto()) box.append(h('div', { class:'ed-sub' }, 'Background photo'), row('Move', pad(() => null)),
        h('p', { class:'hint' }, 'Zoom and move it with the bar under the graphic, or drag it and scroll over it.'));
      syncBar(); return;
    }
    // per type
    if (el.type === 'image') {
      box.append(h('div', { class:'ed-sub' }, 'Photo inside the frame'), row('Move', pad(() => el)),
        canRotatePhoto ? row('Rotate', rotRow('', () => el.prot || 0, v => { el.prot = v; })) : null,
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
    if (['image', 'sticker', 'note'].includes(el.type) && canRotatePhoto) box.append(row('Rotation', rotRow('', () => el.rot || 0, v => { el.rot = v; if (el.type === 'note') S.noteRot = v; })));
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

  // ---------- drawing: a photo rotated inside its frame, and photo mode ----------
  var canRotatePhoto = has('drawFramedPhoto') && has('imageH') && has('drawCover') && has('coverFit');
  if (canRotatePhoto) {
    const _cover = drawCover;
    drawCover = function(c, img, x, y, cw, ch, crop){
      const r = (crop && crop.rot) || 0, fx = crop && crop.fx, fy = crop && crop.fy;
      if (!r && !fx && !fy) return _cover.apply(this, arguments);
      // big enough to cover the frame at this angle, so no empty corners show
      const cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r));
      const f = coverFit(img, cw * cs + ch * sn, cw * sn + ch * cs, crop.zoom);
      const ox = Math.max(-f.mx, Math.min(f.mx, crop.px || 0)), oy = Math.max(-f.my, Math.min(f.my, crop.py || 0));
      c.save(); c.beginPath(); c.rect(x, y, cw, ch); c.clip();
      c.translate(x + cw / 2 + ox, y + ch / 2 + oy); c.rotate(r); c.scale(fx ? -1 : 1, fy ? -1 : 1); c.drawImage(img, -f.dw / 2, -f.dh / 2, f.dw, f.dh); c.restore();
    };
    drawImageEl = function(c, el){
      const im = IMG.lib[el.src]; if (!im) return;
      drawFramedPhoto(c, im, el.x, el.y, el.w, imageH(el), el.style || 'tape', el.rot || 0, el.seed, { zoom: el.zoom || 1, px: el.px || 0, py: el.py || 0, rot: el.prot || 0, fx: !!el.pfx, fy: !!el.pfy });
    };
  }
  if (has('drawScene')) {
    const _scene = drawScene;
    drawScene = function(c, w, hh, forExport){
      _scene.apply(this, arguments);
      if (forExport || !cropMode) return;
      const el = byId(cropMode); if (!el || el.type !== 'image') return;
      // everything else dims; the photo being edited sits on top with a gold outline
      c.save(); c.fillStyle = 'rgba(8,12,14,0.62)'; c.fillRect(0, 0, w, hh); c.restore();
      drawImageEl(c, el);
      const b = bbox(c, el), k = w / cv.getBoundingClientRect().width;
      c.save(); c.strokeStyle = '#ffc000'; c.lineWidth = 3 * k; c.setLineDash([10 * k, 6 * k]);
      outline(c, el); c.stroke(); c.setLineDash([]);
      const label = 'PHOTO MODE', fs = 13 * k; c.font = '700 ' + fs + 'px system-ui, sans-serif';
      const top = Math.min(...turnedCorners(el).map(q => q[1]));
      const tw = c.measureText(label).width, px = 8 * k, ly = Math.max(0, top - fs - px * 2);
      c.fillStyle = '#ffc000'; c.fillRect(b.x + b.w / 2 - tw / 2 - px, ly, tw + px * 2, fs + px * 1.2);
      c.fillStyle = '#1e1a0a'; c.fillText(label, b.x + b.w / 2 - tw / 2, ly + fs + px * 0.2); c.restore();
    };
  }

  // the four corners of a piece as it's actually drawn, turned by its rotation
  function turnedCorners(el){
    const b = bbox(ctx, el), cx = b.x + b.w / 2, cy = b.y + b.h / 2, a = (ROTATABLE.includes(el.type) && el.rot) || 0, cs = Math.cos(a), sn = Math.sin(a);
    return corners(b).map(([x, y]) => [cx + (x - cx) * cs - (y - cy) * sn, cy + (x - cx) * sn + (y - cy) * cs]);
  }
  function outline(c, el){ const q = turnedCorners(el); c.beginPath(); c.moveTo(...q[0]); c.lineTo(...q[1]); c.lineTo(...q[3]); c.lineTo(...q[2]); c.closePath(); }
  // the corner dots follow a turned piece, so resizing grabs where the corner really is
  if (has('hitHandle')) {
    const _hit = hitHandle;
    hitHandle = function(x, y){
      const el = selEl(); if (!el || !ROTATABLE.includes(el.type) || !el.rot) return _hit.apply(this, arguments);
      const k = W() / cv.getBoundingClientRect().width;
      return turnedCorners(el).findIndex(([hx, hy]) => Math.hypot(x - hx, y - hy) <= 12 * k);
    };
  }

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

  // ---------- rotating on the canvas ----------
  // A round handle under the selection, or the curved-arrow cursor just outside a corner: drag to
  // turn it. In photo mode the same handle turns the photo inside its frame. Snaps gently to
  // straight (and 45/90 degrees); Shift turns in 15 degree steps.
  function norm180(d){ d = ((d + 180) % 360 + 360) % 360 - 180; return d; }
  const ROTATABLE = ['image', 'sticker', 'note'];
  const rotTarget = () => {
    const el = selEl(); if (!el || !ROTATABLE.includes(el.type) || !canRotatePhoto) return null;
    return { el, photo: el.type === 'image' && cropMode === el.id };
  };
  const scale = () => W() / cv.getBoundingClientRect().width;
  // the handle sits just past the middle of the bottom edge, at the piece's own angle (or the top
  // edge when the bottom is too close to the page edge)
  function handleAt(el){
    const b = bbox(ctx, el), k = scale(), gap = 30 * k, a = el.rot || 0, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    let ux = -Math.sin(a), uy = Math.cos(a);
    if (cy + uy * (b.h / 2 + gap) > H() - 14 * k) { ux = -ux; uy = -uy; }
    return { x: cx + ux * (b.h / 2 + gap), y: cy + uy * (b.h / 2 + gap), ex: cx + ux * b.h / 2, ey: cy + uy * b.h / 2, r: 13 * k, b, cx, cy };
  }
  function rotZone(x, y){
    const t = rotTarget(); if (!t) return null;
    const hd = handleAt(t.el), k = scale();
    if (Math.hypot(x - hd.x, y - hd.y) <= hd.r + 4 * k) return Object.assign(hd, t);
    // just outside a corner (the resize dots sit right on the corners, so this ring starts beyond them)
    const b = hd.b, out = x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h;
    if (!out) return null;
    for (const [qx, qy] of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]) {
      const d = Math.hypot(x - qx, y - qy);
      if (d > 12 * k && d < 34 * k) return Object.assign(hd, t);
    }
    return null;
  }
  const ROT_CURSOR = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12a7 7 0 0 1 12-4.9M19 12a7 7 0 0 1-12 4.9" stroke="#fff" stroke-width="4"/><path d="M17.5 3.5v4h-4M6.5 20.5v-4h4" stroke="#fff" stroke-width="4"/><path d="M5 12a7 7 0 0 1 12-4.9M19 12a7 7 0 0 1-12 4.9" stroke="#111" stroke-width="1.8"/><path d="M17.5 3.5v4h-4M6.5 20.5v-4h4" stroke="#111" stroke-width="1.8"/></g></svg>') + '") 12 12, alias';
  let turning = null;
  cv.addEventListener('pointerdown', e => {
    const [x, y] = toDesign(e), z = rotZone(x, y); if (!z) return;
    e.preventDefault(); e.stopImmediatePropagation();
    pushUndo();
    const key = z.photo ? 'prot' : 'rot';
    turning = { el: z.el, key, cx: z.cx, cy: z.cy, a0: Math.atan2(y - z.cy, x - z.cx), r0: z.el[key] || 0, id: e.pointerId };
    try { cv.setPointerCapture(e.pointerId); } catch {}
    cv.style.cursor = ROT_CURSOR;
  }, true);
  cv.addEventListener('pointermove', e => {
    const [x, y] = toDesign(e);
    if (turning) {
      e.preventDefault(); e.stopImmediatePropagation();
      let deg = norm180((turning.r0 + Math.atan2(y - turning.cy, x - turning.cx) - turning.a0) * 180 / Math.PI);
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      else for (const s of [0, 45, -45, 90, -90, 135, -135, 180, -180]) if (Math.abs(deg - s) < 2.5) { deg = s; break; }
      turning.el[turning.key] = deg * Math.PI / 180; turning.deg = deg;
      if (turning.el.type === 'note' && turning.key === 'rot') S.noteRot = turning.el.rot;
      render();
      return;
    }
  }, true);
  // the cursor shows when rotating is possible (set after the studio's own move handler)
  cv.addEventListener('pointermove', e => { if (turning) return; const [x, y] = toDesign(e); if (rotZone(x, y)) cv.style.cursor = ROT_CURSOR; else if (cv.style.cursor === ROT_CURSOR) cv.style.cursor = ''; });
  const endTurn = e => { if (!turning) return; e.stopImmediatePropagation(); try { cv.releasePointerCapture(turning.id); } catch {} turning = null; cv.style.cursor = ''; renderInspector(); render(); try { persist(); } catch {} };
  cv.addEventListener('pointerup', endTurn, true);
  cv.addEventListener('pointercancel', endTurn, true);
  // the handle itself, and the angle while turning
  if (has('drawScene')) {
    const _scene2 = drawScene;
    drawScene = function(c, w, hh, forExport){
      const sel = selEl(), turned = !forExport && sel && ROTATABLE.includes(sel.type) && sel.rot;
      // a turned piece gets its own turned box instead of the studio's straight one
      if (turned) { const keep = S.sel; S.sel = null; try { _scene2.apply(this, arguments); } finally { S.sel = keep; } }
      else _scene2.apply(this, arguments);
      if (forExport) return;
      if (turned && !(cropMode === sel.id)) {
        const k = scale();
        c.save(); c.strokeStyle = '#4fd1a0'; c.lineWidth = 1.5 * k; c.setLineDash([6 * k, 4 * k]); outline(c, sel); c.stroke(); c.setLineDash([]);
        c.fillStyle = '#fff'; c.strokeStyle = '#03a2c6';
        for (const [hx, hy] of turnedCorners(sel)) { c.beginPath(); c.arc(hx, hy, 6 * k, 0, Math.PI * 2); c.fill(); c.stroke(); }
        c.restore();
      }
      const t = rotTarget(); if (!t) return;
      const hd = handleAt(t.el), k = scale();
      c.save();
      c.strokeStyle = t.photo ? '#ffc000' : '#03a2c6'; c.lineWidth = 1.5 * k;
      const len = Math.hypot(hd.x - hd.ex, hd.y - hd.ey) || 1;
      c.beginPath(); c.moveTo(hd.ex, hd.ey); c.lineTo(hd.x - (hd.x - hd.ex) / len * hd.r, hd.y - (hd.y - hd.ey) / len * hd.r); c.stroke();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(hd.x, hd.y, hd.r, 0, Math.PI * 2); c.fill(); c.stroke();
      // a little circular arrow
      c.lineWidth = 2 * k; c.lineCap = 'round'; c.strokeStyle = '#1e2622';
      c.beginPath(); c.arc(hd.x, hd.y, hd.r * 0.5, -Math.PI * 0.1, Math.PI * 1.45); c.stroke();
      const ax = hd.x + hd.r * 0.5 * Math.cos(-Math.PI * 0.1), ay = hd.y + hd.r * 0.5 * Math.sin(-Math.PI * 0.1);
      c.beginPath(); c.moveTo(ax - 3.5 * k, ay - 3 * k); c.lineTo(ax, ay); c.lineTo(ax + 3 * k, ay - 3.5 * k); c.stroke();
      if (turning) {
        const label = Math.round(turning.deg || 0) + '\u00b0', fs = 14 * k;
        c.font = '700 ' + fs + 'px system-ui, sans-serif';
        const tw = c.measureText(label).width, bx = hd.x + hd.r + 8 * k, by = hd.y - fs * 0.8;
        c.fillStyle = 'rgba(20,24,22,0.88)'; c.beginPath(); c.roundRect(bx, by, tw + 14 * k, fs * 1.6, 6 * k); c.fill();
        c.fillStyle = '#ffffff'; c.fillText(label, bx + 7 * k, by + fs * 1.15);
      }
      c.restore();
    };
  }

  // ---------- keys: redo, duplicate, layer order ----------
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'Escape' && cropMode) { e.preventDefault(); e.stopImmediatePropagation(); cropMode = null; renderInspector(); render(); return; }
    const mod = e.metaKey || e.ctrlKey;
    if (mod && (e.key === 'y' || (e.shiftKey && (e.key === 'z' || e.key === 'Z')))) { e.preventDefault(); e.stopImmediatePropagation(); stepForward(); return; }
    const el = selEl(); if (!el) return;
    if (!mod && e.key === 'Enter' && el.type === 'image' && canRotatePhoto && cropMode !== el.id) { e.preventDefault(); setPhotoMode(el, true); return; }
    if (mod && (e.key === 'd' || e.key === 'D')) { e.preventDefault(); duplicate(el); }
    else if (!mod && e.key === ']') { e.preventDefault(); layer(el, 'up'); }
    else if (!mod && e.key === '[') { e.preventDefault(); layer(el, 'down'); }
  }, true);

  syncBar();
})();
