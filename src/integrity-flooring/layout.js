// Which frame each layout wears, from their 2026 posts: before/after photos carry the Integrity
// footer, product and showroom posts the header with the red band, and so on. Style letters are the art in
// integrity-flooring/art/waves (see make-art.py).
const TEMPLATE_FRAME = { band:'b', headline:'d', list:'d', photo:'c', note:'c', quote:'e', stage:'a', beforeafter:'a', collage:'a', logo:'a' };
// Logos are their own pieces, so each can be moved, swapped or deleted, and they follow the
// post's brand, not its layout: the feed is two businesses, and until they merge in March 2027 a
// graphic carries one of them only ('both' is kept for graphics made before that rule). Fractions
// of the page.
const LOGO_SPOTS = {
  integrity: {
    a:[['wordmark-white', .585, .845, .365]],
    b:[['wordmark', .05, .04, .50]],
    c:[['wordmark-white', .30, .845, .40]],
    d:[['wordmark', .05, .80, .42]],
    e:[['wordmark-white', .275, .79, .45]],
    r:[['lockup-white', .04, .917, .176]],    rq:[['lockup-white', .78, .917, .176]],
    g:[['lockup', .059, .904, .18]],          gt:[['lockup', .059, .047, .17]],
  },
  larrys: {
    a:[['mark-white', .60, .84, .35]],
    b:[['mark', .05, .035, .56]],
    c:[['mark-white', .29, .835, .42]],
    d:[['mark', .05, .79, .46]],
    e:[['mark-white', .275, .785, .45]],
    r:[['mark-white', .04, .03, .232]],       rq:[['mark-white', .72, .88, .232]],
    g:[['mark', .059, .875, .193]],           gt:[['mark', .059, .03, .193]],
  },
  both: {
    a:[['mark-white', .60, .745, .33], ['wordmark-white', .63, .86, .27]],   // stacked, clear of the big label on the left
    b:[['mark', .05, .035, .44], ['wordmark', .56, .05, .38]],
    c:[['mark-white', .12, .84, .30], ['wordmark-white', .52, .85, .36]],
    d:[['mark', .05, .80, .42], ['wordmark', .55, .81, .38]],
    e:[['mark-white', .10, .80, .34], ['wordmark-white', .52, .80, .38]],
    r:[['mark-white', .04, .03, .232], ['lockup-white', .04, .917, .176]],
    rq:[['mark-white', .50, .88, .232], ['lockup-white', .78, .917, .176]],
    g:[['lockup', .059, .904, .18], ['mark', .30, .875, .193]],
    gt:[['lockup', .059, .047, .17], ['mark', .28, .03, .17]],
  },
};
// Which logo spots a page uses in each look. The two newer looks set their logos by layout.
function logoKey(style, st, T){
  if (style === 'reveal') return T === 'quote' || T === 'note' ? 'rq' : 'r';
  if (style === 'gallery') return T === 'beforeafter' || T === 'quote' ? 'gt' : 'g';
  return st;
}
function wantsWave(part){
  const w = S.wave || 'both';
  return w === 'both' || w === part;
}
function newWaveEl(part){
  const st = S.waveStyle || 'a';
  const m = (WAVE && WAVE.styles && WAVE.styles[st] && WAVE.styles[st].parts[part]) || { y: part === 'top' ? 0 : 0.8 };
  return { id:'wave-' + part, type:'wave', part, style:st, x:0, y:m.y*H(), w:W(), flip:false };
}
function fitH(el, maxH, minSize){ while (bbox(ctx, el).h > maxH && el.size > minSize) el.size *= 0.94; return el; }

function layout(){
  const w = W(), h = H(), u = U();
  const els = [];
  const m = 0.075*w, T = S.template, L = LOOKS[S.look] || LOOKS.red;
  const st = S.waveStyle || 'a';
  const off = S.logoOff || {};
  // stickers and logos placed by hand stay where they are; the frame's own logos follow the frame
  const style = S.style || 'classic', spot = logoKey(style, st, T);
  const look = spot + ':' + (S.brand || 'integrity');
  const stickers = (S.els || []).filter(e => (e.type === 'sticker' && e.id !== 'slider') || (e.type === 'logo' && (!e.auto || e.auto === look)));
  ((LOGO_SPOTS[S.brand || 'integrity'] || LOGO_SPOTS.integrity)[spot] || []).forEach(([variant, x, y, lw], i) => {
    const id = 'logo-' + look.replace(':', '-') + i;
    if (off[id] || stickers.some(e => e.id === id)) return;
    stickers.push(logoEl({ id, auto:look, variant, x:x*w, y:y*h, w:lw*w }));
  });
  const frame = [];
  for (const part of ['top','bottom']) {
    if (!wantsWave(part)) continue;
    const had = (S.els || []).find(e => e.type === 'wave' && e.part === part);
    frame.push(had || newWaveEl(part));
  }
  FRAME = frame;

  // words on a solid piece of the frame never get the soft fade a headline on a photo gets
  const solid = { noShade:true };
  if (style === 'reveal') layoutReveal(els, stickers);
  else if (style === 'gallery') layoutGallery(els);
  else if (T === 'band' || T === 'headline' || T === 'list') {
    // the headline lives on a red band: at the foot of a product post, at the head of a promo
    const y0 = T === 'band' ? waveFloor(0, 1)*h : 0, y1 = T === 'band' ? h : waveCeiling(0, 1)*h;
    const hl = byId('headline')?.text ?? (T === 'band' ? 'Your floor, your way. We got it all.' : T === 'list' ? 'Flooring made easy' : 'New floors without the chaos');
    const sb = byId('sub')?.text ?? '';
    const t = text('headline', hl, Object.assign({ x:m*0.6, y:0, w:w - m*1.2, size:64*u, weight:800, align:'center', lh:1.14, upper:true, color:'#ffffff' }, solid));
    const s = sb ? text('sub', sb, Object.assign({ x:m*0.6, y:0, w:w - m*1.2, size:30*u, weight:500, align:'center', lh:1.24, color:'#ffffff' }, solid)) : null;
    const room = (y1 - y0)*0.84;
    fitH(t, s ? room*0.56 : room, 30*u); if (s) fitH(s, room*0.42, 20*u);
    const th = bbox(ctx, t).h, sh = s ? bbox(ctx, s).h + 10*u : 0;
    t.y = y0 + (y1 - y0 - th - sh)/2; els.push(t);
    if (s) { s.y = t.y + th + 10*u; els.push(s); }
  }
  if (T === 'list' && style === 'classic') {
    // their "Show up when we say we will" checklist: white rows under the band
    const defaults = ['Show up when we say we will', 'Treat your place like it’s ours', 'Fix things when something’s not right'];
    const top = (waveCeiling(0, 1) + 0.035)*h, floor = 0.76*h, gap = 0.022*h;
    const items = defaults.map((d, i) => byId('item-' + (i+1))?.text ?? d).filter(Boolean);
    const rh = Math.min(0.135*h, (floor - top - gap*(items.length - 1))/items.length);
    items.forEach((t, i) => {
      const id = 'item-' + (i+1), ry = top + i*(rh + gap), rx = m*0.8, rw = w - m*1.6;
      els.push({ id:'note-' + (i+1), type:'note', x:rx, y:ry, w:rw, h:rh, fill:'#ffffff', rot:0, tape:false, kids:[id, 'num-' + (i+1)] });
      els.push(text('num-' + (i+1), '✓', Object.assign({ x:rx + 22*u, y:ry + (rh - 62*u)/2, w:70*u, size:62*u, weight:800, align:'left', lh:1, color:RED }, solid)));
      const it = text(id, t, Object.assign({ x:rx + 100*u, y:0, w:rw - 130*u, size:40*u, weight:600, align:'left', lh:1.18, color:'#3a3335' }, solid));
      fitH(it, rh*0.8, 24*u); it.y = ry + (rh - bbox(ctx, it).h)/2; els.push(it);
    });
  }
  if (style !== 'classic') { /* laid out above */ }
  else if (T === 'photo') {
    // BEAUTIFUL / FLOORS THAT LAST: a huge word in red over the white fade, the rest beneath it
    const hl = byId('headline')?.text ?? 'Beautiful';
    const sb = byId('sub')?.text ?? (byId('headline') ? '' : 'Floors that last');
    const t = text('headline', hl, Object.assign({ x:m*0.6, y:0.03*h, w:w - m*1.2, size:190*u, font:'hand', weight:400, align:'center', lh:1.04, upper:true, color:L.accent }, solid));
    while (t.size > 70*u && (bbox(ctx, t).h > 0.21*h || wrapLines(ctx, t).length > 2 || wrapLines(ctx, t).some(l => { ctx.font = fontStr(t); return ctx.measureText(l).width > t.w; }))) t.size *= 0.94;
    els.push(t);
    if (sb) { const s = text('sub', sb, Object.assign({ x:m*0.6, y:t.y + bbox(ctx, t).h + 8*u, w:w - m*1.2, size:58*u, weight:800, align:'center', lh:1.1, upper:true, color:L.accent }, solid)); fitH(s, 0.09*h, 30*u); els.push(s); }
  }
  else if (T === 'stage' || T === 'beforeafter' || T === 'collage') {
    // the big italic word low on the left: Before, During, After
    const hl = byId('headline')?.text ?? (T === 'collage' ? '' : 'After');
    if (hl) {
      const t = text('headline', hl, { x:m*0.75, y:0, w:w*0.49, size:112*u, weight:800, italic:true, align:'left', lh:1.08, color:'#ffffff', shadow:true });
      fitH(t, 0.2*h, 40*u);
      t.y = 0.935*h - bbox(ctx, t).h; els.push(t);
    }
    if (T === 'beforeafter') {
      const ph = byId('photo');
      if (ph) {
        ph.w = 0.47*w; ph.h = ph.w*1.2; ph.x = 0.055*w; ph.y = 0.05*h; ph.style = 'plain'; ph.rot = ph.rot ?? -0.04; els.push(ph);
        els.push(text('sub', byId('sub')?.text ?? 'Before', { x:ph.x, y:ph.y + ph.h - 74*u, w:ph.w, size:58*u, weight:800, italic:true, align:'center', lh:1.05, color:'#ffffff', shadow:true }));
      }
    }
  }
  else if (T === 'quote') {
    // a five star review on the frosted panel (the stars have a num- id so the shared tidy-up keeps them)
    const q = byId('quote')?.text ?? '“We are so happy with Integrity Flooring! They did a wonderful job making our wood floors look like new!”';
    const a = byId('attr')?.text ?? '- A happy customer';
    const bot = waveCeiling(0, 1)*h - 0.03*h;
    els.push(text('num-0', '★★★★★', Object.assign({ x:m, y:0.045*h, w:w - m*2, size:84*u, weight:800, align:'center', lh:1, color:'#f4b400' }, solid)));
    const top = 0.045*h + 104*u;
    const qt = text('quote', q, Object.assign({ x:m*0.8, y:top, w:w - m*1.6, size:60*u, italic:true, weight:600, align:'center', lh:1.2, color:QUOTE_INK }, solid));
    const at = text('attr', a, Object.assign({ x:m, y:0, w:w - m*2, size:44*u, italic:true, weight:800, align:'center', lh:1.2, color:QUOTE_INK }, solid));
    fitH(qt, bot - top - 76*u, 26*u);
    at.y = top + bbox(ctx, qt).h + 18*u;
    els.push(qt, at);
  }
  else if (T === 'note') {
    // their thank-you card: a white card on the floor, red words, the red footer below
    const hl = byId('headline')?.text ?? 'Thank you';
    const sb = byId('sub')?.text ?? '';
    const nw = w*0.74, top = 0.09*h, floor = waveFloor(0, 1)*h - 0.05*h;
    const t = text('headline', hl, Object.assign({ x:0, y:0, w:nw*0.84, size:92*u, weight:800, align:'center', lh:1.1, upper:true, color:L.accent }, solid));
    const s = sb ? text('sub', sb, Object.assign({ x:0, y:0, w:nw*0.84, size:46*u, weight:700, italic:true, align:'center', lh:1.2, color:L.accent }, solid)) : null;
    fitH(t, (floor - top)*0.56, 40*u); if (s) fitH(s, (floor - top)*0.3, 24*u);
    const th = bbox(ctx, t).h, sh = s ? bbox(ctx, s).h + 26*u : 0, pad = 64*u;
    const nh = Math.min(floor - top, Math.max(0.3*h, th + sh + pad*2));
    const nx = (w - nw)/2, ny = top + (floor - top - nh)/2;
    els.push({ id:'note', type:'note', x:nx, y:ny, w:nw, h:nh, fill:S.noteFill || '#ffffff', rot:0, tape:false, kids: s ? ['headline','sub'] : ['headline'] });
    t.x = nx + nw*0.08; t.y = ny + (nh - th - sh)/2; els.push(t);
    if (s) { s.x = t.x; s.y = t.y + th + 26*u; els.push(s); }
  }

  // Collage photos are framed pieces, so each can be dragged, zoomed and moved in its frame
  const cellEls = [];
  if (T === 'collage' && S.bg.kind === 'collage' && S.bg.cells) {
    const boxes = collageCells(S.bg.grid || '2x2', w, h);
    S.bg.cells.forEach((c, i) => {
      const r = boxes[i]; if (!r || c.off) return;
      const had = (S.els || []).find(e => e.cell === i);
      if (had) { had.src = c.url; had.libId = c.id; cellEls.push(had); return; }
      cellEls.push({ id:'cell-' + i, type:'image', cell:i, src:c.url, libId:c.id, x:r[0], y:r[1], w:r[2], h:r[3],
                     style: style === 'gallery' ? 'bare' : 'plain', rot:0, seed:c.seed, zoom:1, px:0, py:0 });
    });
  }
  const notes = els.filter(e => e.type === 'note');           // notes render behind their own text
  for (const n of notes) { const i = els.indexOf(n); els.splice(i, 1); els.unshift(n); }
  els.unshift(...frame);                                      // the frame sits under the words
  els.unshift(...cellEls);                                    // and over a collage, which fills the page
  const big = els.findIndex(e => e.id === 'hero'); if (big > 0) els.unshift(els.splice(big, 1)[0]);
  const low = els.findIndex(e => e.id === 'photo'); if (low > 0 && style !== 'classic') els.splice(frame.length, 0, els.splice(low, 1)[0]);
  els.push(...stickers);
  S.els = els;
  S.sel = null;
}

// ---------- the Reveal look: a full photo and one huge line ----------
const FIT_W = (t, maxH, min) => {
  const tooWide = () => { ctx.font = fontStr(t); if ('letterSpacing' in ctx) ctx.letterSpacing = ((t.ls || 0)*t.size) + 'px';
    return wrapLines(ctx, t).some(l => ctx.measureText(t.upper ? l.toUpperCase() : l).width > t.w); };
  while (t.size > min && (bbox(ctx, t).h > maxH || tooWide())) t.size *= 0.95;
  return t;
};
function layoutReveal(els, stickers){
  const w = W(), h = H(), u = U(), T = S.template, m = 44*u, brand = S.brand || 'integrity';
  const small = (id, str, o) => text(id, str, Object.assign({ x:m, y:0, w:w - m*2, size:30*u, font:'inst', weight:600, align:'left', lh:1.3, color:'#ffffff', shadow:true, noShade:true }, o));
  const huge = (str, size, maxH) => FIT_W(text('headline', str, { x:m, y:0, w:w - m*2, size, font:'display', weight:800, align:'left', lh:0.9, upper:true, color:'#ffffff', shadow:true, noShade:true }), maxH, 56*u);
  // the words stop above a logo at the foot of the page, and run lower when it's up top
  const base = (brand === 'larrys' ? 0.955 : 0.895)*h;
  const hlText = byId('headline')?.text ?? (T === 'stage' ? 'After' : T === 'quote' ? 'Floors look brand new.' : T === 'logo' ? '' : 'Your floor, your way.');
  if (T === 'quote' || T === 'note') {
    let y = 0.05*h;
    if (T === 'quote') { els.push(text('num-0', '★★★★★', { x:m, y, w:w - m*2, size:52*u, weight:800, align:'left', lh:1, color:'#ffffff', noShade:true })); y += 96*u; }
    const t = huge(hlText, 268*u, 0.62*h); t.y = y; els.push(t);
    const q = T === 'quote' ? (byId('quote')?.text ?? '') : (byId('sub')?.text ?? '');
    const a = T === 'quote' ? (byId('attr')?.text ?? '') : '';
    if (q) { const qt = small(T === 'quote' ? 'quote' : 'sub', q, { y:0, w:w*0.66, size:28*u, weight:500, lh:1.34 }); fitH(qt, 0.17*h, 18*u); qt.y = 0.955*h - bbox(ctx, qt).h - (a ? 40*u : 0); els.push(qt); }
    if (a) els.push(small('attr', a, { y:0.955*h - 36*u, w:w*0.66, size:28*u }));
    return;
  }
  if (T === 'list') {
    const items = [1, 2, 3].map(i => [i, byId('item-' + i)?.text]).filter(x => x[1]);
    let y = base;
    for (const [i, s] of items.slice().reverse()) {
      const it = small('item-' + i, s, { x:m + 54*u, w:w - m*2 - 54*u, size:36*u }); fitH(it, 96*u, 22*u);
      y -= bbox(ctx, it).h + 14*u; it.y = y;
      els.push(it, small('num-' + i, '✓', { y, w:44*u, size:38*u, weight:600 }));
    }
    const t = huge(hlText, 170*u, 0.3*h); t.y = y - 24*u - bbox(ctx, t).h; els.push(t);
    return;
  }
  let y = base;
  const sb = byId('sub')?.text ?? '';
  if (sb && T !== 'beforeafter' && T !== 'logo') { const s = small('sub', sb, {}); fitH(s, 90*u, 20*u); y -= bbox(ctx, s).h; s.y = y; els.push(s); y -= 14*u; }
  if (hlText && T !== 'logo') { const t = huge(hlText, T === 'collage' ? 130*u : 214*u, T === 'collage' ? 0.26*h : 0.44*h); t.y = y - bbox(ctx, t).h; els.push(t); }
  if (T === 'beforeafter') {
    const ph = byId('photo');
    if (ph) {
      Object.assign(ph, { x:0, y:0, w:0.426*w, h, style:'bare', rot:0 }); els.push(ph);
      const top = brand === 'integrity' ? 44*u : 190*u;
      els.push(small('sub', byId('sub')?.text ?? 'Before', { y:top, w:0.36*w, size:26*u }));
      els.push(small('num-1', byId('num-1')?.text ?? 'After', { x:0.46*w, y:top, w:0.4*w, size:26*u }));
      const sl = (S.els || []).find(e => e.id === 'slider');
      stickers.push(Object.assign({ id:'slider', type:'sticker', name:'reveal-slider', w:72*u, rot:0, x:ph.w - 36*u, y:0 }, sl ? { x:sl.x, y:sl.y, w:sl.w } : {}));
    }
  }
}

// ---------- the Gallery look: warm white space, a clean grotesque and small labels ----------
function layoutGallery(els){
  const w = W(), h = H(), u = U(), T = S.template, pad = 64*u, gw = w - pad*2, brand = S.brand || 'integrity';
  const INK = '#1B1918', MUTE = '#4F4A45';
  const head = (str, size) => text('headline', str, { x:pad, y:0, w:gw, size, font:'inst', weight:600, align:'left', lh:1.02, ls:-0.03, color:INK, shadow:false, noShade:true });
  const mono = (id, str, o) => text(id, str, Object.assign({ x:pad, y:0, w:gw, size:20*u, font:'mono', weight:500, align:'left', lh:1.3, ls:0.06, upper:true, color:MUTE, shadow:false, noShade:true }, o));
  // the main photo is a piece on the page here, not the background, so it keeps its own crop
  const src = IMG.src && (IMG.src.url || IMG.src.data);
  const hero = (x, y, bw, bh) => { if (!src) return; const had = byId('hero'), same = had && had.src === src;
    els.push({ id:'hero', type:'image', src, libId:IMG.src.id, x, y, w:bw, h:bh, style:'bare', rot:0, zoom: same ? had.zoom : 1, px: same ? had.px : 0, py: same ? had.py : 0 }); };
  const kick = byId('num-2')?.text ?? '';
  const foot = brand === 'larrys' ? '212 Commercial St\nStillwater, MN' : 'Beautiful floors,\ndone right.';
  const hlText = byId('headline')?.text ?? (T === 'quote' ? 'Floors look brand new.' : T === 'logo' ? '' : 'Your floor, your way.');
  const footNote = () => { const f = mono('num-3', byId('num-3')?.text ?? foot, { align:'right' }); f.y = h - pad - bbox(ctx, f).h; els.push(f); };
  if (T === 'beforeafter') {
    const top = 170*u, ih = 760*u, g = 16*u, bw = (gw - g)*0.4, ph = byId('photo');
    if (kick) els.push(mono('num-2', kick, { align:'right', y:pad + 8*u }));
    if (ph) { Object.assign(ph, { x:pad, y:top, w:bw, h:ih, style:'bare', rot:0 }); els.push(ph); }
    hero(pad + bw + g, top, gw - g - bw, ih);
    els.push(mono('sub', byId('sub')?.text ?? 'Before', { y:top + ih + 14*u, w:bw, ls:0.08 }));
    els.push(mono('num-1', byId('num-1')?.text ?? 'After', { x:pad + bw + g, y:top + ih + 14*u, w:gw - g - bw, ls:0.08, color:RED }));
    const t = head(hlText, 98*u); t.y = top + ih + 70*u; fitH(t, h - t.y - pad, 44*u); els.push(t);
    return;
  }
  if (T === 'quote') {
    els.push(mono('num-2', kick || 'Five star review', { align:'right', y:pad + 18*u, ls:0.08, color:RED }));
    const t = head(hlText, 118*u); t.y = 190*u; fitH(t, 300*u, 54*u); els.push(t);
    let y = t.y + bbox(ctx, t).h + 34*u;
    const q = text('quote', byId('quote')?.text ?? '', { x:pad, y, w:gw*0.92, size:36*u, font:'inst', weight:500, align:'left', lh:1.32, color:'#3D3935', shadow:false, noShade:true });
    fitH(q, 280*u, 22*u); els.push(q); y += bbox(ctx, q).h + 24*u;
    const a = mono('attr', byId('attr')?.text ?? '', { y }); els.push(a); y += bbox(ctx, a).h + 26*u;
    hero(pad, y, gw, h - pad - y);
    return;
  }
  if (T === 'list') {
    const t = head(hlText, 84*u); t.y = pad; fitH(t, 210*u, 44*u); els.push(t);
    let y = t.y + bbox(ctx, t).h + 34*u;
    for (const i of [1, 2, 3]) {
      const s = byId('item-' + i)?.text; if (!s) continue;
      const it = text('item-' + i, s, { x:pad + 56*u, y, w:gw - 56*u, size:34*u, font:'inst', weight:500, align:'left', lh:1.22, color:INK, shadow:false, noShade:true });
      fitH(it, 92*u, 20*u); els.push(mono('num-' + i, '✓', { y, w:40*u, size:32*u, color:RED, upper:false })); els.push(it);
      y += bbox(ctx, it).h + 22*u;
    }
    const b = h - pad - 118*u; hero(pad, y + 8*u, gw, b - y - 8*u); footNote();
    return;
  }
  if (T === 'collage') { if (hlText) { const t = head(hlText, 72*u); t.y = 0.745*h; fitH(t, 0.13*h, 36*u); els.push(t); } footNote(); return; }
  if (T === 'note') {
    const t = head(hlText, 118*u); fitH(t, 0.46*h, 54*u); t.y = 0.42*h - bbox(ctx, t).h/2; els.push(t);
    const sb = byId('sub')?.text;
    if (sb) { const s = text('sub', sb, { x:pad, y:t.y + bbox(ctx, t).h + 34*u, w:gw*0.9, size:36*u, font:'inst', weight:500, align:'left', lh:1.32, color:'#3D3935', shadow:false, noShade:true }); fitH(s, 0.2*h, 22*u); els.push(s); }
    footNote();
    return;
  }
  if (T === 'photo') {
    const t = head(hlText, 118*u); t.y = pad; fitH(t, 0.3*h, 54*u); els.push(t);
    let y = t.y + bbox(ctx, t).h + 34*u;
    const sb = byId('sub')?.text; if (sb) { const s = mono('sub', sb, { y, ls:0.08 }); els.push(s); y += bbox(ctx, s).h + 26*u; }
    hero(pad, y, gw, h - pad - 118*u - y); footNote();
    return;
  }
  // band, headline, stage and photo-only: the picture, a small label, the line, and the sign-off
  const bottom = h - pad - 128*u;
  if (T === 'logo') { hero(pad, pad, gw, bottom - pad); footNote(); return; }
  const t = head(hlText, 98*u); fitH(t, 0.25*h, 44*u);
  const th = bbox(ctx, t).h, ky = bottom - th - (kick ? 46*u : 0);
  hero(pad, pad, gw, ky - 28*u - pad);
  if (kick) els.push(mono('num-2', kick, { y:ky, ls:0.08 }));
  t.y = bottom - th; els.push(t);
  footNote();
}

// A layout brings its own frame; a frame picked by hand stays until the layout changes.
function templateDefaults(){
  const style = S.style || 'classic';
  // the big words in Reveal sit on the photo itself, so a review or a card dims it to carry them
  S.bg.dim = style === 'reveal' && (S.template === 'quote' || S.template === 'note') ? 0.62 : 0;
  const key = S.template + ':' + style;
  if (S.frameFor !== key) {
    S.frameFor = key; S.waveStyle = style === 'reveal' ? 'r' : style === 'gallery' ? 'g' : TEMPLATE_FRAME[S.template] || 'a';
    S.wave = style === 'gallery' ? 'none' : 'both'; S.waveWas = null; S.logoOff = null; S.bg.pageSet = false;
    S.els = (S.els || []).filter(e => e.type !== 'wave');
  }
}
