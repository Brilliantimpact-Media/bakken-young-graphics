// ---------- arranging: copy and paste, lock, hide, exact position (shared) ----------
//   • ⌘C, ⌘X and ⌘V copy, cut and paste the selected piece with everything it carries (a card
//     keeps its words and checkmark). A copied piece pastes into any graphic in the same studio.
//   • Lock a piece (in Layers, or the right panel): it can still be selected, so it can be unlocked,
//     but it can't be moved, resized, nudged or deleted by accident.
//   • Hide a piece (in Layers): it stays in the design but isn't drawn, downloaded or clickable.
//   • X, Y, width and height can be typed in the right panel.
// A copy or a pasted piece carries `keep`, so a new layout leaves it where it was put (compose.js).
// copies of a piece and what it carries, with new names, moved by dx, dy (used by Duplicate too)
var cloneGroup;
(() => {
  const css = document.createElement('style');
  css.textContent = `
.ar-pos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:4px 0 8px}
.ar-pos label{display:flex;flex-direction:column;gap:2px;font-size:11px;color:var(--muted)}
.ar-pos input{width:100%;padding:4px 6px;font-variant-numeric:tabular-nums}
.ar-pos input:disabled{opacity:.5}
.ar-lock{display:flex;align-items:center;gap:8px;margin:0 0 10px;padding:8px 10px;border-radius:8px;background:var(--panel-2);font-size:12px}
.ar-lock span{flex:1}`;
  document.head.append(css);

  const selEl = () => S.sel && byId(S.sel);
  const typing = e => { const t = e.target; return !!(t && t.closest && t.closest('input, textarea, select, [contenteditable]')); };
  const after = () => { render(); renderInspector(); try { persist(); } catch {} };
  const stamp = () => Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
  const scale = () => W() / cv.getBoundingClientRect().width;

  // a piece and what it carries, in their layer order
  function piecesOf(el){
    const g = [el, ...(el.kids || []).map(byId).filter(Boolean)];
    return [...new Set(g)].sort((a, b) => S.els.indexOf(a) - S.els.indexOf(b));
  }
  cloneGroup = function(group, dx, dy){
    const map = {}, st = stamp(), stacks = {};
    const copies = group.map(g => { const c = JSON.parse(JSON.stringify(g)); map[g.id] = c.id = g.type + '-copy-' + st + '-' + Object.keys(map).length; return c; });
    for (const c of copies) {
      c.x += dx; c.y += dy; c.keep = true; c.pg = [W(), H()];
      delete c.lock; delete c.auto; delete c.ulock; delete c.hidden;
      if (c.kids) c.kids = c.kids.map(id => map[id]).filter(Boolean);
      if (c.stack && c.stack.id) { stacks[c.stack.id] = stacks[c.stack.id] || 'st-' + stamp(); c.stack = Object.assign({}, c.stack, { id: stacks[c.stack.id] }); }
    }
    return { copies, map };
  };

  // ---------- copy, cut, paste ----------
  const CLIP = 'studio-clip', MARK = 'studio-piece';
  const copyable = el => !!el && el.type !== 'wave' && el.cell == null;
  let pasteCount = 0;
  function copySel(){
    const el = selEl(); if (!copyable(el)) return false;
    try { localStorage.setItem(CLIP, JSON.stringify({ studio: STUDIO.slug, page: [W(), H()], top: el.id, els: piecesOf(el) })); } catch { toast('Couldn’t copy: the browser’s storage is full'); return false; }
    pasteCount = 0;
    return true;
  }
  document.addEventListener('copy', e => {
    if (typing(e) || !copySel()) return;
    e.preventDefault(); e.clipboardData.setData('text/plain', MARK);
    toast('Copied. ⌘V pastes it here or in another graphic.');
  }, true);
  document.addEventListener('cut', e => {
    if (typing(e) || !copySel()) return;
    e.preventDefault(); e.clipboardData.setData('text/plain', MARK);
    const el = selEl(); if (el && el.ulock) { toast('Copied. It’s locked, so it stays.'); return; }
    removeSel(); toast('Cut. ⌘V puts it back.');
  }, true);
  document.addEventListener('paste', e => {
    if (typing(e)) return;
    const d = e.clipboardData; if (!d) return;
    if ([...(d.items || [])].some(i => i.type && i.type.startsWith('image/'))) return;       // a picture: the studio's own paste
    if (d.getData('text/plain') !== MARK) return;
    let clip = null; try { clip = JSON.parse(localStorage.getItem(CLIP) || 'null'); } catch {}
    if (!clip || !clip.els || !clip.els.length) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (clip.studio !== STUDIO.slug) { toast('That was copied in another client’s studio, so it can’t be pasted here'); return; }
    pushUndo();
    // the same spot on a page of another size, nudged on each paste so copies don't hide each other
    const [pw, ph] = clip.page || [W(), H()], sx = W() / pw, sy = H() / ph, s = Math.min(sx, sy);
    const src = clip.els.map(o => { const c = JSON.parse(JSON.stringify(o));
      if (s !== 1 || sx !== 1 || sy !== 1) { c.x *= sx; c.y *= sy; if (c.w) c.w *= s; if (c.h) c.h *= s; if (c.size) c.size *= s; if (c.px) c.px *= s; if (c.py) c.py *= s; }
      return c; });
    const here = src.some(o => byId(o.id)) || pasteCount > 0;
    pasteCount++;
    const off = here ? W() * 0.03 * pasteCount : 0;
    const { copies, map } = cloneGroup(src, off, off);
    S.els.push(...copies);
    S.sel = map[clip.top] || copies[0].id;
    try { hideWelcome(); } catch {}
    after();
  }, true);

  // ---------- a selected card drags as a whole; a click on its words picks the words ----------
  let words = null;
  const cardOf = el => el && el.type === 'text' ? S.els.find(c => (c.type === 'shape' || c.type === 'note') && !c.lock && !c.hidden && (c.kids || []).includes(el.id)) : null;
  cv.addEventListener('pointerdown', e => {
    words = null;
    if (e.button !== 0) return;
    const [x, y] = toDesign(e), hit = hitEl(x, y), card = cardOf(hit);
    if (!card || S.sel !== card.id || card.ulock) return;
    // the studio's own rule then takes the card, as on a first click
    S.sel = null; words = { id: hit.id, x: e.clientX, y: e.clientY };
  }, true);
  cv.addEventListener('pointerup', e => {
    if (!words) return;
    const w = words; words = null;
    if (Math.hypot(e.clientX - w.x, e.clientY - w.y) > 4) return;
    setTimeout(() => { if (byId(w.id)) { S.sel = w.id; renderInspector(); render(); } }, 0);
  }, true);

  // ---------- lock ----------
  // a locked piece can be selected (so it can be unlocked) but not moved, resized, nudged or removed
  const near = (el, x, y) => { const b = bbox(ctx, el), r = 16 * scale(); return x >= b.x - r && x <= b.x + b.w + r && y >= b.y - r && y <= b.y + b.h + r; };
  cv.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const [x, y] = toDesign(e), sel = selEl();
    let hit = sel && sel.ulock && near(sel, x, y) ? sel : null;
    if (!hit) { const h0 = hitEl(x, y); if (h0 && h0.ulock) hit = h0; }
    if (!hit) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (S.sel !== hit.id) { S.sel = hit.id; renderInspector(); }
    render();
  }, true);
  cv.addEventListener('dblclick', e => { const el = selEl(); if (el && el.ulock) { e.stopImmediatePropagation(); toast('This piece is locked. Unlock it to change it.'); } }, true);
  document.addEventListener('keydown', e => {
    if (typing(e)) return;
    const el = selEl(); if (!el || !el.ulock) return;
    const mod = e.metaKey || e.ctrlKey;
    if (/^Arrow/.test(e.key) || e.key === 'Backspace' || e.key === 'Delete' || (mod && (e.key === 'x' || e.key === 'X'))) {
      if (mod && (e.key === 'x' || e.key === 'X')) return;          // cut copies only (above)
      e.preventDefault(); e.stopImmediatePropagation();
      toast('This piece is locked. Unlock it to move or remove it.');
    }
  }, true);
  if (typeof removeSel === 'function') {
    const _rm = removeSel;
    removeSel = function(){ const el = selEl(); if (el && el.ulock) { toast('This piece is locked. Unlock it to remove it.'); return; } return _rm.apply(this, arguments); };
  }
  window.setLock = function(el, on){ pushUndo(); piecesOf(el).forEach(p => { if (on) p.ulock = true; else delete p.ulock; }); after(); };

  // ---------- hide ----------
  // hidden pieces are left out of drawing and clicking; anything the studio adds while drawing
  // (a card's tape) still lands in the real list, in its place
  window.setHidden = function(el, on){
    pushUndo(); piecesOf(el).forEach(p => { if (on) p.hidden = true; else delete p.hidden; });
    if (on && S.sel && piecesOf(el).some(p => p.id === S.sel)) S.sel = null;
    after();
  };
  const _scene = drawScene;
  drawScene = function(){
    const all = S.els;
    if (!all || !all.some(e => e.hidden)) return _scene.apply(this, arguments);
    const vis = all.filter(e => !e.hidden);
    S.els = vis;
    try { return _scene.apply(this, arguments); }
    finally {
      const now = S.els;
      if (now === vis && now.length === vis.length) S.els = all;
      else {
        // put the hidden pieces back after the piece they followed
        const out = now.slice();
        all.forEach((e, i) => {
          if (!e.hidden) return;
          let j = i - 1; while (j >= 0 && all[j].hidden) j--;
          const at = j >= 0 ? out.indexOf(all[j]) : -1;
          out.splice(at + 1, 0, e);
        });
        all.splice(0, all.length, ...out); S.els = all;
      }
    }
  };
  const _hit = hitEl;
  hitEl = function(){
    const all = S.els;
    if (!all || !all.some(e => e.hidden)) return _hit.apply(this, arguments);
    S.els = all.filter(e => !e.hidden);
    try { return _hit.apply(this, arguments); } finally { S.els = all; }
  };

  // ---------- the right panel: lock, and exact position and size ----------
  const MOVES_ONLY = ['wave', 'fade'];
  const _insp = renderInspector;
  renderInspector = function(){
    const r = _insp.apply(this, arguments);
    const box = $('#inspector'), el = selEl();
    if (!box || !el) return r;
    if (el.ulock) box.prepend(h('div', { class:'ar-lock' }, h('span', {}, '🔒 Locked: it can’t be moved, resized or removed.'),
      h('button', { class:'btn sm', type:'button', onclick: () => setLock(el, false) }, 'Unlock')));
    if (!MOVES_ONLY.includes(el.type) && el.type !== 'rule') {
      const b = bbox(ctx, el), ownH = el.h != null && el.type !== 'text' && el.type !== 'logo';
      const field = (k, label, val, enabled) => h('label', {}, label, h('input', { type:'number', id:'ar-' + k, step:1, value: Math.round(val), disabled: !enabled || !!el.ulock,
        title: enabled ? '' : k === 'h' ? 'Set by the width and the words' : '',
        onchange: e => set(k, +e.target.value), onkeydown: e => { if (e.key === 'Enter') e.target.blur(); } }));
      const set = (k, v) => {
        if (!isFinite(v)) return;
        pushUndo();
        const bb = bbox(ctx, el);
        if (k === 'x' || k === 'y') {
          const d = v - (k === 'x' ? bb.x : bb.y);
          piecesOf(el).forEach(p => { p[k] += d; });
        } else if (k === 'w') el.w = Math.max(10, v);
        else if (k === 'h') el.h = Math.max(10, v);
        after();
      };
      const grid = h('div', { class:'ar-pos', role:'group', 'aria-label':'Position and size' },
        field('x', 'X', b.x, true), field('y', 'Y', b.y, true), field('w', 'Width', el.w != null ? el.w : b.w, el.w != null), field('h', 'Height', ownH ? el.h : b.h, ownH));
      const last = [...box.querySelectorAll('.ed-grid')].pop();
      const sub = h('div', { class:'ed-sub' }, 'Position and size');
      if (last) last.before(sub, grid); else box.append(sub, grid);
    }
    return r;
  };
  if (typeof syncInspectorValues === 'function') {
    const _sync = syncInspectorValues;
    syncInspectorValues = function(){
      const r = _sync.apply(this, arguments);
      const el = selEl(); if (!el) return r;
      let b; try { b = bbox(ctx, el); } catch { return r; }
      for (const [k, v] of [['x', b.x], ['y', b.y], ['w', el.w != null ? el.w : b.w], ['h', el.h != null && el.type !== 'text' && el.type !== 'logo' ? el.h : b.h]]) {
        const n = document.getElementById('ar-' + k); if (n && document.activeElement !== n) n.value = Math.round(v);
      }
      return r;
    };
  }
})();
