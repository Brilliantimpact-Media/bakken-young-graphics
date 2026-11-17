// ---------- sharpening and soft photos (shared) ----------
// A Sharpen slider in the photo bar for the selected photo (or the background photo): an unsharp
// mask, worked out once per photo and strength and kept, so dragging and redrawing stay quick. It
// applies on the canvas and in the downloaded graphic. The bar also says when a photo looks a
// little soft. Library photos measured as soft (src/shared/sharpness.py for the built-in ones, the
// calendar's Photo library for uploads) are labelled Soft and count as `weak`, so automatic picks
// leave them out; they can still be picked by hand.
(() => {
  const SOFT = 100, SOFTISH = 250;     // keep in step with src/shared/sharpness.py
  const css = document.createElement('style');
  css.textContent = `
.sharp-ctl{display:flex;align-items:center;gap:8px;flex-basis:100%;flex-wrap:wrap}
.sharp-ctl label{font-weight:700}
.sharp-ctl input[type=range]{flex:1;min-width:100px;max-width:260px}
.sharp-ctl .soft-note{color:#b37f00;font-weight:600}
.res .soft{position:absolute;left:4px;top:4px;background:rgba(179,127,0,.92);color:#fff;font-size:10px;font-weight:700;padding:1px 6px;border-radius:99px;letter-spacing:.03em}`;
  document.head.append(css);

  // ---------- the sharpened copy of a photo ----------
  const cache = new Map();             // photo + strength -> canvas
  function sharpened(img, amount){
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return img;
    const a = Math.round(Math.min(1, amount) * 10) / 10;
    if (!a) return img;
    const key = (img.currentSrc || img.src || '') + '|' + iw + 'x' + ih + '|' + a;
    if (cache.has(key)) return cache.get(key);
    const k = Math.min(1, 2200 / Math.max(iw, ih)), w = Math.round(iw * k), h = Math.round(ih * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, h);
    let src;
    try { src = g.getImageData(0, 0, w, h); } catch { cache.set(key, img); return img; }   // a photo from another site can't be read
    // the blurred copy: the browser's own blur where it has one, otherwise a 3 by 3 average
    const r = Math.max(1, Math.max(w, h) / 1100);
    const b = document.createElement('canvas'); b.width = w; b.height = h;
    const bg = b.getContext('2d', { willReadFrequently: true });
    let blur = null;
    if ('filter' in bg) { bg.filter = 'blur(' + r.toFixed(2) + 'px)'; bg.drawImage(c, 0, 0); blur = bg.getImageData(0, 0, w, h).data;
      if (blur[0] === 0 && blur[3] === 0 && src.data[3] !== 0) blur = null; }
    const s = src.data;
    if (!blur) {
      blur = new Uint8ClampedArray(s.length);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let ch = 0; ch < 3; ch++) {
        let sum = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= h || xx >= w) continue; sum += s[(yy * w + xx) * 4 + ch]; n++; }
        blur[(y * w + x) * 4 + ch] = sum / n;
      }
    }
    // unsharp mask: push each pixel away from its blurred neighbourhood; small differences
    // (grain, sensor noise) are left alone so they don't turn into speckle
    const strength = a * 1.6, floor = 2;
    for (let i = 0; i < s.length; i += 4) for (let ch = 0; ch < 3; ch++) {
      const d = s[i + ch] - blur[i + ch];
      if (d > floor || d < -floor) s[i + ch] = s[i + ch] + d * strength;
    }
    g.putImageData(src, 0, 0);
    c.naturalWidth = iw; c.naturalHeight = ih;      // drawn at the photo's own proportions, like the photo
    if (cache.size > 24) cache.delete(cache.keys().next().value);
    cache.set(key, c);
    return c;
  }

  // ---------- how soft a photo is: the same measure as sharpness.py ----------
  const scores = new Map();
  function scoreOf(img){
    const id = img.currentSrc || img.src || '';
    if (scores.has(id)) return scores.get(id);
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const k = Math.min(1, 800 / Math.max(iw, ih)), w = Math.max(8, Math.round(iw * k)), h = Math.max(8, Math.round(ih * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
    let d; try { d = g.getImageData(0, 0, w, h).data; } catch { scores.set(id, null); return null; }
    const grey = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) grey[i] = Math.round(d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114);
    const cells = [];
    for (let ci = 0; ci < 4; ci++) for (let cj = 0; cj < 4; cj++) {
      const x0 = Math.max(1, Math.floor(ci * w / 4) + 2), x1 = Math.min(w - 1, Math.floor((ci + 1) * w / 4) - 2);
      const y0 = Math.max(1, Math.floor(cj * h / 4) + 2), y1 = Math.min(h - 1, Math.floor((cj + 1) * h / 4) - 2);
      let n = 0, sum = 0, sq = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * w + x;
        const v = Math.max(0, Math.min(255, grey[i - 1] + grey[i + 1] + grey[i - w] + grey[i + w] - 4 * grey[i] + 128));
        n++; sum += v; sq += v * v;
      }
      if (n) cells.push(sq / n - (sum / n) ** 2);
    }
    cells.sort((x, y) => y - x);
    const sc = cells.length ? Math.round(cells.slice(0, 3).reduce((x, y) => x + y, 0) / Math.min(3, cells.length) * 10) / 10 : null;
    scores.set(id, sc);
    return sc;
  }
  window.photoSharpness = scoreOf;      // the calendar's Photo library measures uploads with this

  // ---------- drawing: the selected strength, for framed photos and the background ----------
  if (typeof drawImageEl === 'function' && typeof IMG !== 'undefined' && IMG.lib) {
    const _drawImageEl = drawImageEl;
    drawImageEl = function(c, el){
      const orig = el && el.sharp && IMG.lib[el.src];
      if (!orig) return _drawImageEl.apply(this, arguments);
      IMG.lib[el.src] = sharpened(orig, el.sharp);
      try { return _drawImageEl.apply(this, arguments); } finally { IMG.lib[el.src] = orig; }
    };
  }
  if (typeof drawBackground === 'function') {
    const _drawBackground = drawBackground;
    drawBackground = function(){
      const orig = S.bg && S.bg.sharp && IMG.bg;
      if (!orig) return _drawBackground.apply(this, arguments);
      IMG.bg = sharpened(orig, S.bg.sharp);
      try { return _drawBackground.apply(this, arguments); } finally { IMG.bg = orig; }
    };
  }

  // ---------- the slider, in the photo bar ----------
  const libEntry = url => typeof LIB !== 'undefined' && url ? LIB.find(p => p.url === url) : null;
  function target(){
    const el = S.sel && byId(S.sel);
    // keyed by the photo too, so swapping the photo brings its own soft note
    if (el && el.type === 'image' && IMG.lib && IMG.lib[el.src]) return { key: el.id + '|' + el.src, el, get: () => el.sharp || 0, set: v => { el.sharp = v; }, img: IMG.lib[el.src], entry: libEntry(el.src) };
    if (!el && IMG.bg && (!S.bg.kind || S.bg.kind === 'photo')) return { key: 'bg|' + (IMG.bg.currentSrc || IMG.bg.src || ''), get: () => S.bg.sharp || 0, set: v => { S.bg.sharp = v; }, img: IMG.bg, entry: IMG.src && IMG.src.url ? libEntry(IMG.src.url) || IMG.src : null };
    return null;
  }
  let burst = 0;
  function syncSharp(){
    const bar = document.getElementById('photoBar'); if (!bar || bar.hidden) return;
    const t = target(); if (!t) return;
    const row = bar.querySelector('.sharp-ctl');
    if (row && row.dataset.key === t.key) { const r = row.querySelector('input'); if (document.activeElement !== r) { r.value = Math.round(t.get() * 100); row.querySelector('.pct').textContent = r.value + '%'; } return; }
    if (row) row.remove();
    const known = t.entry && typeof t.entry.sharp === 'number' ? t.entry.sharp : null;
    const sc = known != null ? known : scoreOf(t.img);
    const id = 'sharp-' + (t.el ? t.el.id : 'bg');
    const range = h('input', { type:'range', id, min:'0', max:'100', step:'10', value: String(Math.round(t.get() * 100)), 'aria-describedby': id + '-note' });
    const pct = h('span', { class:'pct' }, range.value + '%');
    range.addEventListener('input', () => {
      if (Date.now() - burst > 700) pushUndo(); burst = Date.now();
      t.set(range.value / 100); pct.textContent = range.value + '%'; render();
      try { persist(); } catch {}
    });
    const soft = sc != null && sc < SOFTISH;
    bar.append(h('div', { class:'sharp-ctl', 'data-key': t.key },
      h('label', { for: id }, 'Sharpen'), range, pct,
      h('span', { class: soft ? 'soft-note' : 'hint', id: id + '-note' },
        soft ? (sc < SOFT ? 'This photo is soft. Sharpen helps a little; a clearer photo is better.' : 'Looks a little soft. Try Sharpen at 40 to 60%.')
             : 'For a slightly blurry photo')));
  }
  const _render = render;
  render = function(){ _render.apply(this, arguments); syncSharp(); };

  // ---------- the library: soft photos are labelled and left out of automatic picks ----------
  if (typeof renderResults === 'function' && typeof LIB !== 'undefined') {
    const _renderResults = renderResults;
    renderResults = function(){
      for (const p of LIB) if ((p.tags || []).includes('soft') && !p.tags.includes('weak')) p.tags.push('weak');
      const out = _renderResults.apply(this, arguments);
      const soft = new Map(LIB.filter(p => (p.tags || []).includes('soft')).map(p => [p.tiny || p.url, p]));
      if (soft.size) document.querySelectorAll('#results .res').forEach(d => {
        const im = d.querySelector('img'), p = im && soft.get(im.getAttribute('src'));
        if (p && !d.querySelector('.soft')) d.append(h('span', { class:'soft', title:'This photo is soft (blurry), so automatic picks skip it. You can still use it; Sharpen helps a little.' }, 'Soft'));
      });
      return out;
    };
  }
})();
