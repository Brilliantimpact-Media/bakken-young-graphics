// ---------- knowing what you're editing (shared) ----------
// Canva-style clarity for someone who has never used the editor, from the team's review of nine
// ideas in November 2026 (all kept):
//   1. clicking empty page selects the Background, with its own settings in the right panel
//   2. pieces outline and name themselves as the mouse passes over (the footer logo is its own piece)
//   3. an empty photo frame says "+ Add a photo"; clicking it opens the photos for that frame
//   4. the right panel is titled with what's selected, says what you can do, and hides what doesn't apply
//   5. library photos drag onto the graphic: a frame lights up to take one, anywhere else asks
//      background or framed photo
//   6. a selected photo has "Adjust photo" on it (zoom and move it inside its frame), then Done
//   7. the selection outline follows the piece's shape (the torn edge, a circle, rounded corners)
//   8. the left panel splits into Layouts, Photos, Elements, Text and Background
//   9. a three-tip tour the first time someone opens the editor
// Nothing here is drawn into downloads. The torn-page and photo-library parts only switch on in
// studios that have them (Spring Forth's family); everything else works in every studio.
// a click on the page around the graphic, not on anything in it
const onEmptySpace = e => e.button === 0 && e.clientX < document.documentElement.clientWidth
  && !!(e.target.matches && e.target.matches('.canvas-wrap, .stage, .stage-hint, .app, body, html'));
(() => {
  const ACC = '#7c5cff';                 // selection purple, apart from every client's brand colours
  const has = name => { try { return typeof eval(name) !== 'undefined'; } catch { return false; } };
  const HAS_TORN = has('TORN') && has('tornPhotoBox');
  const HAS_LIB = has('LIB') && has('usePhoto') && has('addPhoto');
  const CLIENT = has('CLIENT_EDIT') && CLIENT_EDIT;

  const css = document.createElement('style');
  css.textContent = `
#clAdjust{position:fixed;z-index:8600;display:none;gap:6px;align-items:center;background:#111;color:#fff;border-radius:999px;padding:5px 6px 5px 12px;box-shadow:0 6px 20px rgba(0,0,0,.35);font-size:12px}
#clAdjust button{border:0;border-radius:999px;padding:6px 12px;background:${ACC};color:#fff;font:inherit;font-weight:600;cursor:pointer}
#clChoose{position:fixed;z-index:9100;background:var(--panel,#16181c);border:1px solid ${ACC};border-radius:12px;padding:12px;box-shadow:0 18px 50px rgba(0,0,0,.5);width:260px;font-size:13px}
#clChoose p{margin:0 0 8px;line-height:1.4}
#clChoose button{display:block;width:100%;margin-top:6px}
.cl-ctx{font-size:12px;color:var(--muted,#aaa);margin:-2px 0 10px;line-height:1.4}
.cl-flash{outline:3px solid ${ACC};outline-offset:3px;border-radius:8px}
#clTour{position:fixed;inset:0;z-index:99999;pointer-events:none}
#clTour .hole{position:fixed;border-radius:12px;box-shadow:0 0 0 9999px rgba(0,0,0,.55);border:2px solid ${ACC};transition:all .25s}
#clTour .tip{position:fixed;width:300px;background:#fff;color:#111;border-radius:12px;padding:14px;pointer-events:auto;box-shadow:0 18px 40px rgba(0,0,0,.4);font-size:14px;line-height:1.45}
#clTour .tip b{display:block;font-size:15px;margin-bottom:4px}
#clTour .tip .row2{display:flex;gap:6px;margin-top:10px;align-items:center}
#clTour .tip .row2 span{flex:1;color:#777;font-size:12px}
#clTour .tip button{border:1px solid #ccc;background:#fff;border-radius:8px;padding:6px 12px;cursor:pointer;font:inherit}
#clTour .tip button.go{background:${ACC};border-color:${ACC};color:#fff}
.cl-left-tabs{display:flex;gap:3px;flex-wrap:wrap;height:auto !important}
.cl-left-tabs button{flex:1 0 30%;min-width:0;padding:7px 4px !important;font-size:12px !important;white-space:nowrap}`;
  document.head.append(css);

  // ---------- what a piece is called, and what you can do with it ----------
  function nameOf(el){
    if (!el) return 'Background';
    if (el.type === 'image') return el.style === 'torn' ? 'Photo in torn frame' : el.cell != null ? 'Collage photo' : 'Photo';
    if (el.type === 'text') return el.id === 'headline' ? 'Headline' : el.id === 'sub' ? 'Subheading' : el.id === 'kicker' ? 'Label' : /^chip/.test(el.id) ? 'Detail' : 'Text';
    if (el.type === 'wave') return el.part === 'bottom' ? 'Footer' : el.part === 'top' ? 'Header' : 'Side border';
    if (el.type === 'fade' || el.type === 'rule') return pieceName(el);
    return { sticker:'Sticker', logo:'Logo', note:'Note card', shape:'Card', tape:'Tape', box:'Box' }[el.type] || 'Piece';
  }
  function whatYouCanDo(el){
    if (!el) return 'The page behind everything. Pick a paper or colour, or put a photo behind it all.';
    if (el.type === 'image') return 'Drag to move it. Use “Adjust photo” to zoom or move the picture inside the frame, or Replace photo to swap it.';
    if (el.type === 'text') return 'Type in the box below to change the words. Drag on the graphic to move them.';
    if (el.type === 'wave') return 'The border along the edge. Swap its style under Elements → Borders, or delete it.';
    if (el.type === 'logo') return 'Drag to move, corners to resize. Click a logo under Elements → Logos to swap it.';
    if (el.type === 'fade') return 'A soft fade from the edge or corner. Pick its colour and how see-through it is, and drag the white handle on the graphic to set how far it reaches.';
    if (el.type === 'rule') return 'A line along the edge. Drag it to move it in from the edge.';
    if (el.type === 'sticker') return 'Drag to move, corners to resize, the round handle to tilt.';
    return 'Drag to move, corners to resize.';
  }

  // ---------- geometry ----------
  const k = () => W() / cv.getBoundingClientRect().width;
  const inBox = (x, y, b) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  const tornPhoto = () => { const p = byId('photo'); return p && p.style === 'torn' ? p : null; };
  // the frame on this layout that's waiting for a photo, if any
  function emptyFrame(){
    // a words-first studio's headline page has no photo frame to fill
    if (!HAS_LIB || STUDIO.wordsFirst) return null;
    const w = W(), h = H(), pw = w*0.42, ph = h*0.06;
    if (HAS_TORN && S.template === 'scene' && !tornPhoto()) {
      return { kind:'tear', box:tornPhotoBox(w, h), pill:{ x:(w - pw)/2, y:(TORN.hills + 0.06)*h, w:pw, h:ph } };
    }
    if (S.template === 'headline' && !byId('photo') && S.bg.kind !== 'photo') {
      const texts = S.els.filter(e => e.type === 'text');
      const tb = texts.length ? Math.max(...texts.map(t => { const b = bbox(ctx, t); return b.y + b.h; })) : h*0.14;
      const top = tb + h*0.035, bottom = h*(S.wave === 'none' ? 0.92 : 0.80), avail = Math.max(h*0.22, bottom - top);
      const fw = Math.min(w*0.74, avail/0.75), fh = fw*0.75;
      const box = { x:(w - fw)/2, y:top + (avail - fh)/2, w:fw, h:fh };
      return { kind:'box', box, pill:{ x:(w - pw)/2, y:box.y + (fh - ph)/2, w:pw, h:ph } };
    }
    return null;
  }
  // a ring tracing the torn page's edge, made from the art's own outline
  const ringCache = {};
  function tornRing(color, t){
    if (!HAS_TORN || !IMG.tex || !IMG.tex.torn) return null;
    const w = W(), h = H(), key = [w, h, color, Math.round(t)].join();
    if (ringCache[key]) return ringCache[key];
    const art = IMG.tex.torn, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const y0 = -TORN.lift*h;
    for (let a = 0; a < 16; a++) g.drawImage(art, Math.cos(a/16*Math.PI*2)*t, y0 + Math.sin(a/16*Math.PI*2)*t, w, h);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out'; g.drawImage(art, 0, y0, w, h);
    return ringCache[key] = c;
  }
  function pill(c, x, y, text){
    const s = k(), fs = 12*s, padX = 8*s, ph = 22*s;
    c.save(); c.font = `600 ${fs}px Geist, system-ui, sans-serif`; c.textBaseline = 'middle';
    const pw = c.measureText(text).width + padX*2;
    const px = Math.max(2*s, Math.min(W() - pw - 2*s, x)), py = Math.max(2*s, Math.min(H() - ph - 2*s, y));
    c.fillStyle = ACC; c.beginPath(); c.roundRect(px, py, pw, ph, ph/2); c.fill();
    c.fillStyle = '#fff'; c.fillText(text, px + padX, py + ph/2 + s*0.5);
    c.restore();
  }
  function outlineBox(c, b, dashed, width){
    const s = k(); c.save(); c.strokeStyle = ACC; c.lineWidth = (width || 2)*s;
    if (dashed) c.setLineDash([7*s, 5*s]); c.strokeRect(b.x, b.y, b.w, b.h); c.restore();
  }
  function shapeOutline(c, el, width){
    const s = k(), b = bbox(ctx, el);
    if (el.type === 'image' && el.style === 'torn') { const r = tornRing(ACC, (width || 3)*s); if (r) { c.drawImage(r, 0, 0); return; } }
    c.save(); c.strokeStyle = ACC; c.lineWidth = (width || 2)*s; c.beginPath();
    if (el.type === 'image' && el.style === 'circle') c.ellipse(b.x + b.w/2, b.y + b.h/2, b.w/2 + 3*s, b.h/2 + 3*s, 0, 0, Math.PI*2);
    else if (el.type === 'image' && (el.style === 'rounded' || el.style === 'round')) c.roundRect(b.x - 3*s, b.y - 3*s, b.w + 6*s, b.h + 6*s, Math.min(b.w, b.h)*0.045 + 3*s);
    else c.rect(b.x, b.y, b.w, b.h);
    c.stroke(); c.restore();
  }
  const shaped = el => el && el.type === 'image' && ['torn', 'circle', 'rounded', 'round'].includes(el.style);

  // ---------- the footer's logo is its own piece, on every layout ----------
  // (generated graphics already split it out; a layout picked by hand kept it inside the footer art)
  if (has('separateLogo') && has('layout')) {
    const _layout = layout;
    layout = function(){ const r = _layout.apply(this, arguments); try { separateLogo(); } catch {} return r; };
  }

  // ---------- drawing over the graphic (never in downloads) ----------
  let hoverId = null, bgSel = false, dropAt = null;
  const _scene = drawScene;
  drawScene = function(c, w, hh, forExport){
    if (forExport) return _scene(c, w, hh, forExport);
    const sel = byId(S.sel), own = shaped(sel);
    if (own) { const keep = S.sel; S.sel = null; try { _scene(c, w, hh, forExport); } finally { S.sel = keep; } }
    else _scene(c, w, hh, forExport);
    const s = k();
    const ef = emptyFrame();
    if (ef) {
      c.save();
      if (ef.kind === 'tear') { const r = tornRing(ACC, 3*s); if (r) c.drawImage(r, 0, 0); }
      else { c.fillStyle = 'rgba(124,92,255,0.08)'; c.fillRect(ef.box.x, ef.box.y, ef.box.w, ef.box.h); outlineBox(c, ef.box, true, 2.5); }
      const p = ef.pill; c.fillStyle = ACC; c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 10*s;
      c.beginPath(); c.roundRect(p.x, p.y, p.w, p.h, p.h/2); c.fill(); c.shadowColor = 'transparent';
      c.fillStyle = '#fff'; c.font = `600 ${p.h*0.42}px Geist, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('+  Add a photo', p.x + p.w/2, p.y + p.h/2 + 1);
      c.restore();
    }
    if (own) {
      shapeOutline(c, sel, 3);
      const b = bbox(ctx, sel);
      if (sel.style !== 'torn') { c.save(); c.fillStyle = '#fff'; c.strokeStyle = ACC; c.lineWidth = 1.5*s;
        for (const [hx, hy] of corners(b)) { c.beginPath(); c.arc(hx, hy, 6*s, 0, Math.PI*2); c.fill(); c.stroke(); } c.restore(); }
      pill(c, b.x + 8*s, b.y + 8*s, nameOf(sel));
    }
    if (bgSel && !S.sel) { outlineBox(c, { x:3*s, y:3*s, w:w - 6*s, h:hh - 6*s }, false, 4); pill(c, 10*s, 10*s, 'Background'); }
    if (!drag && hoverId != null && hoverId !== S.sel && !(hoverId === 'bg' && bgSel)) {
      if (hoverId === 'bg') { outlineBox(c, { x:2*s, y:2*s, w:w - 4*s, h:hh - 4*s }, true, 2); pill(c, 10*s, 10*s, 'Background · click to edit'); }
      else { const el = byId(hoverId); if (el) { shapeOutline(c, el, 2); const b = bbox(ctx, el); pill(c, b.x, b.y - 26*s, nameOf(el)); } }
    }
    if (dropAt) {
      if (dropAt.kind === 'page') { c.save(); c.fillStyle = 'rgba(124,92,255,0.10)'; c.fillRect(0, 0, w, hh); c.restore(); outlineBox(c, { x:3*s, y:3*s, w:w - 6*s, h:hh - 6*s }, true, 4); pill(c, 10*s, 10*s, 'Drop here: background or framed photo?'); }
      else {
        const b = dropAt.box;
        if (dropAt.kind === 'tear') { const r = tornRing(ACC, 6*s); if (r) c.drawImage(r, 0, 0); }
        else { c.save(); c.fillStyle = 'rgba(124,92,255,0.18)'; c.fillRect(b.x, b.y, b.w, b.h); c.restore(); outlineBox(c, b, false, 5); }
        pill(c, b.x + 10*s, b.y + 10*s, 'Drop to fill this frame');
      }
    }
    placeAdjust();
  };

  // ---------- pointer: the empty frame's button, background selection, hover ----------
  cv.addEventListener('pointerdown', e => {
    const [x, y] = toDesign(e), ef = emptyFrame();
    if (ef && inBox(x, y, ef.kind === 'box' ? ef.box : ef.pill)) {
      e.stopImmediatePropagation(); e.preventDefault();
      openPhotos('Pick a photo and it goes into the frame.');
    }
  }, true);
  cv.addEventListener('pointerdown', () => { bgSel = !S.sel; renderInspector(); render(); });
  // clicking the empty space around the graphic lets go of whatever is selected; panels, buttons
  // and windows are not empty space, so using them keeps the selection
  document.addEventListener('pointerdown', e => {
    if (!onEmptySpace(e) || drag || !(S.sel || bgSel || hoverId != null)) return;
    const f = document.activeElement;
    if (f && f.matches('input, textarea, select, [contenteditable]')) f.blur();      // what's being typed is kept
    S.sel = null; bgSel = false; hoverId = null;
    if (typeof cropMode !== 'undefined') cropMode = null;
    renderInspector(); render();
  });
  cv.addEventListener('pointermove', e => {
    if (drag) return;
    const [x, y] = toDesign(e), el = hitEl(x, y), id = el ? el.id : 'bg';
    if (id !== hoverId) { hoverId = id; render(); }
  });
  cv.addEventListener('pointerleave', () => { if (hoverId != null) { hoverId = null; render(); } });

  // ---------- the right panel ----------
  const _insp = renderInspector;
  renderInspector = function(){
    _insp();
    const box = $('#inspector'); if (!box) return;
    const head = box.closest('.sec')?.querySelector('h2');
    const el = S.sel && byId(S.sel);
    if (head) { if (!head.dataset.orig) head.dataset.orig = head.textContent; head.textContent = head.dataset.orig; }
    if (!el) { if (bgSel) backgroundPanel(box, head); return; }
    if (head) head.textContent = nameOf(el);
    box.prepend(h('p', { class:'cl-ctx' }, whatYouCanDo(el)));
    if (el.type === 'image' && el.style === 'torn') {
      // taped / polaroid frames and tape don't belong on a photo cut by the torn edge
      [...box.querySelectorAll('.row')].forEach(r => { if (r.querySelector('label')?.textContent.trim() === 'Frame') r.remove(); });
      [...box.querySelectorAll('button')].forEach(b => { if (b.textContent.trim() === 'New tape') b.remove(); });
      box.append(h('button', { class:'btn sm', style:'margin-top:8px', onclick:() => { pushUndo(); S.els = S.els.filter(e => e !== el); S.sel = null; layout(); renderInspector(); render(); } }, 'Take the photo out (back to the sky)'));
    }
  };
  function backgroundPanel(box, head){
    box.innerHTML = '';
    if (head) head.textContent = 'Background';
    box.append(h('p', { class:'cl-ctx' }, whatYouCanDo(null)));
    const photoBg = S.bg.kind === 'photo' && IMG.bg;
    const grounds = has('GROUNDS') && has('setGround');
    if (photoBg) {
      box.append(h('div', { class:'subh', style:'margin-top:0' }, 'Photo background'));
      box.append(h('p', { class:'hint', style:'margin:0 0 6px' }, 'Drag the page to move the photo, scroll to zoom.'));
      box.append(h('div', { class:'row' },
        h('button', { class:'btn sm', onclick:() => pickFile(img => setBgPhoto(img)) }, 'Replace photo'),
        grounds ? h('button', { class:'btn sm', title:'Take the photo off and show the page under it', onclick:() => { has('removeBgPhoto') ? removeBgPhoto() : setGround('paper'); bgSel = true; renderInspector(); } }, 'Remove photo') : null));
    }
    if (grounds) {
      const covers = photoBg && S.style !== 'gallery';
      box.append(h('div', { class:'subh' }, covers ? 'Page under the photo' : 'Paper and colours'));
      if (covers) box.append(h('p', { class:'hint', style:'margin:0 0 6px' }, 'The photo stays. The page shows where the photo doesn’t reach, or once it’s removed.'));
      const chips = h('div', { class:'chips' });
      for (const [key, name] of Object.entries(GROUNDS)) {
        if (key === 'torn' && S.template !== 'scene') continue;
        chips.append(h('button', { class:'chip', 'aria-pressed':String((!photoBg || S.bg.pageSet) && S.bg.ground === key), onclick:() => { setGround(key); bgSel = true; renderInspector(); render(); } }, name));
      }
      box.append(chips);
    }
    if (!photoBg) box.append(h('button', { class:'btn sm', style:'margin-top:10px;width:100%', onclick:() => pickFile(img => setBgPhoto(img)) }, 'Use a photo as the background…'));
  }
  function pickFile(then){
    const inp = h('input', { type:'file', accept:'image/*' });
    inp.addEventListener('change', async () => { const f = inp.files[0]; if (!f) return; try { const { img } = await loadImageFile(f); then(img); } catch { toast('That file isn’t an image'); } });
    inp.click();
  }
  function setBgPhoto(img, lib){
    pushUndo();
    IMG.bg = img; IMG.src = lib ? Object.assign({ kind:'lib' }, lib) : { kind:'own', data: shrinkForStorage(img) };
    S.bg.kind = 'photo'; S.bg.cells = null; S.bg.ox = S.bg.oy = 0; S.bg.zoom = 1;
    if (['note', 'quote', 'scene'].includes(S.template)) S.template = 'headline';
    S.els = S.els.filter(e => !(e.type === 'image' && e.id === 'photo'));
    if (has('templateDefaults')) templateDefaults();
    layout(); autoContrast(false); syncControls(); bgSel = true; renderInspector(); fitCanvas(); toast('Photo is now the background');
  }

  // ---------- opening the photos, whichever tabs are showing ----------
  function openPhotos(msg){
    if (leftBuilt) pickLeft('photos');
    else document.querySelector('.rail-tabs [data-tab="media"]')?.click();
    const r = $('#results');
    if (r) { r.scrollIntoView({ behavior:'smooth', block:'start' }); r.classList.add('cl-flash'); setTimeout(() => r.classList.remove('cl-flash'), 1800); }
    if (msg) toast(msg);
  }

  // ---------- dragging library photos onto the graphic ----------
  let dragging = null;
  const libOf = img => { const src = img && img.getAttribute('src'); return src ? LIB.find(p => p.tiny === src || p.url === src) : null; };
  function markDraggable(){
    if (!HAS_LIB) return;
    document.querySelectorAll('#results .res').forEach(d => {
      if (d.dataset.cl) return; d.dataset.cl = '1'; d.draggable = true;
      d.addEventListener('dragstart', e => { dragging = libOf(d.querySelector('img')); e.dataTransfer.setData('text/plain', 'photo'); e.dataTransfer.effectAllowed = 'copy'; });
      d.addEventListener('dragend', () => { dragging = null; dropAt = null; render(); });
    });
  }
  function dropTarget(x, y){
    const tp = tornPhoto();
    if (HAS_TORN && S.template === 'scene') { const b = tornPhotoBox(W(), H()); if (inBox(x, y, b) && y < (TORN.hills + 0.2)*H()) return { kind:'tear', box:b }; }
    for (let i = S.els.length - 1; i >= 0; i--) { const el = S.els[i]; if (el.type !== 'image' || el === tp) continue; const b = bbox(ctx, el); if (inBox(x, y, b)) return { kind:'el', el, box:b }; }
    const ef = emptyFrame(); if (ef && ef.kind === 'box' && inBox(x, y, ef.box)) return { kind:'empty', box:ef.box };
    return { kind:'page' };
  }
  if (HAS_LIB) {
    const res = document.getElementById('results');
    if (res) new MutationObserver(markDraggable).observe(res, { childList:true });
    const area = $('#wrap') || cv.parentElement;
    area.addEventListener('dragover', e => {
      if (!dragging) return; e.preventDefault(); e.stopPropagation();
      const [x, y] = toDesign(e), t = dropTarget(x, y);
      if (!dropAt || t.kind !== dropAt.kind || t.el !== dropAt.el) { dropAt = t; render(); }
    }, true);
    area.addEventListener('drop', async e => {
      if (!dragging) return; e.preventDefault(); e.stopPropagation();
      const p = dragging, t = dropAt || { kind:'page' }; dragging = null; dropAt = null; render();
      const im = await libImage(p.url);
      if (t.kind === 'el') { pushUndo(); Object.assign(t.el, { src:p.url, libId:p.id, zoom:1, px:0, py:0 }); S.sel = t.el.id; bgSel = false; renderInspector(); render(); try { persist(); } catch {} toast('Photo swapped in the frame'); }
      else if (t.kind === 'tear' || t.kind === 'empty') await usePhoto(p);
      else chooseDrop(e.clientX, e.clientY, p, im);
    }, true);
  }
  function chooseDrop(cx, cy, p, im){
    document.getElementById('clChoose')?.remove();
    const canFrame = S.template === 'headline' || (HAS_TORN && S.template === 'scene');
    const box = h('div', { id:'clChoose' },
      h('p', {}, h('b', {}, 'Where should this photo go?')),
      h('button', { class:'btn sm primary', onclick:() => { box.remove(); setBgPhoto(im, p); } }, 'Use as the background'),
      canFrame ? h('button', { class:'btn sm', onclick:async () => { box.remove(); await usePhoto(p); } }, S.template === 'scene' ? 'Put it in the torn frame' : 'Add as a framed photo')
               : h('button', { class:'btn sm', onclick:async () => { box.remove(); pushUndo(); S.template = 'headline'; if (has('templateDefaults')) templateDefaults(); layout(); await usePhoto(p); syncControls(); } }, 'Switch to Headline and add it framed'),
      h('button', { class:'btn sm link', onclick:() => box.remove() }, 'Cancel'));
    box.style.left = Math.min(cx, innerWidth - 280) + 'px'; box.style.top = Math.min(cy, innerHeight - 200) + 'px';
    document.body.append(box);
  }

  // ---------- "Adjust photo" on the photo itself ----------
  const adj = h('div', { id:'clAdjust' });
  document.body.append(adj);
  function placeAdjust(){
    const el = S.sel && byId(S.sel);
    if (!el || el.type !== 'image' || drag) { adj.style.display = 'none'; return; }
    const r = cv.getBoundingClientRect(), b = bbox(ctx, el), sc = r.width / W();
    const editing = cropMode === el.id;
    adj.innerHTML = '';
    adj.append(h('span', {}, editing ? 'Drag to move the picture · scroll to zoom' : nameOf(el)),
      h('button', { onclick:() => { cropMode = editing ? null : el.id; renderInspector(); render(); } }, editing ? 'Done' : 'Adjust photo'));
    adj.style.display = 'flex';
    const bx = r.left + (b.x + b.w/2)*sc, by = r.top + Math.min(b.y + b.h, H()*0.97)*sc;
    adj.style.left = Math.max(8, bx - adj.offsetWidth/2) + 'px'; adj.style.top = Math.min(innerHeight - 50, by - 46) + 'px';
  }
  addEventListener('scroll', () => render(), true); addEventListener('resize', () => render());

  // ---------- left panel: Layouts / Photos / Elements / Text / Background ----------
  let leftBuilt = null;
  function pickLeft(tab){
    if (!leftBuilt) return;
    leftBuilt.bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    leftBuilt.secs.forEach(({ sec, tab:t }) => sec.classList.toggle('rail-off', t !== tab));
    try { localStorage.setItem('cl-left', tab); } catch {}
    document.getElementById('left').scrollTop = 0;
  }
  function buildTabs(){
    const left = document.getElementById('left'), old = left && left.querySelector('.rail-tabs');
    if (!old || leftBuilt) return;
    const secs = [...left.children].filter(n => n.classList.contains('sec'));
    const bgSec = secs.find(s => s.querySelector('#artChips') && s.querySelector('#results'));
    if (!bgSec) return;                                   // a studio laid out differently keeps Design and Media
    const kids = [...bgSec.children];
    const at = sel => kids.find(n => n.matches(sel));
    const subh = re => kids.find(n => n.classList.contains('subh') && re.test(n.textContent.trim()));
    const phHead = subh(/photos$/i), iPh = kids.indexOf(phHead);
    if (iPh < 0) return;
    const adjSec = secs.find(s => s.querySelector('#adjHint'));
    const mk = title => h('div', { class:'sec cl-made' }, h('h2', {}, title));
    const photos = mk('Photos'), elements = mk('Elements'), background = mk('Background');
    background.append(...[subh(/^paper/i), at('#artChips')].filter(Boolean));
    elements.append(...[subh(/^add to/i), at('#addPanes')].filter(Boolean));
    if (!elements.querySelector('#addPanes')) elements.append(...[subh(/^stickers/i), at('#stickerRow')].filter(Boolean));
    photos.append(...kids.slice(iPh));
    bgSec.after(photos, elements, background);
    if (adjSec) background.after(adjSec);
    bgSec.hidden = true;
    const map = secs.filter(s => s !== bgSec).map(s => ({ sec:s, tab: s.id === 'calSec' ? 'calendar' : s.id === 'textSec' ? 'text' : s === adjSec || s.id === 'piecesSec' ? 'background' : 'layouts' }));
    map.push({ sec:photos, tab:'photos' }, { sec:elements, tab:'elements' }, { sec:background, tab:'background' });
    const names = { calendar:'Calendar', layouts:'Layouts', photos:'Photos', elements:'Elements', text:'Text', background:'Background' };
    const bar = h('div', { class:'rail-tabs cl-left-tabs', role:'tablist', 'aria-label':'Panels' });
    const calOn = !(old.querySelector('[data-tab="calendar"]') || {}).hidden;
    for (const t of Object.keys(names)) { if (t === 'calendar' && !calOn) continue; bar.append(h('button', { role:'tab', 'data-tab':t, onclick:() => pickLeft(t) }, names[t])); }
    old.hidden = true; old.before(bar);
    // The row over the graphic keeps only what has no other home (undo, layers, help): new
    // backgrounds, looks, grids, text and logos are all in the tabs here now.
    ['shufPhoto', 'shufLook', 'collageQuick', 'addLogo'].forEach(id => { const b = document.getElementById(id); if (b) b.hidden = true; });
    const addT = document.getElementById('addText');
    if (addT) { addT.textContent = '+ Add text'; addT.classList.remove('has-i'); addT.style.width = '100%'; elements.append(h('div', { class:'subh' }, 'Text'), addT); }
    // the Text tab starts with the same button, so a new text box is where people look for one
    // (its own section, since the headline fields hide themselves when a layout has none)
    if (addT) {
      const textAdd = h('div', { class:'sec cl-made' }, h('button', { class:'btn sm', style:'width:100%', title: addT.title, onclick:() => addT.click() }, '+ Add a text box'));
      const tsec = document.getElementById('textSec');
      if (tsec) { tsec.before(textAdd); map.push({ sec:textAdd, tab:'text' }); }
    }
    leftBuilt = { bar, secs:map };
    let saved = ''; try { saved = localStorage.getItem('cl-left') || ''; } catch {}
    pickLeft(names[saved] && (saved !== 'calendar' || calOn) ? saved : calOn ? 'calendar' : 'layouts');
  }

  // ---------- first-time tour ----------
  const STEPS = [
    { at:() => cv, title:'Click anything to edit it', text:'Words, photos, stickers, even the background. The panel on the right changes to match what you picked.' },
    { at:() => $('#results') || document.getElementById('left'), title:'Photos go into frames', text:'Drag a photo onto a frame on the graphic, or click it. Empty frames say “+ Add a photo”.', before:() => openPhotos() },
    { at:() => [...document.querySelectorAll('#galleryBtn, #dlBtn')].find(b => !b.hidden && b.offsetParent) || document.querySelector('.toolbar'), title:'Done? Save it', text:'Save it back to the post, or download the picture.' },
  ];
  function tour(){
    document.getElementById('clTour')?.remove();
    let i = 0;
    const wrap = h('div', { id:'clTour' }), hole = h('div', { class:'hole' }), tip = h('div', { class:'tip' });
    wrap.append(hole, tip); document.body.append(wrap);
    const end = () => { wrap.remove(); try { localStorage.setItem('cl-toured', '1'); } catch {} };
    const show = () => {
      const st = STEPS[i]; st.before && st.before();
      setTimeout(() => {
        const t = st.at(); if (!t) return end();
        const r = t.getBoundingClientRect(), pad = 8;
        Object.assign(hole.style, { left:(r.left - pad) + 'px', top:(r.top - pad) + 'px', width:(r.width + pad*2) + 'px', height:(Math.min(r.height, innerHeight - 40) + pad*2) + 'px' });
        tip.innerHTML = '';
        tip.append(h('b', {}, st.title), h('div', {}, st.text),
          h('div', { class:'row2' }, h('span', {}, `${i + 1} of ${STEPS.length}`),
            h('button', { onclick:end }, 'Skip'),
            i ? h('button', { onclick:() => { i--; show(); } }, 'Back') : null,
            h('button', { class:'go', onclick:() => { if (i < STEPS.length - 1) { i++; show(); } else end(); } }, i < STEPS.length - 1 ? 'Next' : 'Got it')));
        const right = r.right + 320 < innerWidth;
        tip.style.left = (right ? r.right + 16 : Math.max(12, r.left - 316)) + 'px';
        tip.style.top = Math.max(12, Math.min(innerHeight - 200, r.top + 10)) + 'px';
      }, st.before ? 350 : 0);
    };
    show();
  }

  function start(){
    if (!CLIENT) buildTabs();
    markDraggable(); render();
    let toured = false; try { toured = !!localStorage.getItem('cl-toured'); } catch {}
    if (!CLIENT && !toured) setTimeout(tour, 900);
  }
  if (window.__studioReady) start(); else addEventListener('studio-ready', () => setTimeout(start, 50), { once:true });
})();
