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
.photobar input[type=range]{flex:1;min-width:80px;accent-color:var(--accent)}
.photobar .pct{font-variant-numeric:tabular-nums;color:var(--muted);min-width:42px;text-align:right}
.photobar .hint{color:var(--muted)}
.ed-pad{display:inline-grid;grid-template-columns:repeat(3,28px);grid-template-rows:repeat(2,26px);gap:3px}
.ed-pad button{padding:0;display:flex;align-items:center;justify-content:center}
.ed-pad .u{grid-column:2;grid-row:1}.ed-pad .l{grid-column:1;grid-row:2}.ed-pad .d{grid-column:2;grid-row:2}.ed-pad .r{grid-column:3;grid-row:2}
.ed-grid{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.photobar .seg button{padding:5px 10px}
.photobar .mode-photo{color:#b37f00;font-weight:700}
.photobar .sp{flex:1}
#inspector .seg{flex-wrap:wrap;height:auto}
#inspector .seg button{flex:1 0 auto}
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
  // Short and quiet: which mode you're in, the one switch between them, and the few things that
  // can't be done by hand on the graphic (flip, reset). Zoom, move and rotate happen on the graphic.
  const bar = h('div', { class:'photobar', id:'photoBar', hidden:true, role:'group', 'aria-label':'Photo editing' });
  const wrap = $('#wrap'); if (wrap) wrap.after(bar);
  let barKey = '';
  function syncBar(){
    const el = selEl(), photo = el && el.type === 'image' ? el : null;
    // the full-page photo has its own bar now, with crop mode (compose.js)
    const show = !!photo;
    const mode = photo ? (cropMode === photo.id ? 'photo' : 'frame') : 'bg';
    const key = show ? (photo ? photo.id : 'bg') + '|' + mode + '|' + (photo ? !!photo.pfx + '' + !!photo.pfy : '') : '';
    if (key === barKey) return;                      // nothing to change: no rebuilding while dragging
    barKey = key; bar.hidden = !show;
    if (!show) { bar.replaceChildren(); return; }
    if (!photo) {
      bar.replaceChildren(h('b', {}, 'Background photo'), h('span', { class:'hint' }, 'Drag to move · scroll or pinch to zoom'),
        h('span', { class:'sp' }), btn('Re-center', 'Back to full size, centred', () => { pushUndo(); S.bg.zoom = 1; S.bg.ox = S.bg.oy = 0; const zs = $('#zoom'); if (zs) zs.value = 100; after(); }));
      return;
    }
    if (mode === 'frame' || !canRotatePhoto) {
      bar.replaceChildren(h('b', {}, 'Frame'), h('span', { class:'hint' }, 'Drag to move · corners to resize' + (canRotatePhoto ? ' · round handle to rotate' : '')),
        h('span', { class:'sp' }), btn('Edit photo', 'Zoom, move, rotate or flip the photo inside its frame (or double-click it)', () => setPhotoMode(photo, true), { class:'btn sm primary' }));
      return;
    }
    const zoomIn = h('input', { type:'range', id:'insp-zoom', min:100, max:400, value: Math.round((photo.zoom || 1) * 100), 'aria-label':'Zoom the photo',
      oninput: e => { step(); photo.zoom = e.target.value / 100; render(); } });
    bar.replaceChildren(h('b', { class:'mode-photo' }, 'Photo mode'), h('span', { class:'hint' }, 'Drag to move · scroll or pinch to zoom · handle to rotate'),
      h('span', {}, 'Zoom'), zoomIn,
      btn('⇆ Flip', 'Flip left to right', () => { pushUndo(); photo.pfx = !photo.pfx; after(); }, { 'aria-pressed': String(!!photo.pfx) }),
      btn('⇅ Flip', 'Flip upside down', () => { pushUndo(); photo.pfy = !photo.pfy; after(); }, { 'aria-pressed': String(!!photo.pfy) }),
      btn('Reset', 'The whole photo, centred, straight and unflipped', () => { pushUndo(); photo.zoom = 1; photo.px = photo.py = 0; photo.prot = 0; photo.pfx = photo.pfy = false; after(); }),
      btn('Done', 'Back to the frame (Esc)', () => setPhotoMode(photo, false), { class:'btn sm primary' }));
  }
  function setPhotoMode(photo, on){ cropMode = on ? photo.id : null; renderInspector(); render(); }
  // the bar follows changes of selection and mode (cheap when nothing changed)
  const _render = render;
  render = function(){ _render.apply(this, arguments); syncBar(); syncBlend(); };
  // on blue paper the blue borders disappear, so they dim and a note says so
  const onBlue = () => S.bg && S.bg.kind !== 'photo' && ['sky', 'deep'].includes(S.bg.ground);
  function syncBlend(){
    const g = document.getElementById('brandBorders'), n = document.getElementById('blendNote'); if (!g) return;
    const b = onBlue(); g.classList.toggle('onblue', b); if (n) n.hidden = !b;
  }

  // the photo-adjustment sliders become undoable
  ['#dim', '#zoom', '#fade', '#fadeSize', '#fadePos', '#bgReset'].forEach(sel => { const n = $(sel); if (n) { n.addEventListener('pointerdown', () => step()); n.addEventListener('keydown', () => step()); } });

  // ---------- the side panel: only what can't be done on the graphic ----------
  const moveBy = (el, dx, dy) => { el.x += dx; el.y += dy; (el.kids || []).forEach(id => { const k = byId(id); if (k) { k.x += dx; k.y += dy; } }); };
  function centre(el){ pushUndo(); const b = bbox(ctx, el); moveBy(el, (W() - b.w) / 2 - b.x, (H() - b.h) / 2 - b.y); after(); }
  function layer(el, where){
    pushUndo();
    const i = S.els.indexOf(el); if (i < 0) return;
    S.els.splice(i, 1);
    const at = where === 'up' ? Math.min(S.els.length, i + 1) : Math.max(0, i - 1);
    S.els.splice(at, 0, el); after();
  }
  function duplicate(el){
    if (!el || el.type === 'wave' || el.cell != null) { toast(el && el.cell != null ? 'Collage photos can’t be copied; swap them from the library instead' : 'This piece can’t be copied'); return; }
    pushUndo();
    // a card comes with what it carries (its words, its checkmark), placed just in front of the original
    const group = [el, ...(el.kids || []).map(byId).filter(Boolean)].sort((a, b) => S.els.indexOf(a) - S.els.indexOf(b));
    const d = W() * 0.03, { copies, map } = cloneGroup(group, d, d);
    S.els.splice(Math.max(...group.map(g => S.els.indexOf(g))) + 1, 0, ...copies); S.sel = map[el.id]; after();
  }
  // sliders the studio shows for things now done by hand on the graphic
  const HANDS_ON = { image:['Zoom', 'Width', 'Tilt'], sticker:['Size', 'Tilt'], note:['Tilt'], logo:['Width'] };
  const _renderInspector = renderInspector;
  renderInspector = function(){
    _renderInspector.apply(this, arguments);
    const box = $('#inspector'); if (!box) { syncBar(); return; }
    const el = selEl();
    if (cropMode && (!el || el.id !== cropMode)) cropMode = null;
    if (!el) { syncBar(); return; }
    const drop = HANDS_ON[el.type] || [];
    box.querySelectorAll('.row').forEach(r => {
      const l = r.querySelector(':scope > label'), t = l ? l.textContent.trim() : '';
      if (drop.includes(t) || (el.type === 'image' && !t && /Move photo|Moving photo/.test(r.textContent))) r.remove();
    });
    box.querySelectorAll('button').forEach(b => { if (b.textContent === 'Bring to front') b.remove(); });
    if (el.type === 'image') { const hint = box.querySelector('p.hint'); if (hint) hint.textContent = 'Drag to move, corners to resize, the round handle to rotate. Double-click to edit the photo inside.'; }
    const row = (label, ...c) => h('div', { class:'row' }, h('label', {}, label), ...c);
    // logos and borders are chosen from the pictures in Media, Branding
    if ((el.type === 'logo' || el.type === 'wave') && $('#addPanes')) {
      box.querySelectorAll('.row').forEach(r => { const t = ((r.querySelector(':scope > label') || {}).textContent || '').trim(); if (['Logo', 'Colour', 'Style', 'Edge'].includes(t)) r.remove(); });
      box.append(h('div', { class:'ed-grid' }, btn(el.type === 'logo' ? 'Choose another logo' : 'Choose another border', 'Opens Branding in the Media tab', () => openBranding(el.type === 'logo' ? 'logos' : 'borders'))));
    }
    if (el.type === 'image') box.append(h('div', { class:'ed-grid' },
      btn('New tape', 'Re-place the tape on the frame', () => { pushUndo(); el.seed = Math.floor(Math.random() * 100000) + 1; after(); }),
      btn('Replace photo', 'Pick another photo from the library', () => { const t = document.querySelector('[data-tab="media"]'); if (t) t.click(); toast('Click a photo in the library to swap it in'); })));
    if (el.type === 'text') box.append(row('Letter spacing', h('input', { type:'range', min:-5, max:30, value: Math.round((el.ls || 0) * 100), 'aria-label':'Letter spacing',
      oninput: e => { step(); el.ls = e.target.value / 100; render(); } })));
    if (el.type === 'sticker') box.append(h('label', { class:'row', style:'cursor:pointer' }, h('input', { type:'checkbox', checked: !!el.flip, style:'flex:0 0 auto;accent-color:var(--accent)',
      onchange: e => { pushUndo(); el.flip = e.target.checked; render(); } }), h('span', {}, 'Flip it the other way')));
    if (el.type !== 'wave') box.append(row('Opacity', h('input', { type:'range', min:10, max:100, value: Math.round((el.opacity == null ? 1 : el.opacity) * 100), 'aria-label':'Opacity',
      oninput: e => { step(); el.opacity = e.target.value / 100; render(); } })));
    box.append(h('div', { class:'ed-grid' },
      el.type !== 'wave' && el.cell == null ? btn('Duplicate', 'Make a copy (⌘D). ⌘C and ⌘V copy and paste, into another graphic too', () => duplicate(el)) : null,
      btn('Forward', 'One layer up (])', () => layer(el, 'up')),
      btn('Back', 'One layer down ([)', () => layer(el, 'down')),
      btn('Center', 'Center it on the page', () => centre(el)),
      !el.ulock && typeof setLock === 'function' ? btn('Lock', 'Keep it from being moved, resized or removed by accident', () => setLock(el, true)) : null));
    syncBar();
  };

  // ---------- Branding: borders and logos as pictures, in the Media tab ----------
  // Click a border to put it on the graphic (top or bottom, with or without its logo), or a logo
  // to add it (or swap the one that's selected). The logo then drags and resizes like anything else.
  const footerVariants = el => typeof IMG !== 'undefined' && IMG.waves && !!IMG.waves[(el.style || 'a') + '-bottom-plain'];
  const BORDER_NAMES = { a:'Blue wave', b:'Plain wave', c:'White footer' };
  const LOGO_NAMES = STUDIO.logoNames || { lockup:'Stacked', mark:'Shield', wordmark:'Wide', footer:'Shield + website' };
  let showPane = () => {};
  function openBranding(which){
    const t = document.querySelector('.rail-tabs [data-tab="media"]'); if (t) t.click();
    showPane(which);
    const target = $('#addPanes');
    if (target) setTimeout(() => target.scrollIntoView({ behavior:'smooth', block:'start' }), 50);
  }
  const footNow = () => { const f = S.els.find(e => e.type === 'wave' && e.part === 'bottom' && !e.flip); return f ? { y: f.y } : null; };
  function putBorder(style, part, bare){
    pushUndo();
    const was = footNow();
    const m = (WAVE && WAVE.styles[style] && WAVE.styles[style].parts[part]) || { y: part === 'top' ? 0 : 0.8 };
    let el = S.els.find(e => e.type === 'wave' && e.part === part);
    if (el) Object.assign(el, { style, bare: bare || undefined, x: 0, w: W(), y: m.y * H(), flip: false });
    else { el = { id:'wave-' + part, type:'wave', part, style, x:0, y:m.y * H(), w:W(), flip:false, bare: bare || undefined }; S.els.unshift(el); }
    const has = p => S.els.some(e => e.type === 'wave' && e.part === p);
    S.wave = has('top') && has('bottom') ? 'both' : has('top') ? 'top' : 'bottom'; S.waveWas = null; S.waveStyle = style;
    try { layout(); } catch {}
    if (part === 'bottom' && typeof fitFooterLogo === 'function') fitFooterLogo(was);
    after();
  }
  function noBorder(part){
    pushUndo();
    const was = footNow();
    S.els = S.els.filter(e => !(e.type === 'wave' && (part === 'all' || e.part === part)));
    const has = p => S.els.some(e => e.type === 'wave' && e.part === p);
    S.wave = has('top') && has('bottom') ? 'both' : has('top') ? 'top' : has('bottom') ? 'bottom' : 'none'; S.waveWas = null;
    try { layout(); } catch {}
    if ((part === 'bottom' || part === 'all') && typeof fitFooterLogo === 'function') fitFooterLogo(was);
    after();
  }
  function putLogo(variant){
    const sel = selEl();
    pushUndo();
    if (sel && sel.type === 'logo') { const h0 = bbox(ctx, sel).h; sel.variant = variant; const b = bbox(ctx, sel); sel.y += (h0 - b.h) / 2; S.sel = sel.id; after(); return; }
    const wide = /^(footer|wordmark)/.test(variant), w = W() * (wide ? 0.5 : variant.startsWith('mark') ? 0.16 : 0.28);
    const el = logoEl({ id:'logo-' + Date.now().toString(36), x: (W() - w) / 2, y: H() * 0.05, w, variant });
    S.els.push(el); S.sel = el.id; after();
  }
  // built once the studio's artwork has loaded (the borders come from it)
  function buildBranding(){
  if (!(has('logoEl') && typeof WAVE !== 'undefined' && WAVE && WAVE.styles && typeof LOGO_SRCS !== 'undefined') || $('#addPanes')) return;
    const css2 = document.createElement('style');
    css2.textContent = `
.brandgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:6px}
.brandgrid.logos{grid-template-columns:repeat(3,minmax(0,1fr))}
.brandgrid button{border:1px solid var(--line);border-radius:8px;background:#eef1f2;padding:6px;cursor:pointer;min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px;color:#1e2622}
.brandgrid button.dark{background:#2b3b44;color:#e7ebe6}
.brandgrid.onblue button.blue{opacity:.4}
.brandgrid.onblue button.blue:hover{opacity:.75}
.blendnote{margin:0 0 6px;font-size:12px;color:#e2a93b}
.brandgrid button:hover{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-soft)}
.brandgrid img{max-width:100%;height:46px;object-fit:contain;display:block}
.brandgrid button.tall img{height:90px}
.brandgrid.logos img{height:40px}
.brandrow{display:flex;gap:6px;margin:0 0 8px}
.addtabs{display:flex;width:100%;margin:0 0 8px}
.addtabs button{flex:1;padding:6px 4px}
.addtabs button[aria-selected="true"]{background:var(--accent);color:var(--accent-ink)}
#addPanes .pane[hidden]{display:none}`;
    document.head.append(css2);
    const stickers = $('#stickerRow');
    if (stickers) {
      const borders = h('div', { class:'brandgrid', id:'brandBorders' });
      // the team's picks plus the original white footer, none of them carrying the logo
      const PICKS = STUDIO.borderPicks || [
        { style:'a', part:'bottom', bare:'plain', name:'Wave footer' },
        { style:'d', part:'bottom', bare:'plain', name:'Wave footer, crest left' },
        { style:'b', part:'bottom', bare:'plain', name:'Arch footer' },
        { style:'c', part:'bottom', bare:'plain', name:'White footer', dark:true },
        { style:'a', part:'top', bare:'', name:'Wave header' },
        { style:'e', part:'side', bare:'', name:'Side frames' },
      ];
      for (const pk of PICKS) {
        if (!WAVE.styles[pk.style] || !WAVE.styles[pk.style].parts[pk.part]) continue;
        const src = 'art/waves/' + pk.style + '-' + pk.part + (pk.bare ? '-' + pk.bare : '') + '.png';
        borders.append(h('button', { class: (pk.part === 'side' ? 'tall' : '') + (pk.dark ? ' dark' : ' blue'), title: pk.name, 'aria-label': pk.name,
            onclick: () => { putBorder(pk.style, pk.part, pk.bare); if (!pk.dark && onBlue()) toast('Blue borders blend into blue paper. The white footer, or a lighter paper, stands out.'); } },
          h('img', { src, alt:'' })));
      }
      const logos = h('div', { class:'brandgrid logos', id:'brandLogos' });
      for (const [key, src] of Object.entries(LOGO_SRCS)) {
        const base = key.replace('-white', ''), white = key.endsWith('-white');
        const name = (LOGO_NAMES[base] || base) + (white ? ', white' : '');
        logos.append(h('button', { class: white ? 'dark' : '', title: name, 'aria-label': name, onclick: () => putLogo(key) },
          h('img', { src, alt:'' })));
      }
      // stickers, borders and logos share one spot, with a switch between them
      const stickerHint = stickers.previousElementSibling;
      const stickerHead = stickerHint && stickerHint.previousElementSibling;
      const panes = {
        stickers: h('div', { class:'pane' }),
        borders: h('div', { class:'pane' }, h('p', { class:'hint', style:'margin:0 0 6px' }, 'Click a header or footer to put it on the graphic.'),
          h('p', { class:'blendnote', id:'blendNote', hidden:true }, 'This paper is blue, so the blue borders blend in. The white footer stands out.'), borders,
          h('div', { class:'brandrow' }, btn('No header', 'Take the top border off', () => noBorder('top')), btn('No footer', 'Take the bottom border off', () => noBorder('bottom')), btn('No sides', 'Take the side frames off', () => noBorder('side')))),
        logos: h('div', { class:'pane' }, h('p', { class:'hint', style:'margin:0 0 6px' }, 'Click a logo to add it, or to swap the one you have selected. Then drag it anywhere.'), logos),
      };
      const tabs = h('div', { class:'seg addtabs', role:'tablist', 'aria-label':'Add to the graphic' });
      const names = { stickers:'Stickers', borders:'Borders', logos:'Logos' };
      showPane = which => {
        if (!panes[which]) which = 'stickers';
        try { localStorage.setItem('ed-add-pane', which); } catch {}
        Object.entries(panes).forEach(([k, el]) => { el.hidden = k !== which; });
        tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.k === which)));
        syncBlend();
      };
      Object.keys(panes).forEach(k => tabs.append(h('button', { role:'tab', 'data-k': k, onclick: () => showPane(k) }, names[k])));
      const all = h('div', { id:'addPanes' }, tabs, panes.stickers, panes.borders, panes.logos);
      stickers.before(all);
      if (stickerHint && stickerHint.classList.contains('hint')) panes.stickers.append(stickerHint);
      panes.stickers.append(stickers);
      if (stickerHead && stickerHead.classList.contains('subh')) stickerHead.textContent = 'Add to the graphic';
      let last = 'stickers'; try { last = localStorage.getItem('ed-add-pane') || 'stickers'; } catch {}
      showPane(last);
    }
    // the toolbar's Logo button opens the logos
    const addText = $('#addText');
    const logoBtn = h('button', { class:'btn sm', id:'addLogo', title:'Logos and borders, in Media → Branding' }, 'Logo');
    if (addText) addText.after(logoBtn);
    logoBtn.addEventListener('click', () => openBranding('logos'));
    // the Design tab's Wave and Frame rows are the same thing as the borders above
    ['#waveSeg', '#frameSeg'].forEach(id => { const n = $(id); const r = n && n.closest('.row'); if (r) r.hidden = true; });
  }
  if (window.__studioReady) buildBranding(); else window.addEventListener('studio-ready', buildBranding, { once:true });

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
    const el = selEl(); if (!el || el.ulock || !ROTATABLE.includes(el.type) || !canRotatePhoto) return null;
    return { el, photo: el.type === 'image' && cropMode === el.id };
  };
  const scale = () => W() / cv.getBoundingClientRect().width;
  // the handle sits just past the middle of the bottom edge, at the piece's own angle (or the top
  // edge when the bottom is too close to the page edge)
  // the rotate button sits just off the middle of the right edge, at the piece's own angle (the
  // left edge when the right is too close to the page edge)
  function handleAt(el){
    const b = bbox(ctx, el), k = scale(), gap = 30 * k, a = el.rot || 0, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    let ux = Math.cos(a), uy = Math.sin(a);
    if (cx + ux * (b.w / 2 + gap) > W() - 18 * k) { ux = -ux; uy = -uy; }
    return { x: cx + ux * (b.w / 2 + gap), y: cy + uy * (b.w / 2 + gap), r: 16 * k, b, cx, cy };
  }
  function rotZone(x, y){
    const t = rotTarget(); if (!t) return null;
    const hd = handleAt(t.el);
    return Math.hypot(x - hd.x, y - hd.y) <= hd.r + 3 * scale() ? Object.assign(hd, t) : null;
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
      else for (const s of [0, 90, -90, 180, -180]) if (Math.abs(deg - s) < 1.5) { deg = s; break; }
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
      const sel = selEl();
      // the studio's dashed box is swapped for a clean one that turns with the piece
      if (!forExport && sel) { const keep = S.sel; S.sel = null; try { _scene2.apply(this, arguments); } finally { S.sel = keep; } }
      else _scene2.apply(this, arguments);
      if (forExport || !sel) return;
      const k = scale(), inPhoto = cropMode === sel.id, accent = inPhoto ? '#ffc000' : '#8b3dff';   // a selection colour no brand uses, so it never blends in
      c.save();
      if (!inPhoto) { c.strokeStyle = accent; c.lineWidth = 2 * k; outline(c, sel); c.stroke(); }
      if (!turning) {
        c.shadowColor = 'rgba(0,0,0,0.25)'; c.shadowBlur = 3 * k; c.shadowOffsetY = 0.5 * k;
        c.fillStyle = '#ffffff'; c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 1.2 * k;
        for (const [hx, hy] of turnedCorners(sel)) { c.beginPath(); c.arc(hx, hy, 7 * k, 0, Math.PI * 2); c.fill(); c.shadowColor = 'transparent'; c.stroke(); c.shadowColor = 'rgba(0,0,0,0.25)'; }
      }
      c.restore();
      const t = rotTarget(); if (!t) return;
      const hd = handleAt(t.el);
      c.save();
      // a solid round button with two white curved arrows
      c.shadowColor = 'rgba(0,0,0,0.3)'; c.shadowBlur = 6 * k; c.shadowOffsetY = 1.5 * k;
      c.fillStyle = accent; c.beginPath(); c.arc(hd.x, hd.y, hd.r, 0, Math.PI * 2); c.fill();
      c.shadowColor = 'transparent';
      const R = hd.r * 0.5, aw = 3.2 * k;
      c.strokeStyle = inPhoto ? '#1e1a0a' : '#ffffff'; c.fillStyle = c.strokeStyle; c.lineWidth = 1.9 * k; c.lineCap = 'round';
      const arrow = (from, to) => {
        c.beginPath(); c.arc(hd.x, hd.y, R, from, to); c.stroke();
        const ex = hd.x + R * Math.cos(to), ey = hd.y + R * Math.sin(to), tx = -Math.sin(to), ty = Math.cos(to), nx = Math.cos(to), ny = Math.sin(to);
        c.beginPath(); c.moveTo(ex + tx * aw * 1.2, ey + ty * aw * 1.2); c.lineTo(ex + nx * aw, ey + ny * aw); c.lineTo(ex - nx * aw, ey - ny * aw); c.closePath(); c.fill();
      };
      arrow(-Math.PI * 0.95, -Math.PI * 0.2); arrow(Math.PI * 0.05, Math.PI * 0.8);
      if (turning) {
        const label = Math.round(turning.deg || 0) + '°', fs = 13 * k;
        c.font = '600 ' + fs + 'px system-ui, sans-serif';
        const tw = c.measureText(label).width, bx = hd.x - tw / 2 - 8 * k, by = hd.y - hd.r - fs * 2.1;
        c.fillStyle = 'rgba(20,24,22,0.85)'; c.beginPath(); c.roundRect(bx, by, tw + 16 * k, fs * 1.7, 8 * k); c.fill();
        c.fillStyle = '#ffffff'; c.fillText(label, bx + 8 * k, by + fs * 1.2);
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
