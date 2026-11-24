// ---------- composing freely (shared) ----------
// Five things every studio can do to any graphic, whatever layout it started from:
//   • Text boxes: "+ Add text" puts down a text box that can be placed, sized and styled any way
//     (font, a coloured box behind it, padding, corners). The side handles change its width
//     without changing the type size; the corners scale it as before.
//   • Space between list items: one slider spreads or tightens a layout's numbered items, cards or
//     checklist rows; inside a single text box, lines can be spaced apart as items, with bullets.
//   • Cropping photos: the background photo, and every photo box, has a crop mode (double-click,
//     or "Crop photo") where dragging anywhere moves only the photo and scrolling or the slider
//     zooms it, while the rest of the design stays exactly where it is.
//   • Before and after: two photo boxes side by side, each cropped on its own, with a Before and
//     an After label that can be edited like any text.
//   • From another layout: any piece of another layout (a headline, a card, a list, a fade) can be
//     added to the graphic on the page, so one graphic can mix pieces from several layouts.
// Pieces added this way carry `keep`, so a new layout, a new size or a new look leaves them where
// they are (scaled with the page). Clear and Generate start without them. A photo box is its own
// element type, 'pic', drawn here, so it looks and behaves the same in every studio.
var cropOf = null;                     // 'bg' or the id of a photo box being cropped
(() => {
  const css = document.createElement('style');
  css.textContent = `
.cmp-add{display:flex;flex-direction:column;gap:6px;margin-top:6px}
.toolbar .cmp-add{flex-direction:row;margin-top:0}
.cmp-sub{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:14px 0 6px}
.cmp-grid{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
#composeBar .mode{color:#b37f00;font-weight:700}
.cmp-scrim{position:fixed;inset:0;z-index:9300;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px}
.cmp-dlg{width:640px;max-width:100%;max-height:90vh;overflow:auto;background:var(--panel);color:var(--ink);border:1px solid var(--line-strong);border-radius:14px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.cmp-dlg h3{margin:0 0 4px;font-size:16px}
.cmp-dlg .hint{margin:0 0 12px}
.cmp-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.cmp-row select{width:auto;flex:1;min-width:160px}
.cmp-pieces{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.cmp-piece{border:1px solid var(--line-strong);border-radius:9px;background:var(--panel-2);padding:5px;cursor:pointer;font:inherit;color:inherit;text-align:center;min-width:0}
.cmp-piece:hover,.cmp-piece:focus-visible{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-soft)}
.cmp-piece canvas{display:block;width:100%;height:auto;border-radius:5px;background:#ccc}
.cmp-piece b{display:block;font-size:11px;font-weight:600;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cmp-foot{display:flex;justify-content:flex-end;margin-top:14px}`;
  document.head.append(css);

  const has = name => { try { return typeof eval(name) === 'function'; } catch { return false; } };
  const btn = (label, title, onclick, extra) => h('button', Object.assign({ class:'btn sm', type:'button', title, onclick }, extra || {}), label);
  const selEl = () => S.sel && byId(S.sel);
  const isPic = e => !!e && e.type === 'pic';
  const bgPhoto = () => !!IMG.bg && (!S.bg.kind || S.bg.kind === 'photo');
  const scale = () => W() / cv.getBoundingClientRect().width;
  const after = () => { render(); renderInspector(); try { persist(); } catch {} };
  const uid = p => p + '-' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  let burstAt = 0;
  const step = () => { if (Date.now() - burstAt > 700) pushUndo(); burstAt = Date.now(); };
  let exporting = false, holdKeep = false, dropNext = false;

  // ---------- photo boxes ----------
  const PICS = {};
  function picImage(src){
    if (!src) return null;
    const lib = IMG.lib && IMG.lib[src];
    if (lib && lib.naturalWidth) return lib;
    let im = PICS[src];
    if (!im) {
      im = PICS[src] = new Image();
      if (/^https?:/i.test(src) && !src.startsWith(location.origin)) im.crossOrigin = 'anonymous';
      im.onload = () => render();
      im.src = src;
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  function loadPic(src){
    return new Promise((res, rej) => {
      const ready = picImage(src); if (ready) return res(ready);
      const im = PICS[src]; if (!im) return rej(new Error('no image'));
      im.addEventListener('load', () => res(im), { once:true });
      im.addEventListener('error', () => rej(new Error('That photo couldn’t be loaded')), { once:true });
    });
  }
  // how far a photo can move inside its box at this zoom (the same rule as the framed photos)
  function picFit(im, bw, bh, zoom){
    const s = Math.max(bw / im.naturalWidth, bh / im.naturalHeight) * Math.max(1, zoom || 1);
    const dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    return { dw, dh, mx: (dw - bw) / 2, my: (dh - bh) / 2 };
  }
  function clampPic(el){
    const im = picImage(el.src); if (!im) return;
    const f = picFit(im, el.w, el.h, el.zoom);
    el.px = Math.max(-f.mx, Math.min(f.mx, el.px || 0)); el.py = Math.max(-f.my, Math.min(f.my, el.py || 0));
  }
  function picPath(c, el, pad){
    const r = el.frame === 'round' || el.frame === 'border' ? Math.min(el.w, el.h) * 0.045 + pad : 0;
    c.beginPath(); c.roundRect(el.x - pad, el.y - pad, el.w + pad * 2, el.h + pad * 2, r);
  }
  function drawPic(c, el){
    c.save();
    if (el.opacity != null && el.opacity < 1) c.globalAlpha *= el.opacity;
    if (el.frame === 'border') {
      const b = Math.min(el.w, el.h) * 0.028;
      c.shadowColor = 'rgba(0,0,0,0.28)'; c.shadowBlur = el.w * 0.04; c.shadowOffsetY = el.w * 0.01;
      c.fillStyle = '#ffffff'; picPath(c, el, b); c.fill(); c.shadowColor = 'transparent';
    }
    picPath(c, el, 0); c.clip();
    const im = picImage(el.src);
    if (im) {
      const f = picFit(im, el.w, el.h, el.zoom);
      const ox = Math.max(-f.mx, Math.min(f.mx, el.px || 0)), oy = Math.max(-f.my, Math.min(f.my, el.py || 0));
      if (el.flip) { c.translate(el.x + el.w / 2, 0); c.scale(-1, 1); c.translate(-(el.x + el.w / 2), 0); }
      c.drawImage(im, el.x + (el.w - f.dw) / 2 + (el.flip ? -ox : ox), el.y + (el.h - f.dh) / 2 + oy, f.dw, f.dh);
    } else {
      c.fillStyle = '#cdd2ce'; c.fillRect(el.x, el.y, el.w, el.h);
      if (!exporting) {
        const k = Math.min(el.w, el.h), fs = Math.max(14, k * 0.055);
        c.strokeStyle = 'rgba(60,70,64,0.55)'; c.lineWidth = Math.max(2, k * 0.006); c.setLineDash([k * 0.03, k * 0.02]);
        c.strokeRect(el.x + k * 0.04, el.y + k * 0.04, el.w - k * 0.08, el.h - k * 0.08); c.setLineDash([]);
        c.fillStyle = '#3c463f'; c.font = '600 ' + fs + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('Select, then click', el.x + el.w / 2, el.y + el.h / 2 - fs * 0.7);
        c.fillText('a photo to put it here', el.x + el.w / 2, el.y + el.h / 2 + fs * 0.7);
      }
    }
    c.restore();
  }
  window.drawPic = drawPic;

  // ---------- text: a box behind it, items spaced apart, bullets ----------
  const _bbox = bbox, _drawText = drawText;
  const listText = el => !!el && el.type === 'text' && !el.fit && !el.stack && (el.bullets || ((el.pgap || 0) > 0 && String(el.text || '').includes('\n')));
  function paragraphs(c, el){
    const out = []; let y = el.y;
    String(el.text || '').split('\n').forEach((t, i) => {
      const s = Object.assign({}, el, { text: el.bullets && t.trim() ? '• ' + t : t, y, pgap:0, bullets:false, rules: i === 0 ? el.rules : false, box:null });
      out.push(s); y += _bbox(c, s).h + (el.pgap || 0) * el.size;
    });
    return out;
  }
  bbox = function(c, el){
    if (listText(el)) { const ps = paragraphs(c, el), last = ps[ps.length - 1]; return { x: el.x, y: el.y, w: el.w, h: last.y + _bbox(c, last).h - el.y }; }
    return _bbox.apply(this, arguments);
  };
  function boxRect(c, el){
    const b = bbox(c, el), pad = (el.box.pad == null ? 0.4 : el.box.pad) * el.size;
    return { x: b.x - pad, y: b.y - pad * 0.7, w: b.w + pad * 2, h: b.h + pad * 1.4 };
  }
  drawText = function(c, el){
    if (el && el.type === 'text' && el.box && el.box.on && String(el.text || '').trim()) {
      const r = boxRect(c, el);
      c.save();
      if (el.opacity != null && el.opacity < 1) c.globalAlpha *= el.opacity;
      c.fillStyle = hexA(el.box.fill || '#ffffff', el.box.alpha == null ? 0.9 : el.box.alpha);
      c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, (el.box.radius == null ? 0.3 : el.box.radius) * Math.min(r.w, r.h) / 2); c.fill();
      c.restore();
    }
    if (listText(el)) { for (const p of paragraphs(c, el)) _drawText.call(this, c, p); return; }
    return _drawText.apply(this, arguments);
  };

  // ---------- drawing: crop mode, side handles, and the export flag ----------
  const _scene = drawScene;
  let ghost = null;
  drawScene = function(c, w, hh, forExport){
    exporting = !!forExport;
    try {
      if (forExport || !cropOf) { _scene.apply(this, arguments); if (!forExport) drawSides(c); return; }
      const k = w / cv.getBoundingClientRect().width;
      if (cropOf === 'bg') {
        // the photo on its own, with the design laid over it faintly, so it's clear only the photo moves
        if (!ghost) ghost = document.createElement('canvas');
        if (ghost.width !== w || ghost.height !== hh) { ghost.width = w; ghost.height = hh; }
        const g = ghost.getContext('2d'), keep = S.sel; S.sel = null;
        try { _scene.call(this, g, w, hh, true); } finally { S.sel = keep; exporting = false; }
        c.clearRect(0, 0, w, hh);
        drawPhoto(c, w, hh, S.bg);
        c.save(); c.globalAlpha = 0.3; c.drawImage(ghost, 0, 0); c.restore();
        outlineMode(c, { x: 0, y: 0, w, h: hh }, 'CROPPING THE BACKGROUND', k, true);
        return;
      }
      _scene.apply(this, arguments);
      const el = byId(cropOf); if (!el) return;
      c.save(); c.fillStyle = 'rgba(8,12,14,0.62)'; c.fillRect(0, 0, w, hh); c.restore();
      const im = picImage(el.src);
      if (im) {
        // the whole photo, faint, past the box edges: what's being cropped away
        const f = picFit(im, el.w, el.h, el.zoom);
        c.save(); c.globalAlpha = 0.35;
        c.drawImage(im, el.x + (el.w - f.dw) / 2 + (el.px || 0), el.y + (el.h - f.dh) / 2 + (el.py || 0), f.dw, f.dh); c.restore();
      }
      drawPic(c, el);
      outlineMode(c, el, 'CROP PHOTO', k, false);
    } finally { exporting = false; }
  };
  function outlineMode(c, b, label, k, inset){
    c.save(); c.strokeStyle = '#ffc000'; c.lineWidth = 3 * k; c.setLineDash([10 * k, 6 * k]);
    const i = inset ? 2 * k : 0; c.strokeRect(b.x + i, b.y + i, b.w - i * 2, b.h - i * 2); c.setLineDash([]);
    const fs = 13 * k, px = 8 * k; c.font = '700 ' + fs + 'px system-ui, sans-serif';
    const tw = c.measureText(label).width, lx = b.x + b.w / 2 - tw / 2 - px, ly = inset ? b.y + 10 * k : Math.max(0, b.y - fs - px * 2);
    c.fillStyle = '#ffc000'; c.fillRect(lx, ly, tw + px * 2, fs + px * 1.2);
    c.fillStyle = '#1e1a0a'; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillText(label, lx + px, ly + fs + px * 0.2); c.restore();
  }
  // a text box gets a handle in the middle of each side: drag it to change the width, not the size
  const sideable = el => !!el && el.type === 'text' && !el.fit && !el.stack && !el.lock && (!el.rot);
  function sideHandles(el){
    const b = bbox(ctx, el), my = b.y + b.h / 2;
    return [{ side:'l', x: b.x, y: my }, { side:'r', x: b.x + b.w, y: my }];
  }
  function drawSides(c){
    const el = selEl(); if (!sideable(el)) return;
    const k = scale();
    c.save();
    for (const p of sideHandles(el)) {
      c.shadowColor = 'rgba(0,0,0,0.25)'; c.shadowBlur = 3 * k;
      c.fillStyle = '#ffffff'; c.strokeStyle = '#8b3dff'; c.lineWidth = 1.6 * k;
      c.beginPath(); c.roundRect(p.x - 4 * k, p.y - 11 * k, 8 * k, 22 * k, 4 * k); c.fill(); c.shadowColor = 'transparent'; c.stroke();
    }
    c.restore();
  }
  function sideAt(x, y){
    const el = selEl(); if (!sideable(el)) return null;
    const k = scale();
    for (const p of sideHandles(el)) if (Math.abs(x - p.x) <= 9 * k && Math.abs(y - p.y) <= 16 * k) return Object.assign({ el }, p);
    return null;
  }

  // ---------- pointer: crop drags, side drags ----------
  let drag2 = null;
  const inBox = (el, x, y) => { const b = bbox(ctx, el); return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; };
  const picAt = (x, y) => { for (let i = S.els.length - 1; i >= 0; i--) { const e = S.els[i]; if (isPic(e) && !e.lock && inBox(e, x, y)) return e; } return null; };
  function bgRoom(){
    if (!IMG.bg) return { mx: 0, my: 0 };
    const w = W(), hh = H(), iw = IMG.bg.naturalWidth || IMG.bg.width, ih = IMG.bg.naturalHeight || IMG.bg.height;
    const s = Math.max(w / iw, hh / ih) * (S.bg.zoom || 1);
    return { mx: Math.max(0, (iw * s - w) / 2), my: Math.max(0, (ih * s - hh) / 2) };
  }
  function clampBg(){ const r = bgRoom(); S.bg.ox = Math.max(-r.mx, Math.min(r.mx, S.bg.ox || 0)); S.bg.oy = Math.max(-r.my, Math.min(r.my, S.bg.oy || 0)); }
  cv.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const [x, y] = toDesign(e);
    if (cropOf) {
      const el = cropOf === 'bg' ? null : byId(cropOf);
      if (cropOf !== 'bg' && (!el || !inBox(el, x, y))) { setCrop(null); return; }
      e.preventDefault(); e.stopImmediatePropagation();
      pushUndo();
      drag2 = el ? { kind:'pic', el, sx:x, sy:y, px: el.px || 0, py: el.py || 0, id: e.pointerId } : { kind:'bg', sx:x, sy:y, ox: S.bg.ox || 0, oy: S.bg.oy || 0, id: e.pointerId };
      try { cv.setPointerCapture(e.pointerId); } catch {}
      cv.style.cursor = 'grabbing';
      return;
    }
    const sd = sideAt(x, y);
    if (sd) {
      e.preventDefault(); e.stopImmediatePropagation();
      pushUndo();
      drag2 = { kind:'side', el: sd.el, side: sd.side, sx:x, x0: sd.el.x, w0: sd.el.w, id: e.pointerId };
      try { cv.setPointerCapture(e.pointerId); } catch {}
    }
  }, true);
  cv.addEventListener('pointermove', e => {
    const [x, y] = toDesign(e);
    if (!drag2) {
      if (!cropOf) { if (sideAt(x, y)) cv.style.cursor = 'ew-resize'; else if (cv.style.cursor === 'ew-resize') cv.style.cursor = ''; }
      else if (cv.style.cursor !== 'grabbing') cv.style.cursor = 'move';
      return;
    }
    e.preventDefault(); e.stopImmediatePropagation();
    const dx = x - drag2.sx;
    if (drag2.kind === 'pic') { drag2.el.px = drag2.px + dx; drag2.el.py = drag2.py + (y - drag2.sy); clampPic(drag2.el); }
    else if (drag2.kind === 'bg') { S.bg.ox = drag2.ox + dx; S.bg.oy = drag2.oy + (y - drag2.sy); clampBg(); }
    else if (drag2.kind === 'side') {
      const el = drag2.el, min = Math.max(el.size * 1.2, 40);
      if (drag2.side === 'r') el.w = Math.max(min, drag2.w0 + dx);
      else { const nx = Math.min(drag2.x0 + drag2.w0 - min, drag2.x0 + dx); el.w = drag2.x0 + drag2.w0 - nx; el.x = nx; }
      try { syncInspectorValues(); } catch {}
    }
    render();
  }, true);
  const endDrag2 = e => {
    if (!drag2) return;
    e.stopImmediatePropagation();
    try { cv.releasePointerCapture(drag2.id); } catch {}
    drag2 = null; cv.style.cursor = cropOf ? 'move' : ''; render(); try { persist(); } catch {}
  };
  cv.addEventListener('pointerup', endDrag2, true);
  cv.addEventListener('pointercancel', endDrag2, true);
  // scroll over a photo box zooms its photo; in crop mode scrolling always zooms what's being cropped
  let wheelAt = 0;
  cv.addEventListener('wheel', e => {
    const [x, y] = toDesign(e);
    let target = null;
    if (cropOf === 'bg') target = 'bg';
    else if (cropOf) { const el = byId(cropOf); if (el && inBox(el, x, y)) target = el; }
    else { const hit = hitEl(x, y); if (isPic(hit)) target = hit; }
    if (!target) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (Date.now() - wheelAt > 600) pushUndo();
    wheelAt = Date.now();
    zoomBy(target, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
  }, { capture:true, passive:false });
  function zoomBy(target, f){
    if (target === 'bg') { S.bg.zoom = Math.max(1, Math.min(3, (S.bg.zoom || 1) * f)); clampBg(); const z = $('#zoom'); if (z) z.value = Math.round(S.bg.zoom * 100); }
    else { target.zoom = Math.max(1, Math.min(5, (target.zoom || 1) * f)); clampPic(target); if (S.sel !== target.id) { S.sel = target.id; renderInspector(); } }
    render();
  }
  cv.addEventListener('dblclick', e => {
    const [x, y] = toDesign(e);
    const p = picAt(x, y);
    if (p) { e.stopImmediatePropagation(); S.sel = p.id; setCrop(cropOf === p.id ? null : p.id); return; }
    if (!cropOf && !hitEl(x, y) && bgPhoto()) { e.stopImmediatePropagation(); setCrop('bg'); }
  }, true);
  document.addEventListener('keydown', e => {
    if (!cropOf || (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) return;
    const k = e.key;
    if (k === 'Escape' || k === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); setCrop(null); return; }
    const d = (e.shiftKey ? 10 : 2) * U(), mv = { ArrowLeft:[-d, 0], ArrowRight:[d, 0], ArrowUp:[0, -d], ArrowDown:[0, d] }[k];
    if (!mv) return;
    e.preventDefault(); e.stopImmediatePropagation(); step();
    if (cropOf === 'bg') { S.bg.ox = (S.bg.ox || 0) + mv[0]; S.bg.oy = (S.bg.oy || 0) + mv[1]; clampBg(); }
    else { const el = byId(cropOf); if (el) { el.px = (el.px || 0) + mv[0]; el.py = (el.py || 0) + mv[1]; clampPic(el); } }
    render();
  }, true);
  document.addEventListener('pointerdown', e => { if (cropOf && onEmptySpace(e)) setCrop(null); });
  function setCrop(v){
    cropOf = v;
    if (v === 'bg') S.sel = null;
    cv.style.cursor = v ? 'move' : '';
    renderInspector(); render();
  }

  // ---------- the bar under the canvas: background photo and photo boxes ----------
  const bar = h('div', { class:'photobar', id:'composeBar', hidden:true, role:'group', 'aria-label':'Photo cropping' });
  { const pb = $('#photoBar'), wr = $('#wrap'); if (pb) pb.after(bar); else if (wr) wr.after(bar); }
  let barKey = '', zoomIn = null, pct = null;
  const zoomOf = t => t === 'bg' ? (S.bg.zoom || 1) : (t.zoom || 1);
  function zoomSlider(t){
    const max = t === 'bg' ? 300 : 500;
    zoomIn = h('input', { type:'range', min:100, max, value: Math.round(zoomOf(t) * 100), 'aria-label':'Zoom the photo',
      oninput: e => { step(); const v = e.target.value / 100; if (t === 'bg') { S.bg.zoom = v; clampBg(); const z = $('#zoom'); if (z) z.value = e.target.value; } else { t.zoom = v; clampPic(t); } render(); } });
    pct = h('span', { class:'pct' }, Math.round(zoomOf(t) * 100) + '%');
    return [h('span', {}, 'Zoom'), zoomIn, pct];
  }
  function syncBar(){
    const el = selEl(), pic = isPic(el) ? el : null;
    const bgOn = !el && bgPhoto() && (!cropOf || cropOf === 'bg');
    const key = pic ? 'pic|' + pic.id + '|' + (cropOf === pic.id) : bgOn ? 'bg|' + (cropOf === 'bg') : '';
    if (key === barKey) {
      if (zoomIn && document.activeElement !== zoomIn) { const t = pic || 'bg'; zoomIn.value = Math.round(zoomOf(t) * 100); }
      if (pct) pct.textContent = Math.round(zoomOf(pic || 'bg') * 100) + '%';
      return;
    }
    barKey = key; bar.hidden = !key; zoomIn = pct = null;
    if (!key) { bar.replaceChildren(); return; }
    const sp = h('span', { class:'sp' });
    if (pic && cropOf === pic.id) {
      bar.replaceChildren(h('b', { class:'mode' }, 'Cropping the photo'), h('span', { class:'hint' }, 'Drag to move it · scroll or pinch to zoom'),
        ...zoomSlider(pic),
        btn('⇆ Flip', 'Flip left to right', () => { pushUndo(); pic.flip = !pic.flip; after(); }, { 'aria-pressed': String(!!pic.flip) }),
        btn('Reset', 'The whole photo, centred', () => { pushUndo(); pic.zoom = 1; pic.px = pic.py = 0; after(); }),
        btn('Done', 'Back to moving the box (Esc)', () => setCrop(null), { class:'btn sm primary' }));
    } else if (pic) {
      bar.replaceChildren(h('b', {}, 'Photo box'), h('span', { class:'hint' }, 'Drag to move · corners to resize'), sp,
        btn('Crop photo', 'Zoom and move the photo inside its box (or double-click it)', () => setCrop(pic.id), { class:'btn sm primary' }));
    } else if (cropOf === 'bg') {
      bar.replaceChildren(h('b', { class:'mode' }, 'Cropping the background'), h('span', { class:'hint' }, 'Drag anywhere to move it · scroll or pinch to zoom · the design stays put'),
        ...zoomSlider('bg'),
        btn('Re-center', 'Back to full size, centred', () => { pushUndo(); S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0; const z = $('#zoom'); if (z) z.value = 100; after(); }),
        btn('Done', 'Back to the design (Esc)', () => setCrop(null), { class:'btn sm primary' }));
    } else {
      bar.replaceChildren(h('b', {}, 'Background photo'), ...zoomSlider('bg'),
        btn('Re-center', 'Back to full size, centred', () => { pushUndo(); S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0; const z = $('#zoom'); if (z) z.value = 100; after(); }),
        btn('Crop photo', 'Move and zoom only the photo; the design stays put (or double-click an empty spot)', () => setCrop('bg'), { class:'btn sm primary' }));
    }
  }
  const _render = render;
  render = function(){ const r = _render.apply(this, arguments); syncBar(); return r; };

  // ---------- pieces that stay through a new layout ----------
  function fitPage(e){
    const w = W(), hh = H();
    if (!e.pg) { e.pg = [w, hh]; return; }
    const [pw, ph] = e.pg; if (pw === w && ph === hh) return;
    const sx = w / pw, sy = hh / ph, s = Math.min(sx, sy);
    const cx = (e.x + (e.w || 0) / 2) * sx, cy = (e.y + (e.h || 0) / 2) * sy;
    if (e.w) e.w *= s; if (e.h) e.h *= s; if (e.size) e.size *= s;
    if (e.px) e.px *= s; if (e.py) e.py *= s;
    e.x = cx - (e.w || 0) / 2; e.y = cy - (e.h || 0) / 2;
    e.pg = [w, hh];
  }
  if (has('layout')) {
    const _layout = layout;
    layout = function(){
      const kept = holdKeep || dropNext ? [] : (S.els || []).filter(e => e.keep);
      if (dropNext && S.els) S.els = S.els.filter(e => !e.keep);     // nor does the fades module keep them
      const r = _layout.apply(this, arguments);
      if (kept.length) {
        const ids = new Set(S.els.map(e => e.id));
        for (const e of kept) { if (ids.has(e.id)) continue; fitPage(e); S.els.push(e); }
      }
      if (!holdKeep && S.listGap != null) try { spaceList('', S.listGap * U()); } catch {}
      return r;
    };
  }
  // Clear, Generate and the calendar's options all start from a page without them
  const dropKept = () => { if (S.els) S.els = S.els.filter(e => !e.keep); S.listGap = null; cropOf = null; };
  if (STUDIO.blank) { const b = STUDIO.blank; STUDIO.blank = function(){ dropKept(); return b.apply(this, arguments); }; }
  if (STUDIO.buildOption) { const b = STUDIO.buildOption; STUDIO.buildOption = function(){ dropKept(); return b.apply(this, arguments); }; }
  // Generate saves its undo step first and then builds a new page. The studios that clear the page
  // themselves need nothing here; one that re-lays the old page drops them in that same moment, so a
  // Generate that fails, or is undone, still has them.
  document.addEventListener('click', e => {
    if (!(e.target.closest && e.target.closest('#genGo'))) return;
    dropNext = true; S.listGap = null; cropOf = null;
    setTimeout(() => { dropNext = false; }, 0);
  }, true);
  // a photo box keeps its photo in drafts; opening one fetches them
  if (has('openDraft')) {
    const _open = openDraft;
    openDraft = async function(){
      cropOf = null; S.listGap = null;
      const r = await _open.apply(this, arguments);
      const pics = (S.els || []).filter(e => isPic(e) && e.src);
      if (pics.length) { await Promise.all(pics.map(p => loadPic(p.src).catch(() => null))); render(); }
      return r;
    };
  }
  // a saved template keeps its photo boxes empty, like its other photo frames
  if (has('tplCapture')) {
    const _cap = tplCapture;
    tplCapture = function(){ const r = _cap.apply(this, arguments); ((r.state || {}).els || []).forEach(e => { if (isPic(e)) { e.src = ''; e.zoom = 1; e.px = e.py = 0; } }); return r; };
  }

  // ---------- space between list items ----------
  // A layout's list is items item-1, item-2… each with its number (num-N) and card (note-N), and
  // anything the card carries. Pieces added from another layout carry their own prefix.
  const LIST_RE = /^(.*?)(item|num|note)-(\d+)$/;
  const union = bs => { const x = Math.min(...bs.map(b => b.x)), y = Math.min(...bs.map(b => b.y)); return { x, y, w: Math.max(...bs.map(b => b.x + b.w)) - x, h: Math.max(...bs.map(b => b.y + b.h)) - y }; };
  const meets = (a, b, pad) => a.x - pad < b.x + b.w && b.x - pad < a.x + a.w && a.y - pad < b.y + b.h && b.y - pad < a.y + a.h;
  function listGroups(prefix){
    const by = {};
    for (const e of S.els) { const m = LIST_RE.exec(e.id || ''); if (m && m[1] === prefix) (by[m[3]] = by[m[3]] || []).push([m[2], e]); }
    const out = [];
    for (const n of Object.keys(by).sort((a, b) => a - b)) {
      const item = by[n].find(([k]) => k === 'item'); if (!item) continue;
      const ib = bbox(ctx, item[1]);
      const note = by[n].find(([k, e]) => k === 'note' && meets(bbox(ctx, e), ib, 0));
      const core = note ? union([ib, bbox(ctx, note[1])]) : ib;
      const pad = Math.min(core.w, core.h) * 0.5 + 8;
      const els = new Set([item[1]]);
      for (const [k, e] of by[n]) if (k !== 'item' && meets(bbox(ctx, e), core, pad)) els.add(e);
      for (const e of [...els]) (e.kids || []).forEach(id => { const kd = byId(id); if (kd) els.add(kd); });
      const list = [...els];
      out.push({ els: list, box: union(list.map(e => bbox(ctx, e))) });
    }
    return out.length >= 2 ? out : [];
  }
  function listAxis(gs){
    const a = gs[0].box, b = gs[1].box;
    return Math.abs((b.y + b.h / 2) - (a.y + a.h / 2)) >= Math.abs((b.x + b.w / 2) - (a.x + a.w / 2)) ? 'y' : 'x';
  }
  function listGap(gs){
    const ax = listAxis(gs), L = ax === 'y' ? 'h' : 'w';
    let sum = 0; for (let i = 1; i < gs.length; i++) sum += gs[i].box[ax] - (gs[i - 1].box[ax] + gs[i - 1].box[L]);
    return sum / (gs.length - 1);
  }
  function spaceList(prefix, gap){
    const gs = listGroups(prefix); if (!gs.length) return;
    const ax = listAxis(gs), L = ax === 'y' ? 'h' : 'w';
    gs.sort((a, b) => a.box[ax] - b.box[ax]);
    const last = gs[gs.length - 1].box, mid0 = (gs[0].box[ax] + last[ax] + last[L]) / 2;
    // laid out from the first item, then the whole list slides back so its middle stays put
    const at = [gs[0].box[ax]];
    for (let i = 1; i < gs.length; i++) at.push(at[i - 1] + gs[i - 1].box[L] + gap);
    const shift = mid0 - (at[0] + at[at.length - 1] + last[L]) / 2;
    gs.forEach((g, i) => { const d = at[i] + shift - g.box[ax]; if (d) g.els.forEach(e => { e[ax] += d; }); });
  }
  function listOf(el){
    if (!el) return null;
    const ids = [el.id, ...(el.kids || [])];
    for (const id of ids) { const m = LIST_RE.exec(id || ''); if (m && listGroups(m[1]).length) return m[1]; }
    // a piece that carries list items (a card) or sits in one
    const holder = S.els.find(e => (e.kids || []).includes(el.id)); if (holder) { const m = LIST_RE.exec(holder.id || ''); if (m && listGroups(m[1]).length) return m[1]; }
    return null;
  }

  // ---------- fonts the studio can draw ----------
  function fontChoices(){
    const probe = { italic:false, weight:400, size:10 };
    const keys = [''].concat(typeof FONT_STACKS !== 'undefined' ? Object.keys(FONT_STACKS) : ['sans']);
    const seen = new Map();
    for (const k of keys) {
      let s; try { s = fontStr(Object.assign({}, probe, { font: k || undefined })); } catch { continue; }
      const fam = s.replace(/^.*?\d+px\s*/, ''); if (seen.has(fam)) continue;
      const name = (fam.match(/^"([^"]+)"/) || fam.match(/^([^,]+)/) || [, k || 'Default'])[1].trim();
      seen.set(fam, [k, name]);
    }
    return [...seen.values()];
  }

  // ---------- inspector additions ----------
  const rowOf = (label, ...c) => h('div', { class:'row' }, h('label', {}, label), ...c);
  const slider = (min, max, value, on, aria) => h('input', { type:'range', min, max, value: Math.round(value), 'aria-label': aria, oninput: e => { step(); on(+e.target.value); render(); } });
  function colourRow(label, get, set){
    const wrap = h('div', { class:'swatches' });
    const cur = String(get() || '').toLowerCase();
    for (const [hex, name] of (typeof COLORS !== 'undefined' ? COLORS : []).concat([['#000000', 'Black']]).filter((c, i, a) => a.findIndex(x => x[0].toLowerCase() === c[0].toLowerCase()) === i))
      wrap.append(h('button', { class:'sw', type:'button', title:name, style:'background:' + hex, 'aria-pressed': String(cur === hex.toLowerCase()), onclick: () => { pushUndo(); set(hex); after(); } }));
    if (has('colourButton')) wrap.append(colourButton(get, v => { step(); set(v); render(); }, (v, changed) => { if (changed) renderInspector(); }));
    return rowOf(label, wrap);
  }
  let fileIn = null;
  function uploadInto(pic){
    if (!fileIn) { fileIn = h('input', { type:'file', accept:'image/*', hidden:true }); document.body.append(fileIn); }
    fileIn.onchange = async () => {
      const f = fileIn.files[0]; fileIn.value = ''; if (!f) return;
      try {
        const { img } = await loadImageFile(f);
        const data = shrinkForStorage(img);
        const im = new Image(); im.src = data; await im.decode().catch(() => null); PICS[data] = im;
        pushUndo(); pic.src = data; delete pic.libId; pic.zoom = 1; pic.px = pic.py = 0; S.sel = pic.id; after();
        toast('Photo added. Double-click it to crop.');
      } catch { toast('That file isn’t an image'); }
    };
    fileIn.click();
  }
  function bgSrc(){ const s = IMG.src; return bgPhoto() && s ? (s.data || s.url || '') : ''; }
  const _insp = renderInspector;
  renderInspector = function(){
    const r = _insp.apply(this, arguments);
    const box = $('#inspector'), el = selEl();
    if (cropOf && cropOf !== 'bg' && (!el || el.id !== cropOf)) cropOf = null;
    if (cropOf === 'bg' && el) cropOf = null;
    if (!box || !el) { syncBar(); return r; }
    if (isPic(el)) {
      const top = h('div', {},
        h('p', { class:'hint', style:'margin:0 0 8px' }, 'A photo box. Click a photo in the library or results to put it here, or upload one. Double-click to crop it.'),
        h('div', { class:'cmp-grid' },
          btn('Crop photo', 'Zoom and move the photo inside the box', () => setCrop(el.id), { class:'btn sm primary' }),
          btn('Upload photo…', 'Use a photo from this computer', () => uploadInto(el)),
          bgSrc() ? btn('Use the background photo', 'Put the full-page photo in this box', async () => { const s = bgSrc(); try { await loadPic(s); } catch {} pushUndo(); el.src = s; el.zoom = 1; el.px = el.py = 0; after(); }) : null),
        rowOf('Frame', (() => { const s = h('div', { class:'seg' }); for (const [v, l] of [['none', 'None'], ['round', 'Rounded'], ['border', 'White border']]) s.append(h('button', { type:'button', 'aria-pressed': String((el.frame || 'none') === v), onclick: () => { pushUndo(); el.frame = v; after(); } }, l)); return s; })()));
      box.prepend(top);
    }
    if (el.type === 'text') {
      const sec = h('div', {}, h('div', { class:'cmp-sub' }, 'Text box'));
      const fonts = fontChoices();
      const ownFont = [...box.querySelectorAll('.row > label')].some(l => /^(Font|Typeface)$/i.test(l.textContent.trim()));
      if (fonts.length > 1 && !ownFont) {
        const sel = h('select', { 'aria-label':'Font', onchange: e => { pushUndo(); el.font = e.target.value || undefined; after(); } });
        for (const [k, name] of fonts) sel.append(h('option', { value: k, selected: (el.font || '') === k }, name));
        sec.append(rowOf('Font', sel));
      }
      const bx = el.box || {};
      sec.append(h('label', { class:'row', style:'cursor:pointer' }, h('input', { type:'checkbox', checked: !!bx.on, style:'flex:0 0 auto;accent-color:var(--accent)',
        onchange: e => { pushUndo(); el.box = Object.assign({ fill: el.color && el.color.toLowerCase() === '#ffffff' ? '#000000' : '#ffffff', alpha: 0.85, pad: 0.4, radius: 0.3 }, el.box || {}, { on: e.target.checked }); after(); } }),
        h('span', {}, 'Color box behind the words')));
      if (bx.on) {
        sec.append(colourRow('Box color', () => el.box.fill, v => { el.box.fill = v; }));
        sec.append(rowOf('Opacity', slider(10, 100, (bx.alpha == null ? 0.9 : bx.alpha) * 100, v => { el.box.alpha = v / 100; }, 'Box opacity')));
        sec.append(rowOf('Padding', slider(0, 150, (bx.pad == null ? 0.4 : bx.pad) * 100, v => { el.box.pad = v / 100; }, 'Box padding')));
        sec.append(rowOf('Corners', slider(0, 100, (bx.radius == null ? 0.3 : bx.radius) * 100, v => { el.box.radius = v / 100; }, 'Box corner roundness')));
      }
      const lp = listOf(el);
      if (lp != null) {
        const gs = listGroups(lp), axisLen = listAxis(gs) === 'y' ? H() : W();
        const cur = Math.round(listGap(gs));
        sec.append(rowOf('Item spacing', slider(0, Math.round(axisLen * 0.2), Math.max(0, cur), v => { spaceList(lp, v); if (lp === '') S.listGap = v / U(); }, 'Space between list items')));
      } else if (!el.fit && !el.stack) {
        if (String(el.text || '').includes('\n') || el.bullets)
          sec.append(rowOf('Item spacing', slider(0, 200, (el.pgap || 0) * 100, v => { el.pgap = v / 100; }, 'Space between items (lines)')));
        sec.append(h('label', { class:'row', style:'cursor:pointer' }, h('input', { type:'checkbox', checked: !!el.bullets, style:'flex:0 0 auto;accent-color:var(--accent)',
          onchange: e => { pushUndo(); el.bullets = e.target.checked; if (el.bullets && el.pgap == null) el.pgap = 0.3; after(); } }), h('span', {}, 'Bullet points (one item per line)')));
      }
      if (sideable(el)) sec.append(h('p', { class:'hint', style:'margin-top:4px' }, 'Drag a side handle to change the width; a corner to change the size.'));
      // after the type controls, before the layer buttons
      const grid = [...box.querySelectorAll('.ed-grid')].pop();
      if (grid) grid.before(sec); else box.append(sec);
    } else {
      // a card, a note or anything else that holds list items gets the spacing too
      const lp = listOf(el);
      if (lp != null) {
        const gs = listGroups(lp), axisLen = listAxis(gs) === 'y' ? H() : W();
        const row = rowOf('Item spacing', slider(0, Math.round(axisLen * 0.2), Math.max(0, Math.round(listGap(gs))), v => { spaceList(lp, v); if (lp === '') S.listGap = v / U(); }, 'Space between list items'));
        const grid = [...box.querySelectorAll('.ed-grid')].pop();
        if (grid) grid.before(row); else box.append(row);
      }
    }
    syncBar();
    return r;
  };

  // ---------- a library photo or search result goes into the selected photo box ----------
  if (has('usePhoto')) {
    const _use = usePhoto;
    usePhoto = async function(p){
      const el = selEl();
      const pic = isPic(el) ? el : el && el.type === 'text' ? S.els.find(e => isPic(e) && (e.kids || []).includes(el.id)) : null;
      if (!pic || !p) return _use.apply(this, arguments);
      const src = p.url || (p.src && (p.src.large2x || p.src.large)) || p.data;
      try {
        if (typeof libImage === 'function' && !/^https?:/i.test(src)) { const im = await libImage(src); PICS[src] = im; } else await loadPic(src);
        pushUndo(); pic.src = src; pic.libId = p.id; pic.zoom = 1; pic.px = pic.py = 0; S.sel = pic.id; after();
        try { renderResults(); } catch {}
      } catch { toast('Couldn’t load that photo'); }
    };
  }

  // ---------- adding: a text box, before and after, pieces of other layouts ----------
  function ink(){
    if (bgPhoto()) return ['#ffffff', true];
    return [typeof DEEP !== 'undefined' ? DEEP : '#1e2622', false];
  }
  function addTextBox(){
    pushUndo();
    const [color, shadow] = ink(), u = U();
    const el = text(uid('tbox'), 'Your text here', { x: W() * 0.2, y: H() * 0.42, w: W() * 0.6, size: 56 * u, weight: 600, italic: false, align:'center', lh: 1.2, color, shadow, keep: true, free: true });
    el.pg = [W(), H()];
    S.els.push(el); S.sel = el.id; cropOf = null; renderInspector(); render();
    setTimeout(() => { const t = $('#insp-text'); if (t) { t.focus(); t.select(); } }, 0);
    try { hideWelcome(); } catch {}
  }
  function pickPair(){
    const lib = typeof LIB !== 'undefined' && Array.isArray(LIB) ? LIB.filter(p => p && p.url && !(p.tags || []).includes('weak')) : [];
    const befores = lib.filter(p => p.stage === 'before').sort(() => Math.random() - 0.5);
    for (const b of befores) { const a = lib.find(p => p.project && p.project === b.project && p.stage === 'after'); if (a) return [b, a]; }
    return [null, null];
  }
  async function addBeforeAfter(){
    const w = W(), hh = H(), u = U(), wide = w > hh;
    const m = w * 0.06, g = w * 0.02, bw = (w - m * 2 - g) / 2, bh = Math.min(hh * (wide ? 0.74 : 0.62), bw * 1.3), y = (hh - bh) / 2;
    const [pb, pa] = pickPair();
    await Promise.all([pb, pa].filter(Boolean).map(p => (typeof libImage === 'function' ? libImage(p.url).then(im => { PICS[p.url] = im; }) : loadPic(p.url)).catch(() => null)));
    pushUndo();
    const tag = uid('ba'), made = [];
    [['Before', pb, m], ['After', pa, m + bw + g]].forEach(([word, p, x], i) => {
      const lid = tag + '-label' + i, fs = 40 * u;
      const lab = text(lid, word, { x: x + bw * 0.2, y: y + bh - fs * 1.2 - bh * 0.06, w: bw * 0.6, size: fs, weight: 700, italic: false, align:'center', lh: 1.2, upper: true, ls: 0, color:'#ffffff', shadow: false, keep: true, free: true,
        box: { on: true, fill: i ? (typeof COLORS !== 'undefined' && COLORS[0] ? COLORS[0][0] : '#000000') : '#000000', alpha: 0.72, pad: 0.45, radius: 0.5 } });
      if (lab.box.fill.toLowerCase() === '#ffffff') lab.box.fill = '#000000';
      const pic = { id: tag + '-photo' + i, type:'pic', src: p ? p.url : '', libId: p ? p.id : undefined, x, y, w: bw, h: bh, zoom: 1, px: 0, py: 0, frame:'none', keep: true, kids: [lid] };
      pic.pg = lab.pg = [w, hh];
      made.push(pic, lab);
    });
    S.els.push(...made.filter(e => e.type === 'pic'), ...made.filter(e => e.type === 'text'));
    S.sel = made[0].id; cropOf = null; after();
    try { hideWelcome(); } catch {}
    toast(pb ? 'Before and after added. Double-click a photo to crop it.' : 'Before and after added. Select a box, then click a photo for it.');
  }

  // pieces of another layout, built off the page and put back exactly as they were
  const NAMES = { text:'Text', note:'Card', shape:'Shape', sticker:'Sticker', box:'Box', fade:'Fade', rule:'Line', pic:'Photo box' };
  function layoutsList(){
    const out = [], seen = new Set();
    document.querySelectorAll('#tiles .tile[data-t]').forEach(b => { const t = b.dataset.t; if (!seen.has(t)) { seen.add(t); out.push([t, (b.textContent || t).trim()]); } });
    if (typeof DESIGNS !== 'undefined' && DESIGNS) for (const [id, d] of Object.entries(DESIGNS)) if (!seen.has(id)) { seen.add(id); out.push([id, (d && (d.name || d.label)) || id]); }
    return out;
  }
  function buildOther(t, style){
    const els0 = S.els, sel0 = S.sel, keep = JSON.stringify(Object.assign({}, S, { els: [], sel: null }));
    const img = { bg: IMG.bg, src: IMG.src };
    let frame0; try { frame0 = FRAME; } catch {}
    holdKeep = true;
    let built = [];
    try {
      if (S.bg && S.bg.tpl) delete S.bg.tpl;
      S.els = []; S.sel = null; S.template = t; if (style) S.style = style;
      if (typeof DESIGNS !== 'undefined' && DESIGNS && DESIGNS[t] && has('buildDesign')) built = buildDesign(DESIGNS[t]);
      else { try { templateDefaults(); } catch {} layout(); built = S.els; }
    } catch (err) { console.warn('Couldn’t build that layout', err); }
    finally {
      const o = JSON.parse(keep), bg0 = o.bg;
      for (const k of Object.keys(S)) if (!(k in o)) delete S[k];
      delete o.bg; Object.assign(S, o);
      for (const k of Object.keys(S.bg)) if (!(k in bg0)) delete S.bg[k];
      Object.assign(S.bg, bg0);
      S.els = els0; S.sel = sel0; IMG.bg = img.bg; IMG.src = img.src;
      try { FRAME = frame0; } catch {}
      holdKeep = false;
    }
    // each piece with what it carries, leaving out the frame, logos and photos (Branding and the library have those)
    const usable = built.filter(e => !['wave', 'logo', 'image'].includes(e.type) && !(e.type === 'shape' && e.kind === 'slot'));
    const carried = new Set(); usable.forEach(e => (e.kids || []).forEach(id => carried.add(id)));
    const groups = [];
    for (const e of usable) {
      if (carried.has(e.id)) continue;
      const g = [e, ...(e.kids || []).map(id => usable.find(x => x.id === id)).filter(Boolean)];
      if (g.some(x => x.type === 'text' && !String(x.text || '').trim()) && g.every(x => x.type === 'text')) continue;
      groups.push(g);
    }
    // a list comes as one piece too
    const lists = {};
    groups.forEach(g => { const m = LIST_RE.exec(g[0].id || ''); if (m) (lists[m[1]] = lists[m[1]] || []).push(g); });
    const out = groups.filter(g => !LIST_RE.test(g[0].id || ''));
    for (const gs of Object.values(lists)) out.push(gs.length > 1 ? Object.assign(gs.flat(), { isList: true }) : gs[0]);
    return out;
  }
  function pieceName(g){
    if (g.isList) return 'List';
    const t = g.find(x => x.type === 'text' && String(x.text || '').trim());
    const kind = NAMES[g[0].type] || g[0].type;
    return t ? (g[0].type === 'text' ? '' : kind + ': ') + String(t.text).replace(/\s+/g, ' ').slice(0, 28) : kind;
  }
  const DRAW = { text:'drawText', note:'drawNote', shape:'drawShape', sticker:'drawSticker', box:'drawBox', fade:'drawPiece', rule:'drawPiece', pic:'drawPic' };
  function drawGroup(c, g){
    for (const e of g) { const fn = DRAW[e.type]; if (fn && has(fn)) try { eval(fn)(c, e); } catch {} }
  }
  function pieceThumb(g){
    const tw = 150, s = tw / W(), cvs = h('canvas', { width: tw, height: Math.round(H() * s) });
    const c = cvs.getContext('2d'); c.scale(s, s);
    try { drawBackground(c, W(), H()); } catch { c.fillStyle = '#cfd4cf'; c.fillRect(0, 0, W(), H()); }
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 0, W(), H());
    drawGroup(c, g);
    return cvs;
  }
  function addPieces(g){
    pushUndo();
    const pre = uid('x') + '-', map = {};
    const copy = JSON.parse(JSON.stringify(g));
    copy.forEach(e => { map[e.id] = pre + e.id; });
    copy.forEach(e => { e.id = map[e.id]; });
    const stacks = {};
    for (const e of copy) {
      e.keep = true; e.pg = [W(), H()];
      delete e.lock; delete e.auto; delete e.role;
      if (e.kids) e.kids = e.kids.map(id => map[id] || id).filter(id => copy.some(x => x.id === id));
      if (e.stack && e.stack.id) { stacks[e.stack.id] = stacks[e.stack.id] || uid('st'); e.stack = Object.assign({}, e.stack, { id: stacks[e.stack.id] }); }
    }
    // cards and fades go under what's already there is up to the person: they arrive on top, selected
    S.els.push(...copy);
    S.sel = copy[0].id; cropOf = null; after();
    toast('Added. Drag it into place; it stays when the layout changes.');
  }
  function otherDialog(){
    const list = layoutsList();
    if (!list.length) { toast('This studio has no other layouts to take pieces from'); return; }
    const scrim = h('div', { class:'cmp-scrim' }), close = () => scrim.remove();
    const pick = h('select', { 'aria-label':'Layout' });
    for (const [t, name] of list) pick.append(h('option', { value: t, selected: t === S.template }, name));
    const styles = Array.isArray(STUDIO.styles) && STUDIO.styles.length > 1 ? STUDIO.styles : null;
    const look = styles ? h('select', { 'aria-label':'Look' }) : null;
    const named = ((window.BI_CLIENTS || []).find(c => c.slug === STUDIO.slug) || {}).styles || [];
    if (look) for (const st of styles) {
      const id = typeof st === 'string' ? st : st.id || st.key;
      const nm = (named.find(x => x.id === id) || {}).label || (typeof st === 'string' ? st.charAt(0).toUpperCase() + st.slice(1) : st.name || st.label || id);
      look.append(h('option', { value: id, selected: id === (S.style || 'classic') }, nm + ' look'));
    }
    const grid = h('div', { class:'cmp-pieces' }), note = h('p', { class:'hint' });
    const fill = () => {
      const groups = buildOther(pick.value, look && look.value);
      grid.replaceChildren(...groups.map(g => {
        const b = h('button', { class:'cmp-piece', type:'button', title:'Add this to the graphic', onclick: () => { close(); addPieces(g); } }, pieceThumb(g), h('b', {}, pieceName(g)));
        return b;
      }));
      note.textContent = groups.length ? 'Click a piece to add it to this graphic. It keeps its look, and you can move, resize and restyle it.' : 'That layout has no pieces to borrow apart from its photos and frame.';
    };
    pick.onchange = fill; if (look) look.onchange = fill;
    scrim.append(h('div', { class:'cmp-dlg', role:'dialog', 'aria-label':'Add from another layout' },
      h('h3', {}, 'Add from another layout'),
      h('p', { class:'hint' }, 'Mix pieces from different layouts in one graphic: pick a layout, then click any of its pieces.'),
      h('div', { class:'cmp-row' }, pick, look), note, grid,
      h('div', { class:'cmp-foot' }, h('button', { class:'btn sm', type:'button', onclick: close }, 'Close'))));
    scrim.addEventListener('pointerdown', e => { if (e.target === scrim) close(); });
    scrim.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });
    document.body.append(scrim);
    fill(); setTimeout(() => pick.focus(), 0);
  }

  // ---------- the buttons ----------
  function placeButtons(){
    const add = $('#addText'); if (!add || $('#cmpAdd')) return;
    add.title = 'A text box you can place, size and style any way you like';
    add.addEventListener('click', e => { e.stopImmediatePropagation(); addTextBox(); }, true);
    const inTools = !!add.closest('.toolbar');
    const mk = (label, title, fn) => { const b = btn(label, title, () => { try { hideWelcome(); } catch {} fn(); }); if (!inTools) b.style.width = '100%'; return b; };
    const group = h('div', { class:'cmp-add', id:'cmpAdd' },
      mk('+ Before and after', 'Two photos side by side, each cropped on its own, with labels you can edit', addBeforeAfter),
      mk('+ From another layout', 'Add a headline, card, list or other piece from a different layout', otherDialog));
    add.after(group);
  }
  // the panels are rearranged once the studio is ready, so the buttons go in after that
  const ready = () => setTimeout(placeButtons, 0);
  if (window.__studioReady) ready(); else window.addEventListener('studio-ready', ready, { once:true });

  syncBar();
})();
