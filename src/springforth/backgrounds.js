// ---------- Spring Forth art layer ----------
// Everything here comes from the 2026 Canva master: the real crumpled-paper and cork
// photographs, the wave frame and the stickers, all exported from the artwork itself.
const SKY = '#1cc1e0', DEEP = '#03a2c6', GOLD = '#ffc000', BRONZE = '#bb8a2d';
const GROUNDS = { paper:'Crumpled paper', torn:'Torn sky page', cork:'Cork board', sky:'Sky blue', deep:'Deep blue', mint:'Mint', cream:'Cream', ivory:'Ivory', gold:'Gold' };
// black is no longer offered (the team doesn't want it); COLOR_GROUNDS keeps it so older saved graphics still draw
// Their brand colours as page backgrounds (measured off the master: band #03a2c6, crest
// #1cc1e0, the note-card mint and cream, and the black of their summer posts). A whisper of
// the paper texture stays in them so they sit with the rest of the feed.
const COLOR_GROUNDS = { sky:'#1cc1e0', deep:'#03a2c6', mint:'#e5f4ee', cream:'#f4ede0', ivory:'#fbf8f1', gold:'#ffc000', black:'#151515' };
const DARK_GROUNDS = ['sky', 'deep', 'black'];
const isDarkGround = () => S.bg.kind !== 'photo' && DARK_GROUNDS.includes(S.bg.ground);
// the four taped cards, exported from Canva; the hex doubles as the card's id
const NOTE_FILLS = [['#e5f4ee','Mint'],['#f4ede0','Cream'],['#faece2','Peach'],['#00bcd1','Sky']];
const DARK_CARDS = ['#00bcd1'];                 // cards that need light writing on them
const TAPE_FILLS = ['#f8c97a','#bfe3f5','#cfe8cf','#f3e3c4'];
// The torn sky page (client export, 1080x1350, transparent around the tear) sits on the paper,
// lifted so its torn bottom edge clears the bottom wave. Fractions of the page height, measured
// with that lift: the sky between the cloud and the hills, and where the hills start.
const TORN = { lift:0.075, sky:[0.32, 0.55], hills:0.57, tear:[249/1350, 1162/1350] };
// A photo in the torn page sits in the tear itself: the art's own outline cuts it, so the
// crumpled paper and its torn edges stay as they are. tear is the window's top and bottom on the art.
function tornPhotoBox(w, h){ return { x:0, y:(TORN.tear[0] - TORN.lift)*h, w, h:(TORN.tear[1] - TORN.tear[0])*h }; }
let TORN_CUT = null;
function drawTornPhoto(ctx, img, x, y, cw, ch, crop){
  const art = IMG.tex.torn;
  if (!art) return drawCover(ctx, img, x, y, cw, ch, crop);
  const c = TORN_CUT || (TORN_CUT = document.createElement('canvas'));
  c.width = Math.max(1, Math.round(cw)); c.height = Math.max(1, Math.round(ch));
  const g = c.getContext('2d');
  drawCover(g, img, 0, 0, cw, ch, crop);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(art, -x, -TORN.lift*H() - y, W(), H());
  g.globalCompositeOperation = 'source-over';
  ctx.drawImage(c, x, y, cw, ch);
}
IMG.tex = {}; IMG.stickers = {}; IMG.notes = {}; IMG.waves = {}; let WAVE = null; let STICKERS = []; let NOTE_CARDS = [];

function loadArt(){
  const one = (src) => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  return Promise.all([
    one('art/paper.jpg').then(i => IMG.tex.paper = i),
    one('art/cork.jpg').then(i => IMG.tex.cork = i),
    one('art/torn-page.png').then(i => IMG.tex.torn = i),
    fetch('art/waves/index.json').then(r => r.json()).then(j => {
      WAVE = j;
      return Promise.all(Object.keys(j.styles).flatMap(st => Object.keys(j.styles[st].parts).map(part =>
        one('art/waves/' + st + '-' + part + '.png').then(im => { IMG.waves[st + '-' + part] = im; })
          // the bottom pieces also come without their logo, for when the logo is its own piece on top
          .then(() => part === 'bottom' ? Promise.all(['plain'].map(v => one('art/waves/' + st + '-bottom-' + v + '.png').then(im => { if (im) IMG.waves[st + '-bottom-' + v] = im; }))) : null))));
    }).catch(() => WAVE = null),
    fetch('art/notes/index.json').then(r => r.json()).then(list => {
      NOTE_CARDS = list;
      return Promise.all(list.map(d => {
        const rec = IMG.notes[d.name] = { meta:d };
        return one('art/notes/tape-' + d.name + '.png').then(i => { rec.tapeImg = i; });
      }));
    }).catch(() => { NOTE_CARDS = []; }),
    fetch('art/stickers/index.json').then(r => r.json()).then(list => {
      STICKERS = list;
      return Promise.all(list.map(d => one('art/stickers/' + d.file).then(i => { if (i) IMG.stickers[d.file.replace('.png','')] = i; })));
    }).catch(() => { STICKERS = []; }),
  ]);
}
function drawGround(ctx, w, h, style){
  if (style === 'torn') {
    drawGround(ctx, w, h, 'paper');
    if (IMG.tex.torn) ctx.drawImage(IMG.tex.torn, 0, -TORN.lift*h, w, h);
    return;
  }
  if (COLOR_GROUNDS[style]) {
    ctx.fillStyle = COLOR_GROUNDS[style]; ctx.fillRect(0, 0, w, h);
    const tex = IMG.tex.paper;
    if (tex) {
      const dark = DARK_GROUNDS.includes(style), s = Math.max(w/tex.naturalWidth, h/tex.naturalHeight);
      ctx.save(); ctx.globalAlpha = dark ? 0.10 : 0.22; ctx.globalCompositeOperation = dark ? 'soft-light' : 'multiply';
      ctx.drawImage(tex, (w - tex.naturalWidth*s)/2, (h - tex.naturalHeight*s)/2, tex.naturalWidth*s, tex.naturalHeight*s);
      ctx.restore();
    }
    return;
  }
  const im = IMG.tex[style === 'cork' ? 'cork' : 'paper'];
  if (!im) { ctx.fillStyle = style === 'cork' ? '#c9a36b' : '#f7f6f3'; ctx.fillRect(0,0,w,h); return; }
  const s = Math.max(w/im.naturalWidth, h/im.naturalHeight);
  const dw = im.naturalWidth*s, dh = im.naturalHeight*s;
  ctx.drawImage(im, (w-dw)/2, (h-dh)/2, dw, dh);
}

// ---------- the wave frame ----------
// Exported from Canva as transparent PNGs \u2014 two styles, each with a top and a bottom
// piece, the bottom of style A carrying the site lockup and the gold hairline. They are
// ordinary elements on the page: drag them, resize them, swap the style, flip them or
// delete them like anything else.
let FRAME = [];                     // the frame pieces for the layout pass in flight
function wavePart(el){ return (el.style || 'a') + '-' + (el.part || 'bottom'); }
// el.bare: 'plain' shows the footer without its logo (shield and website), for when the logo is
// its own piece on top
function waveImg(el){ return (el.bare && IMG.waves[wavePart(el) + '-' + el.bare]) || IMG.waves[wavePart(el)] || null; }
function waveMeta(el){
  const st = WAVE && WAVE.styles && WAVE.styles[el.style || 'a'];
  return (st && st.parts[el.part || 'bottom']) || null;
}
function waveAspect(el){ const im = waveImg(el); return im ? im.naturalHeight/im.naturalWidth : 0.2; }
function drawWave(ctx, el){
  const im = waveImg(el); if (!im) return;
  const hh = el.w * waveAspect(el);
  ctx.save();
  if (el.flip) { ctx.translate(el.x, el.y + hh); ctx.scale(1, -1); ctx.drawImage(im, 0, 0, el.w, hh); }
  else ctx.drawImage(im, el.x, el.y, el.w, hh);
  ctx.restore();
}
// Where the frame's ink actually reaches on the page, so layouts can keep clear of it.
// It reads the placed elements, so moving or resizing a wave moves the content with it.
function edgeAt(arr, fx){
  if (!arr) return null;
  const v = arr[Math.max(0, Math.min(arr.length-1, Math.round(fx*(arr.length-1))))];
  return v == null ? null : v;
}
function waveEdge(x0, x1, which){
  const h = H(), w = W();
  let best = which === 'floor' ? 1 : 0;
  for (const el of (FRAME.length ? FRAME : (S.els || []))) {
    if (el.type !== 'wave') continue;
    const m = waveMeta(el); if (!m) continue;
    const scale = el.w / w, hh = el.w * waveAspect(el);
    const isTop = (el.part === 'top') !== !!el.flip;
    for (let f = Math.max(0,x0); f <= Math.min(1,x1); f += 0.006) {
      // where this column of the page falls inside the piece
      const fx = (f*w - el.x) / (el.w || 1);
      if (fx < 0 || fx > 1) continue;
      const e = edgeAt(m.edge, el.flip ? 1 - fx : fx);
      if (e == null) continue;
      const local = (e - m.y) / (m.h || 1);                 // 0..1 down the piece
      const yOn = (el.y + (el.flip ? (1-local) : local) * hh) / h;
      if (which === 'floor') { if (!isTop) best = Math.min(best, yOn); }
      else if (isTop) best = Math.max(best, yOn);
    }
  }
  return which === 'floor' ? best : best;
}
function waveFloor(x0, x1){ const v = waveEdge(x0, x1, 'floor'); return v >= 1 ? 0.94 : v; }
function waveCeiling(x0, x1){ const v = waveEdge(x0, x1, 'ceiling'); return v <= 0 ? 0.02 : v; }

// ---------- stickers ----------
// The hand-drawn marks from their sticker sheet. They are placed by hand, never scattered.
function drawSticker(ctx, el){
  const im = IMG.stickers[el.name]; if (!im) return;
  ctx.save();
  const hh = el.w * (im.naturalHeight/im.naturalWidth);
  ctx.translate(el.x + el.w/2, el.y + hh/2); ctx.rotate(el.rot || 0); ctx.translate(-el.w/2, -hh/2);
  ctx.drawImage(im, 0, 0, el.w, hh);
  ctx.restore();
}
function stickerAspect(el){ const im = IMG.stickers[el.name]; return im ? im.naturalHeight/im.naturalWidth : 1; }


// ---------- notes, tape, framed photos ----------
function drawTape(ctx, cx, cy, len, rot, fill){
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot||0);
  ctx.fillStyle = fill || TAPE_FILLS[0];
  ctx.globalAlpha = 0.92; ctx.fillRect(-len/2, -len*0.155, len, len*0.31);
  ctx.restore();
}
// The cards come from Spring Forth's own sheet. The card itself is a flat rectangle with a
// soft drop shadow, which canvas reproduces exactly — stretching the photograph of it just
// leaves nine-slice seams. The tape is the part with character, so that is the real artwork,
// drawn on top at the size and offset measured off the sheet. The cork notepad, which has
// ruled lines and a pin, still uses the drawn version below.
function cardFor(el){
  const meta = NOTE_CARDS.find(c => c.fill === (el.fill || '').toLowerCase());
  if (!meta || el.tape === false || el.lines) return null;
  const rec = IMG.notes[meta.name];
  return { meta, tape: rec && rec.tapeImg };
}
// How far the tape hangs down into the card, for a card of this width. The torn strip on
// the cyan card reaches about a fifth of the way down, so writing has to start below it.
function tapeDepth(fill, cardW){
  const meta = NOTE_CARDS.find(c => c.fill === (fill || '').toLowerCase());
  if (!meta || !meta.tape) return 0;
  const tw = meta.tape.wf*cardW;
  return Math.max(0, meta.tape.top*cardW + tw*(meta.tape.h/meta.tape.w));
}
function drawNote(ctx, el){
  ctx.save();
  ctx.translate(el.x + el.w/2, el.y + el.h/2); ctx.rotate(el.rot || 0); ctx.translate(-el.w/2, -el.h/2);
  const card = cardFor(el);
  ctx.shadowColor = 'rgba(40,40,40,0.26)'; ctx.shadowBlur = el.w*0.055; ctx.shadowOffsetY = el.w*0.014;
  ctx.fillStyle = (card ? card.meta.fill : el.fill) || '#e5f4ee';
  ctx.beginPath(); ctx.roundRect(0, 0, el.w, el.h, el.w*0.012); ctx.fill();
  ctx.shadowColor = 'transparent';
  if (el.lines) {
    ctx.strokeStyle = 'rgba(110,145,168,0.32)'; ctx.lineWidth = Math.max(1, el.w*0.004);
    for (let y = el.h*0.20; y < el.h*0.93; y += el.h*0.098) { ctx.beginPath(); ctx.moveTo(el.w*0.07, y); ctx.lineTo(el.w*0.93, y); ctx.stroke(); }
  }
  if (card && card.tape) {
    const t = card.meta.tape, tw = t.wf*el.w, th = tw * (t.h/t.w);
    ctx.drawImage(card.tape, t.cx*el.w - tw/2, t.top*el.w, tw, th);
  } else if (el.tape !== false) {
    drawTape(ctx, el.w/2, 0, el.w*0.30, -(el.rot||0)*0.7, el.tapeFill);
  }
  if (el.pin) {
    const px = el.w/2, py = el.h*0.045, pr = el.w*0.032;
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(px+pr*0.35, py+pr*0.5, pr*0.95, pr*0.5, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = el.pin; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(px-pr*0.3, py-pr*0.3, pr*0.33, 0, Math.PI*2); ctx.fill();
  }
  ctx.restore();
}
// The tape is its own piece on the page, so it can be moved, resized, turned or taken off
// apart from its card (moving the card still carries it along). A note that asks for tape
// gets one made the first time it is drawn: the torn strip off their sheet where the card
// has one, a plain strip where it doesn't, in the same spot the card used to paint it.
function tapeFor(note){
  const card = cardFor(note), rot = note.rot || 0;
  let w, h, lx, ly, art = null, r = rot;
  if (card && card.tape) { const t = card.meta.tape; w = t.wf*note.w; h = w*(t.h/t.w); lx = t.cx*note.w; ly = t.top*note.w + h/2; art = card.meta.name; }
  else { w = note.w*0.30; h = w*0.31; lx = note.w/2; ly = 0; r = rot*0.3; }
  // from the card's own tilted frame to the page
  const dx = lx - note.w/2, dy = ly - note.h/2, c = Math.cos(rot), s = Math.sin(rot);
  const cx = note.x + note.w/2 + dx*c - dy*s, cy = note.y + note.h/2 + dx*s + dy*c;
  return { id:note.id + '-tape', type:'tape', art, fill:note.tapeFill || TAPE_FILLS[0], x:cx - w/2, y:cy - h/2, w, h, rot:r };
}
function detachTapes(){
  for (let i = 0; i < S.els.length; i++) {
    const n = S.els[i];
    if (n.type !== 'note' || n.tape === false) continue;
    const t = tapeFor(n);
    n.tape = false; n.kids = [...(n.kids || []).filter(id => id !== t.id), t.id];
    if (!byId(t.id)) S.els.splice(i + 1, 0, t);        // over the card, under its writing
  }
}
// a fresh tape for a card in place of whatever tape it had, or (on = false) none at all
function retape(note, on = true){
  const old = new Set((note.kids || []).filter(id => byId(id)?.type === 'tape'));
  S.els = S.els.filter(e => !old.has(e.id));
  note.kids = (note.kids || []).filter(id => !old.has(id));
  note.tape = on; detachTapes();
}
function drawTapeEl(ctx, el){
  const im = el.art && IMG.notes[el.art] && IMG.notes[el.art].tapeImg;
  ctx.save(); ctx.translate(el.x + el.w/2, el.y + el.h/2); ctx.rotate(el.rot || 0);
  if (im) ctx.drawImage(im, -el.w/2, -el.h/2, el.w, el.h);
  else { ctx.globalAlpha = 0.92; ctx.fillStyle = el.fill || TAPE_FILLS[0]; ctx.fillRect(-el.w/2, -el.h/2, el.w, el.h); }
  ctx.restore();
}
// crop: { zoom, px, py } — how far the photo is zoomed inside its frame and nudged off centre
function coverFit(img, cw, ch, zoom){
  const iw = img.naturalWidth, ih = img.naturalHeight, s = Math.max(cw/iw, ch/ih) * Math.max(1, zoom || 1);
  const dw = iw*s, dh = ih*s;
  return { dw, dh, mx:(dw-cw)/2, my:(dh-ch)/2 };
}
function drawCover(ctx, img, x, y, cw, ch, crop){
  const f = coverFit(img, cw, ch, crop && crop.zoom);
  const ox = Math.max(-f.mx, Math.min(f.mx, (crop && crop.px) || 0));
  const oy = Math.max(-f.my, Math.min(f.my, (crop && crop.py) || 0));
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, cw, ch); ctx.clip(); ctx.drawImage(img, x + (cw-f.dw)/2 + ox, y + (ch-f.dh)/2 + oy, f.dw, f.dh); ctx.restore();
}
function drawFramedPhoto(ctx, img, x, y, cw, ch, style, rot, seed, crop){
  if (style === 'torn') return drawTornPhoto(ctx, img, x, y, cw, ch, crop);
  if (STYLED_PHOTOS.includes(style)) return drawStyledPhoto(ctx, img, x, y, cw, ch, style, rot, crop);
  let s = (Math.abs(seed||3)*9301+49297) % 233280 || 5; const rnd = () => (s = (s*9301+49297) % 233280) / 233280;
  ctx.save();
  ctx.translate(x + cw/2, y + ch/2); ctx.rotate(rot || 0); ctx.translate(-cw/2, -ch/2);
  const pad = style === 'polaroid' ? cw*0.05 : cw*0.026;
  const bottom = style === 'polaroid' ? cw*0.16 : pad;
  ctx.shadowColor = 'rgba(40,40,40,0.30)'; ctx.shadowBlur = cw*0.045; ctx.shadowOffsetY = cw*0.011;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-pad, -pad, cw + pad*2, ch + pad + bottom);
  ctx.shadowColor = 'transparent';
  drawCover(ctx, img, 0, 0, cw, ch, crop);
  if (style === 'tape') {
    drawTape(ctx, 0, 0, cw*0.28, -0.62 + rnd()*0.16, TAPE_FILLS[3]);
    drawTape(ctx, cw, ch, cw*0.28, -0.62 + rnd()*0.16, TAPE_FILLS[3]);
  }
  ctx.restore();
}
// A framed photo is its own shape (el.h) when it came from a collage cell, otherwise the
// photo's own proportions. Either way it can be zoomed and moved inside the frame.
function imageH(el){ return el.h || el.w * imageAspect(el); }
function drawImageEl(ctx, el){
  const im = IMG.lib[el.src]; if (!im) return;
  drawFramedPhoto(ctx, im, el.x, el.y, el.w, imageH(el), el.style || 'tape', el.rot || 0, el.seed,
    { zoom:el.zoom || 1, px:el.px || 0, py:el.py || 0 });
}
function imageAspect(el){ const im = IMG.lib[el.src]; return im ? im.naturalHeight/im.naturalWidth : 0.75; }
function cropRoom(el){ const im = IMG.lib[el.src]; return im ? coverFit(im, el.w, imageH(el), el.zoom) : { mx:0, my:0 }; }

// ---------- collage + background compositing ----------
function collageCells(grid, w, h){
  const m = w*0.07, g = w*0.035, iw = w - m*2, top = h*0.13;
  // with a headline the photos start below it, and the whole grid shrinks to keep clear of the wave
  const head = (S.els || []).find(e => e.id === 'headline' && e.text);
  // the bottom of the usable page is wherever this frame's footer starts (they differ by style)
  let floor = h*0.80;
  try { if (typeof waveFloor === 'function' && FRAME) floor = Math.min(h*0.82, (waveFloor(0.06, 0.94) - 0.03)*h); } catch {}
  const t0 = head ? h*0.235 : top, k = (floor - t0)/(h*0.80 - top);
  const fit = boxes => boxes.map(([x, y, bw, bh]) => [x, t0 + (y - top)*k, bw, bh*k]);
  // their "two photos" post: two framed photos stacked on a slant, overlapping a little
  if (grid === 'duo') { const cw = iw*0.72, avail = floor - t0, ch = avail*0.56;
    return [[m*0.8, t0, cw, ch], [w - m*0.8 - cw, t0 + avail - ch, cw, ch]]; }
  if (grid === '2x2') { const ch = (h*0.60 - g)/2, cw = (iw - g)/2;
    return fit([[m,top,cw,ch],[m+cw+g,top,cw,ch],[m,top+ch+g,cw,ch],[m+cw+g,top+ch+g,cw,ch]]); }
  if (grid === '2+1') { const cw = (iw - g)/2, ch = h*0.27;
    return fit([[m,top,cw,ch],[m+cw+g,top,cw,ch],[m,top+ch+g,iw,h*0.29]]); }
  return fit([[m,top,iw,h*0.29],[m,top+h*0.29+g,(iw-g)/2,h*0.27],[m+(iw-g)/2+g,top+h*0.29+g,(iw-g)/2,h*0.27]]);
}
function hexA(hex, a){ const n = parseInt(hex.slice(1),16); return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`; }
function drawPhoto(ctx, w, h, bg){
  if (bg.kind === 'photo' && IMG.bg) {
    const img = IMG.bg, iw = img.naturalWidth, ih = img.naturalHeight;
    const s = Math.max(w/iw, h/ih) * bg.zoom, dw = iw*s, dh = ih*s;
    const px = (w-dw)/2 + bg.ox, py = (h-dh)/2 + bg.oy;
    if (px > 0.5 || py > 0.5 || px + dw < w - 0.5 || py + dh < h - 0.5) drawGround(ctx, w, h, bg.ground || 'paper');
    ctx.drawImage(img, px, py, dw, dh);
    return;
  }
  drawGround(ctx, w, h, bg.ground || 'paper');
  if (bg.kind === 'collage' && bg.cells && bg.cells.length) {
    const cells = collageCells(bg.grid || '2x2', w, h);
    bg.cells.forEach((c, i) => {
      // collage photos are page elements now (movable, zoomable); this only covers a state
      // that hasn't been laid out yet
      if (c.off || (S.els || []).some(e => e.cell === i)) return;
      const im = IMG.lib[c.url], r = cells[i]; if (!r) return;
      if (im) drawFramedPhoto(ctx, im, r[0], r[1], r[2], r[3], c.style || 'tape', c.rot || 0, c.seed);
    });
  }
}
function drawBackground(ctx, w, h){
  drawPhoto(ctx, w, h, S.bg);
  if (S.bg.kind === 'photo' && S.bg.dim > 0) { ctx.fillStyle = `rgba(0,0,0,${S.bg.dim})`; ctx.fillRect(0,0,w,h); }
}
