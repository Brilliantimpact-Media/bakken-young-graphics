// ---------- Brilliant Impact layouts ----------
// From their Canva designs (November 2026). Every page carries their logo low on the left with the
// thin blue-to-purple line running from it to the edge. Words are grey Titillium capitals, with one
// accent phrase in purple marker on a teal brush highlight; quotes are a soft serif.
// Which page each layout starts on (art/pages, drawn by make-art.py)
const TEMPLATE_PAGE = { headline:'lowpoly', list:'lavender', quote:'grain-lines', note:'pastel', photo:'lowpoly', collage:'paper', logo:'lowpoly' };
const INK = '#5b5b5b', PURPLE = '#7f54c2', BLUE = '#0595ce';
function fitH(el, maxH, minSize){ while (bbox(ctx, el).h > maxH && el.size > minSize) el.size *= 0.94; return el; }
// the footer: the logo low on the left and the line running from it to the right edge
function footer(dark){
  const w = W(), h = H(), off = S.logoOff || {}, out = [];
  const lw = 0.3*w, lx = 0.045*w, lh = lw*markAspect('lockup'), ly = h - 0.035*h - lh;
  if (!off['logo-foot']) out.push(logoEl({ id:'logo-foot', auto:'foot', variant: dark ? 'lockup-white' : 'lockup', x:lx, y:ly, w:lw }));
  if (!off['line-foot']) out.push({ id:'line-foot', auto:'foot', type:'sticker', name:'footer-line', x:lx + lw + 0.02*w, y:ly + lh*0.48, w:w - (lx + lw + 0.02*w), rot:0 });
  return out;
}
const darkPage = () => S.bg.kind === 'photo' || ['grain', 'grain-lines'].includes(S.bg.ground);

function layout(){
  const w = W(), h = H(), u = U();
  const els = [], T = S.template, m = 0.075*w;
  // stickers and logos placed by hand stay where they are; the footer is rebuilt with the page
  const kept = (S.els || []).filter(e => (e.type === 'sticker' || e.type === 'logo') && !e.auto);
  const solid = { noShade:true }, dark = darkPage();
  const foot = footer(dark), floor = h - 0.13*h;

  if (T === 'headline' || T === 'photo' || T === 'logo') {
    // their carousel cover: a brush arrow leading into big grey capitals, one phrase in purple marker
    if (T !== 'logo') {
      const hl = byId('headline')?.text ?? 'Ready to fix the';
      const sb = byId('sub')?.text ?? (byId('headline') ? '' : 'gap?');
      const ink = dark ? '#ffffff' : INK;
      const t = text('headline', hl, Object.assign({ x:m*1.3, y:0, w:w - m*2.3, size:150*u, font:'display', weight:700, align:'left', lh:0.98, upper:true, color:ink }, solid));
      fitH(t, 0.42*h, 54*u);
      const s = sb ? text('sub', sb, Object.assign({ x:m*1.3, y:0, w:w - m*2.3, size:120*u, font:'hand', weight:400, italic:false, align:'left', lh:1.05, upper:true, color: dark ? '#ffffff' : PURPLE, shade:{ style: dark ? 'none' : 'brush', color:'#62cdd6', alpha:1, size:0.2 } }, solid)) : null;
      if (s) fitH(s, 0.18*h, 44*u);
      const th = bbox(ctx, t).h, sh = s ? bbox(ctx, s).h : 0, gap = s ? 10*u : 0;
      t.y = Math.max(0.1*h, (floor - th - sh - gap)/2 - 0.03*h);
      els.push(t);
      if (s) {
        s.y = t.y + th + gap;
        els.push(s);
      }
      els.push({ id:'arrow', auto:'page', type:'sticker', name:'arrow-blue', x:-0.07*w, y:t.y + Math.min(th, 0.12*h)*0.4, w:0.2*w, rot:0 });
    }
  }
  else if (T === 'quote') {
    // their gradient quote pages: big pink marks, white serif words, the name in marker under it
    const q = byId('quote')?.text ?? '“Great teams do not hold back with one another.”';
    const a = byId('attr')?.text ?? '';
    els.push({ id:'marks', auto:'page', type:'sticker', name:'quote-marks', x:w*0.62, y:0.06*h, w:0.28*w, rot:0 });
    const qt = text('quote', q, Object.assign({ x:m*1.2, y:0.2*h, w:w - m*2.4, size:72*u, font:'serif', weight:500, align:'left', lh:1.22, color:'#ffffff' }, solid));
    fitH(qt, 0.52*h, 30*u); els.push(qt);
    if (a) { const at = text('attr', a, Object.assign({ x:m*1.2, y:qt.y + bbox(ctx, qt).h + 30*u, w:w - m*2.4, size:46*u, font:'hand', weight:400, align:'right', lh:1.1, color:'#ffffff' }, solid)); els.push(at); }
  }
  else if (T === 'list') {
    // their tips carousel: the topic in blue marker, a line of grey type, three tips with arrows
    const hl = byId('headline')?.text ?? 'Time blocking';
    const sb = byId('sub')?.text ?? (byId('headline') ? '' : 'tips for business owners');
    const t = text('headline', hl, Object.assign({ x:m, y:0.08*h, w:w - m*2, size:110*u, font:'hand', weight:400, align:'center', lh:1.02, upper:true, color:BLUE }, solid));
    fitH(t, 0.2*h, 44*u); els.push(t);
    let y = t.y + bbox(ctx, t).h + 8*u;
    if (sb) { const s = text('sub', sb, Object.assign({ x:m, y, w:w - m*2, size:62*u, font:'display', weight:400, align:'center', lh:1.05, color:INK }, solid)); fitH(s, 0.14*h, 30*u); els.push(s); y += bbox(ctx, s).h; }
    const defaults = ['Sort tasks into important and urgent', 'Block time for your top priorities', 'Leave room for breaks'];
    const items = defaults.map((d, i) => byId('item-' + (i+1))?.text ?? d).filter(Boolean);
    const top = y + 0.05*h, rh = (floor - top - 0.02*h)/Math.max(1, items.length);
    items.forEach((tx, i) => {
      const ry = top + i*rh;
      els.push({ id:'num-' + (i+1), auto:'page', type:'sticker', name:'zigzag-teal', x:m*0.6, y:ry + rh*0.18, w:0.12*w, rot:0 });
      const it = text('item-' + (i+1), tx, Object.assign({ x:m*0.6 + 0.15*w, y:ry, w:w - m*1.6 - 0.15*w, size:50*u, font:'sans', weight:400, align:'left', lh:1.22, color:INK }, solid));
      fitH(it, rh*0.86, 26*u); it.y = ry + (rh - bbox(ctx, it).h)/2; els.push(it);
    });
  }
  else if (T === 'note') {
    // their pastel pages: a short line in serif with its key words in purple italics, sparkles and an orbit
    const hl = byId('headline')?.text ?? 'Anything worth having';
    const sb = byId('sub')?.text ?? (byId('headline') ? '' : 'takes time');
    els.push({ id:'orbit', auto:'page', type:'sticker', name:'orbit', x:0.08*w, y:0.24*h, w:0.84*w, rot:0 });
    const t = text('headline', hl, Object.assign({ x:m, y:0, w:w - m*2, size:104*u, font:'serif', weight:500, align:'center', lh:1.12, color:'#1d1d24' }, solid));
    fitH(t, 0.36*h, 44*u);
    const s = sb ? text('sub', sb, Object.assign({ x:m, y:0, w:w - m*2, size:104*u, font:'serif', weight:500, italic:true, align:'center', lh:1.12, color:PURPLE }, solid)) : null;
    if (s) { s.size = Math.min(s.size, t.size); fitH(s, 0.22*h, 40*u); }
    const th = bbox(ctx, t).h, sh = s ? bbox(ctx, s).h : 0;
    t.y = (floor - th - sh)/2; els.push(t);
    if (s) { s.y = t.y + th; els.push(s); }
    els.push({ id:'spark-1', auto:'page', type:'sticker', name:'sparkles', x:0.68*w, y:0.62*h, w:0.24*w, rot:0 });
    els.push({ id:'spark-2', auto:'page', type:'sticker', name:'sparkle', x:0.1*w, y:0.16*h, w:0.09*w, rot:0 });
  }

  // Collage photos are framed pieces, so each can be dragged, zoomed and moved in its frame
  const cellEls = [];
  if (T === 'collage' && S.bg.kind === 'collage' && S.bg.cells) {
    const boxes = collageCells(S.bg.grid || '2x2', w, h);
    S.bg.cells.forEach((c, i) => {
      const r = boxes[i]; if (!r || c.off) return;
      const had = (S.els || []).find(e => e.cell === i);
      if (had) { had.src = c.url; had.libId = c.id; cellEls.push(had); return; }
      cellEls.push({ id:'cell-' + i, type:'image', cell:i, src:c.url, libId:c.id, x:r[0], y:r[1], w:r[2], h:r[3], style:'polaroid', rot:(i % 2 ? 0.03 : -0.03), seed:c.seed, zoom:1, px:0, py:0 });
    });
  }
  els.unshift(...cellEls);
  // page stickers sit under the words they belong to
  const under = els.filter(e => e.type === 'sticker'); for (const n of under) { els.splice(els.indexOf(n), 1); els.unshift(n); }
  S.els = els.concat(foot, kept);
  S.sel = null;
}
function templateDefaults(){
  const key = S.template;
  if (S.frameFor !== key) {
    S.frameFor = key; S.wave = 'none'; S.logoOff = null;
    // a page layout opens on its own page; a photo stays a photo
    if (S.bg.kind !== 'photo' && S.bg.kind !== 'collage' && !S.bg.pageSet) S.bg.ground = TEMPLATE_PAGE[S.template] || 'lowpoly';
    S.els = (S.els || []).filter(e => !e.auto);
  }
}
