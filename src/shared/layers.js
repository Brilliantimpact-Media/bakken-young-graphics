// ---------- layers (shared) ----------
// Every piece on the graphic in one list, front first, each drawn small so it's easy to tell
// which is which (like Canva's Position panel). Click a row to select that piece; drag a row,
// or press Alt with the up or down arrow, to bring it forward or send it back. "Overlapping"
// narrows the list to the pieces that sit over or under the selected one. Pieces a layout keeps
// fixed (bands, fades) are listed too, so their order can change, but can't be selected.
(() => {
  const css = document.createElement('style');
  css.textContent = `
#layersBtn{--i:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3l9 5-9 5-9-5z'/%3E%3Cpath d='M3 13l9 5 9-5'/%3E%3C/svg%3E")}
#layersBtn[aria-expanded="true"]{background:var(--hover,var(--panel-2))}
.lyr{position:fixed;z-index:900;width:300px;max-width:calc(100vw - 16px);display:flex;flex-direction:column;background:var(--panel);color:var(--ink);border:1px solid var(--line-strong);border-radius:14px;box-shadow:0 14px 40px rgba(0,0,0,.3)}
.lyr[hidden]{display:none}
.lyr-h{display:flex;align-items:center;justify-content:space-between;padding:12px 12px 8px 16px}
.lyr-h b{font-size:15px}
.lyr-x{width:30px;height:30px;border:0;border-radius:8px;background:none;color:var(--ink);font-size:20px;line-height:1;cursor:pointer}
.lyr-x:hover{background:var(--panel-2)}
.lyr-tabs{display:flex;gap:4px;margin:0 12px 8px;padding:3px;border-radius:10px;background:var(--panel-2)}
.lyr-tabs button{flex:1;border:0;border-radius:8px;padding:6px 0;background:none;color:var(--muted);font:inherit;font-weight:600;cursor:pointer}
.lyr-tabs button[aria-pressed="true"]{background:var(--panel);color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.15)}
.lyr-list{list-style:none;margin:0;padding:0 12px;overflow:auto;display:flex;flex-direction:column;gap:6px;min-height:0}
.lyr-list li{position:relative}
.lyr-row{width:100%;display:flex;align-items:center;gap:8px;height:60px;padding:0 10px 0 4px;border:2px solid transparent;border-radius:10px;background:#c6ccd1;color:#1e2622;cursor:pointer;text-align:left}
.lyr-row:hover{border-color:var(--line-strong)}
.lyr-row[aria-current="true"]{border-color:var(--accent)}
.lyr-row.fixed{opacity:.62;cursor:grab}
.lyr-grip{flex:none;width:18px;height:28px;cursor:grab;background:radial-gradient(circle,#4a5257 1.6px,transparent 1.8px) 0 0/9px 9px;opacity:.8}
.lyr-art{flex:1;min-width:0;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden}
.lyr-art canvas{max-width:100%;max-height:52px;display:block}
.lyr-art span{font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lyr-tag{position:absolute;right:8px;top:6px;font-size:10px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#4a5257;pointer-events:none}
.lyr-list li.drop-above::before,.lyr-list li.drop-below::after{content:"";position:absolute;left:4px;right:4px;height:3px;border-radius:2px;background:var(--accent)}
.lyr-list li.drop-above::before{top:-5px}.lyr-list li.drop-below::after{bottom:-5px}
.lyr-list li.dragging{opacity:.4}
.lyr .hint{margin:8px 16px 12px;font-size:12px;color:var(--muted)}
.lyr-tools{position:absolute;right:8px;top:50%;transform:translateY(-50%);display:flex;gap:2px}
.lyr-tools button{width:26px;height:26px;border:0;border-radius:6px;background:var(--panel);color:var(--ink);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;opacity:.55}
.lyr-tools button:hover,.lyr-tools button[aria-pressed="true"]{opacity:1}
.lyr-tools button[aria-pressed="true"]{background:var(--accent-soft)}
.lyr-tools svg{width:15px;height:15px}
.lyr-list li.is-hidden .lyr-art{opacity:.35}`;
  document.head.append(css);

  const tb = document.querySelector('.toolbar'); if (!tb || typeof drawScene !== 'function') return;
  const btn = h('button', { class:'btn sm has-i', id:'layersBtn', type:'button', title:'Layers: what sits in front of what', 'aria-haspopup':'dialog', 'aria-expanded':'false' }, 'Layers');
  const add = document.getElementById('addText');
  if (add) add.after(btn); else tb.append(btn);

  let tab = 'all', dragId = null, timer = 0;
  const list = h('ol', { class:'lyr-list', 'aria-label':'Layers, front first' });
  const tabs = h('div', { class:'lyr-tabs', role:'group', 'aria-label':'Show' });
  const empty = h('p', { class:'hint' });
  const panel = h('div', { class:'lyr', role:'dialog', 'aria-label':'Layers', hidden:true },
    h('div', { class:'lyr-h' }, h('b', {}, 'Layers'), h('button', { class:'lyr-x', type:'button', 'aria-label':'Close layers', onclick: () => show(false) }, '×')),
    tabs, list, empty);
  document.body.append(panel);
  for (const [v, l] of [['all', 'All'], ['over', 'Overlapping']])
    tabs.append(h('button', { type:'button', 'data-v':v, onclick: () => { tab = v; fill(); } }, l));

  function place(){
    const r = btn.getBoundingClientRect(), pw = panel.offsetWidth;
    const top = Math.min(r.bottom + 8, innerHeight - 200);
    panel.style.left = Math.max(8, Math.min(innerWidth - pw - 8, r.right - pw)) + 'px';
    panel.style.top = top + 'px';
    panel.style.maxHeight = (innerHeight - top - 12) + 'px';
  }
  function show(on){
    panel.hidden = !on; btn.setAttribute('aria-expanded', String(on));
    if (on) { fill(); place(); }
  }
  btn.addEventListener('click', () => show(panel.hidden));
  addEventListener('resize', () => { if (!panel.hidden) place(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden && panel.contains(document.activeElement)) { show(false); btn.focus(); } });

  // ---------- each piece drawn on its own, small ----------
  const NAMES = { text:'Text', image:'Photo', logo:'Logo', sticker:'Sticker', shape:'Shape', note:'Note card', tape:'Tape', wave:'Frame', box:'Box', fade:'Fade', rule:'Line', pic:'Photo box' };
  const nameOf = el => el.type === 'text' ? String(el.text || 'Text').replace(/\s+/g, ' ').trim() || 'Text'
    : el.type === 'shape' && (el.kids || []).length ? 'Card' : (NAMES[el.type] || 'Piece');
  const cache = new Map();
  function art(el){
    // a note still waiting for its tape to be made is left to the next full draw
    if (el.type === 'note' && el.tape !== false) return null;
    const key = W() + 'x' + H() + JSON.stringify(el);
    if (cache.has(key)) return cache.get(key);
    let b; try { b = bbox(ctx, el); } catch { return null; }
    if (!b || !(b.w > 0) || !(b.h > 0)) return null;
    const pad = Math.max(b.w, b.h) * 0.06, bx = b.x - pad, by = b.y - pad, bw = b.w + pad * 2, bh = b.h + pad * 2;
    const k = Math.min(220 / bw, 52 / bh), dpr = 2;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bw * k * dpr)); c.height = Math.max(1, Math.round(bh * k * dpr));
    c.style.width = Math.round(bw * k) + 'px';
    const g = c.getContext('2d'); g.setTransform(k * dpr, 0, 0, k * dpr, -bx * k * dpr, -by * k * dpr);
    const keep = { els: S.els, sel: S.sel }, bg = drawBackground;
    S.els = [el.hidden ? Object.assign({}, el, { hidden:false }) : el]; S.sel = null; drawBackground = () => {};
    try { drawScene(g, W(), H(), true); } catch { return null; }
    finally { S.els = keep.els; S.sel = keep.sel; drawBackground = bg; }
    if (cache.size > 300) cache.clear();
    cache.set(key, c);
    return c;
  }
  const overlaps = (a, b) => { const p = bbox(ctx, a), q = bbox(ctx, b); return p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h; };

  function fill(){
    if (panel.hidden) return;
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === tab)));
    const sel = S.sel && byId(S.sel);
    let els = S.els.slice().reverse();
    if (tab === 'over') els = sel ? els.filter(e => e === sel || overlaps(e, sel)) : [];
    empty.textContent = tab === 'over' && !sel ? 'Select a piece on the graphic to see what overlaps it.'
      : 'Top of the list is the front. Drag a layer, or press Alt with ↑ or ↓, to move it.';
    const focusId = panel.contains(document.activeElement) ? document.activeElement.closest('li')?.dataset.id : null;
    list.replaceChildren(...els.map(el => {
      const c = art(el), fixed = !!el.lock;
      const row = h('button', { type:'button', class:'lyr-row' + (fixed ? ' fixed' : ''), 'aria-current': String(S.sel === el.id),
        'aria-label': nameOf(el) + (fixed ? ' (fixed by the layout)' : ''), title: fixed ? 'Fixed by the layout: it can change order but not be selected' : nameOf(el) },
        h('span', { class:'lyr-grip', 'aria-hidden':'true' }),
        h('span', { class:'lyr-art' }, c ? cloneCanvas(c) : h('span', {}, nameOf(el))));
      row.addEventListener('click', () => { if (fixed) return; S.sel = el.id; renderInspector(); render(); });
      row.addEventListener('keydown', e => {
        if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
        e.preventDefault(); e.stopPropagation();
        const i = S.els.indexOf(el), j = e.key === 'ArrowUp' ? i + 1 : i - 1;
        if (S.els[j]) move(el.id, S.els[j].id, e.key === 'ArrowUp');
      });
      // hide and lock, for anything the layout doesn't hold fixed
      const tool = (on, label, offIcon, onIcon, fn) => { const b = h('button', { type:'button', class:'lyr-tool', 'aria-pressed': String(on), 'aria-label': label, title: label }); b.innerHTML = on ? onIcon : offIcon; b.addEventListener('click', e => { e.stopPropagation(); fn(); }); return b; };
      const tools = fixed || typeof setHidden !== 'function' ? null : h('span', { class:'lyr-tools' },
        tool(!!el.hidden, el.hidden ? 'Show it' : 'Hide it (not drawn or downloaded)', EYE, EYE_OFF, () => setHidden(el, !el.hidden)),
        tool(!!el.ulock, el.ulock ? 'Unlock it' : 'Lock it in place', LOCK_OPEN, LOCK, () => setLock(el, !el.ulock)));
      const li = h('li', { 'data-id': el.id, draggable:'true', class: el.hidden ? 'is-hidden' : '' }, row, fixed ? h('span', { class:'lyr-tag' }, 'Fixed') : null, tools);
      li.addEventListener('dragstart', e => { dragId = el.id; li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', el.id); } catch {} });
      li.addEventListener('dragend', () => { dragId = null; list.querySelectorAll('li').forEach(n => n.classList.remove('dragging', 'drop-above', 'drop-below')); });
      li.addEventListener('dragover', e => {
        if (!dragId || dragId === el.id) return;
        e.preventDefault(); e.dataTransfer.dropEffect = 'move';
        const r = li.getBoundingClientRect(), above = e.clientY < r.top + r.height / 2;
        list.querySelectorAll('li').forEach(n => n.classList.remove('drop-above', 'drop-below'));
        li.classList.add(above ? 'drop-above' : 'drop-below');
      });
      li.addEventListener('drop', e => {
        if (!dragId || dragId === el.id) return;
        e.preventDefault();
        const r = li.getBoundingClientRect();
        move(dragId, el.id, e.clientY < r.top + r.height / 2);     // higher in the list = in front
      });
      return li;
    }));
    if (focusId) list.querySelector(`li[data-id="${CSS.escape(focusId)}"] .lyr-row`)?.focus();
  }
  const ICON = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const EYE = ICON('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
  const EYE_OFF = ICON('<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>');
  const LOCK = ICON('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>');
  const LOCK_OPEN = ICON('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>');
  const cloneCanvas = c => { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.style.width = c.style.width; n.getContext('2d').drawImage(c, 0, 0); return n; };

  // put a piece just in front of (or behind) another; a card takes its words along
  function move(id, targetId, inFront){
    const el = byId(id), t = byId(targetId); if (!el || !t || el === t) return;
    const block = [el, ...(el.type === 'shape' ? (el.kids || []).map(byId).filter(k => k && S.els.includes(k)) : [])]
      .sort((a, b) => S.els.indexOf(a) - S.els.indexOf(b));
    if (block.includes(t)) return;
    pushUndo();
    const rest = S.els.filter(e => !block.includes(e));
    rest.splice(rest.indexOf(t) + (inFront ? 1 : 0), 0, ...block);
    S.els.splice(0, S.els.length, ...rest);
    render(); renderInspector(); try { persist(); } catch {}
  }

  // the list follows the graphic: a short pause after changes, so dragging stays smooth
  const _render = render;
  render = function(){ _render.apply(this, arguments); if (!panel.hidden) { clearTimeout(timer); timer = setTimeout(fill, 180); } };
})();
