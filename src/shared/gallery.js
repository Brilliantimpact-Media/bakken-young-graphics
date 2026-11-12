// ---------- the client's gallery (shared, app only) ----------
// Every graphic the client has, kept in the app (app/lib/gallery.js): the ones on calendar posts,
// and the ones saved from the studio on their own (Save to gallery, or any download).
//
// The studio also uses it to avoid repeats: a graphic's fingerprint is its layout plus the library
// photos in it, and the same fingerprint twice in one quarter is a repeat. Generated options and
// New background put fresh pairs first, and a note on the canvas says when the graphic on it
// matches one already made this quarter. The team can start the count over from the gallery.
const GALLERY = { on:false, items:[], resetAt:'', loadedAt:0, loading:null,
                  target:null,                         // { iso, postId } the graphic is for (embed), else today
                  savedId:null, savedSnap:null, savedIdent:'', baseSnap:null, leaving:false };

const galleryPad = n => String(n).padStart(2, '0');
const galleryToday = () => { const d = new Date(); return d.getFullYear() + '-' + galleryPad(d.getMonth() + 1) + '-' + galleryPad(d.getDate()); };
const quarterOf = iso => { const [y, m] = String(iso).split('-').map(Number); return y + '-Q' + (Math.floor((m - 1) / 3) + 1); };
const galleryDay = iso => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month:'short', day:'numeric' }); };

// the same fingerprint as app/lib/gallery.js designKey
function galleryKey(design){
  const st = design && design.state;
  if (!st || !st.template) return '';
  const ids = new Set();
  // a library photo's own kind (outdoor, classroom…) can stand in for 'lib' here, so its id is what counts
  if (design.src && design.src.id && !['own', 'ground', 'collage'].includes(design.src.kind)) ids.add(String(design.src.id));
  (st.els || []).forEach(e => { if (e && e.type === 'image' && e.libId) ids.add(String(e.libId)); });
  ((st.bg && st.bg.cells) || []).forEach(c => { if (c && c.id) ids.add(String(c.id)); });
  if (!ids.size) return '';
  return (st.template === 'duo' ? 'collage' : st.template) + '|' + [...ids].sort().join(',');
}
const canvasKey = () => galleryKey({ state: JSON.parse(snapshot()), src: IMG.src });
function specKey(sp){
  const ids = [sp.photo, sp.before].concat(sp.photos || []).filter(ph => ph && ph.id).map(ph => String(ph.id));
  if (!ids.length || !sp.template) return '';
  return (sp.template === 'duo' ? 'collage' : sp.template) + '|' + [...new Set(ids)].sort().join(',');
}

async function loadGallery(force){
  if (!GALLERY.on) return;
  if (GALLERY.loading) return GALLERY.loading;
  if (!force && Date.now() - GALLERY.loadedAt < 30000) return;
  GALLERY.loading = (async () => {
    try {
      const r = await fetch('/api', { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body: JSON.stringify({ action:'gallery.list', client: STUDIO.name }) });
      const j = await r.json();
      if (j.ok) { GALLERY.items = j.items || []; GALLERY.resetAt = j.resetAt || ''; GALLERY.loadedAt = Date.now(); }
    } catch {}
    finally { GALLERY.loading = null; }
  })();
  return GALLERY.loading;
}

// The graphics that count as used for a graphic dated `iso`: same quarter, made since the count
// last started over, and not the graphic itself (the post it's for, or the gallery copy being edited)
function usedFor(iso, postId){
  const q = quarterOf(iso || galleryToday()), out = new Map();
  for (const it of GALLERY.items) {
    if (!it.key || quarterOf(it.date) !== q) continue;
    if (GALLERY.resetAt && (it.at || it.date) < GALLERY.resetAt) continue;
    if ((postId && it.postId === postId) || (GALLERY.savedId && it.id === GALLERY.savedId)) continue;
    const had = out.get(it.key);
    if (!had || it.date < had.date) out.set(it.key, it);
  }
  return out;
}
const targetIso = () => (GALLERY.target && GALLERY.target.iso) || galleryToday();
const targetPost = () => GALLERY.target && GALLERY.target.postId;

// Options in their order, with any already made this quarter moved to the end
function preferFresh(specs, iso, postId){
  if (!GALLERY.on || !Array.isArray(specs) || specs.length < 2) return specs;
  const used = usedFor(iso, postId);
  if (!used.size) return specs;
  const fresh = specs.filter(sp => !used.has(specKey(sp)));
  return fresh.concat(specs.filter(sp => used.has(specKey(sp))));
}
if (STUDIO.specsFor) {
  const own = STUDIO.specsFor;
  STUDIO.specsFor = (p, offered) => preferFresh(own(p, offered), p && p.iso, p && p.id);
}
// New background tries again (a few times) when it lands on a layout and photo already used
if (typeof randomBackground === 'function') {
  const pick = randomBackground;
  randomBackground = async function(...a){
    let r;
    for (let i = 0; i < 4; i++) {
      r = await pick.apply(this, a);
      if (!GALLERY.on) break;
      const k = canvasKey(); if (!k || !usedFor(targetIso(), targetPost()).has(k)) break;
    }
    return r;
  };
}

// ---------- the note on the canvas ----------
let galleryNote = null;
function drawGalleryNote(){
  if (!GALLERY.on) return;
  if (!galleryNote) {
    galleryNote = h('div', { class:'gal-note', role:'status', hidden:true });
    (document.querySelector('.canvas-wrap') || document.body).append(galleryNote);
  }
  const k = canvasKey(), hit = k && usedFor(targetIso(), targetPost()).get(k);
  galleryNote.hidden = !hit;
  if (hit) galleryNote.textContent = 'Same layout and photo as “' + String(hit.label).slice(0, 48) + '” (' + galleryDay(hit.date) + '). Try New background for another photo.';
}

// ---------- saving (the full studio; in the calendar every graphic is on its post already) ----------
const galleryHeadline = () => ((typeof byId === 'function' && byId('headline')) || {}).text || '';
// what makes it "the same graphic" when it's saved again: its layout and photos, or its words
const galleryIdent = () => canvasKey() || ('text|' + (S.template || '') + '|' + galleryHeadline());
const canvasEmpty = () => !(S.els && S.els.length) && !IMG.bg;
// the design plus its background photo (a new background changes only the photo)
const galleryState = () => snapshot() + '|' + (IMG.src ? IMG.src.id || IMG.src.url || IMG.src.kind || '' : '');
function galleryDirty(){
  if (!GALLERY.on || EMBED || canvasEmpty()) return false;
  const now = galleryState();
  return now !== (GALLERY.savedSnap != null ? GALLERY.savedSnap : GALLERY.baseSnap);
}
function drawGalleryBtn(){
  const b = document.getElementById('galleryBtn'); if (!b) return;
  b.hidden = !GALLERY.on;
  const saved = GALLERY.savedSnap != null && !galleryDirty();
  b.textContent = saved ? 'Saved to generator gallery' : 'Save to generator gallery';
  b.classList.toggle('done', saved);
}
async function saveToGallery(quiet){
  if (!GALLERY.on) return null;
  await fontsReady();
  const snap = snapshot(), state = galleryState(), src = storableSrc(IMG.src), ident = galleryIdent();
  const blob = await renderBlob();
  const same = GALLERY.savedId && ident === GALLERY.savedIdent;
  const r = await fetch('/api', { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body: JSON.stringify({
    action:'gallery.save', client: STUDIO.name, id: same ? GALLERY.savedId : '',
    name: galleryHeadline().replace(/\s+/g, ' ').trim().slice(0, 80) || (typeof draftName === 'function' ? draftName() : 'Graphic'),
    size: S.size || '', design: { state: JSON.parse(snap), src }, png: await blobToBase64(blob) }) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'It couldn’t be saved');
  GALLERY.savedId = j.item.id; GALLERY.savedSnap = state; GALLERY.savedIdent = ident;
  GALLERY.items = GALLERY.items.filter(it => it.id !== j.item.id).concat(j.item);
  drawGalleryBtn();
  if (!quiet) toast(same ? 'Updated in the generator gallery' : 'Saved to the generator gallery');
  return j.item;
}
// a downloaded graphic is going to be used, so it goes in the gallery too
function galleryAfterDownload(){
  if (!GALLERY.on || EMBED || !galleryDirty() && GALLERY.savedSnap != null) return;
  saveToGallery(true).then(() => toast('Downloaded, and saved to the generator gallery')).catch(() => {});
}

// Leaving with a graphic that isn't in the gallery: the studio's own back link asks in a window;
// closing the tab gets the browser's own "Leave site?" (browsers allow nothing else there).
function askBeforeLeaving(go){
  const box = h('div', { class:'gal-scrim', role:'dialog', 'aria-modal':'true', 'aria-label':'Save to the generator gallery?' });
  const close = () => box.remove();
  const leave = () => { GALLERY.leaving = true; close(); go(); };
  const saveBtn = h('button', { class:'btn primary' }, 'Save and leave');
  saveBtn.onclick = async () => {
    saveBtn.disabled = true; saveBtn.textContent = 'Saving…';
    try { await saveToGallery(true); leave(); }
    catch (err) { saveBtn.disabled = false; saveBtn.textContent = 'Save and leave'; toast('Couldn’t save it: ' + err.message); }
  };
  box.append(h('div', { class:'gal-dlg' },
    h('h2', {}, 'Save this graphic to the generator gallery?'),
    h('p', {}, 'It isn’t in ' + STUDIO.name + '’s generator gallery yet. Saved graphics can be opened again later, and the calendar won’t repeat their layout and photo this quarter.'),
    h('div', { class:'gal-acts' },
      h('button', { class:'btn', onclick: close }, 'Stay'),
      h('button', { class:'btn', onclick: leave }, 'Leave without saving'),
      saveBtn)));
  box.addEventListener('click', e => { if (e.target === box) close(); });
  document.body.append(box);
  saveBtn.focus();
}

// A saved graphic opened from the gallery (?gallery=<id>): back on the canvas, fully editable
async function openFromGallery(id){
  try {
    const r = await fetch('/api', { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body: JSON.stringify({ action:'gallery.get', client: STUDIO.name, id }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error);
    const d = j.design; if (!d || !d.state) throw new Error('It has no design to open');
    pushUndo();
    Object.assign(S, clone(d.state)); S.sel = null;
    IMG.bg = null; IMG.src = d.src ? clone(d.src) : null;
    if (d.src && d.src.url && !['own', 'ground', 'collage'].includes(d.src.kind)) IMG.bg = await libImage(d.src.url).catch(() => null);
    await Promise.all(S.els.filter(e => e.type === 'image').map(e => libImage(e.src).catch(() => null)));
    if (S.bg.cells) await Promise.all(S.bg.cells.map(c => libImage(c.url).catch(() => null)));
    hideWelcome(); currentDraftId = null;
    syncControls(); renderInspector(); renderResults(); renderQuickFields(); fitCanvas(); render();
    GALLERY.savedId = id; GALLERY.savedSnap = galleryState(); GALLERY.savedIdent = galleryIdent();
    toast('Opened from the generator gallery. Saving updates it there.');
  } catch (err) { toast('Couldn’t open that graphic: ' + (err.message || err)); }
}

(() => {
  if (typeof CLIENT_EDIT !== 'undefined' && CLIENT_EDIT) return;
  const start = async () => {
    // on in the app only: the gallery lives on its server (the studios on GitHub Pages have none)
    GALLERY.on = true;
    await loadGallery(true);
    if (!GALLERY.loadedAt) { GALLERY.on = false; return; }
    GALLERY.baseSnap = galleryState();
    const btn = document.getElementById('galleryBtn');
    if (btn) btn.onclick = async () => {
      btn.disabled = true;
      try { await saveToGallery(false); } catch (err) { toast('Couldn’t save it: ' + err.message); }
      finally { btn.disabled = false; }
    };
    const id = new URLSearchParams(location.search).get('gallery');
    if (id && !EMBED) await openFromGallery(id);
    drawGalleryBtn();
    setInterval(() => { drawGalleryNote(); drawGalleryBtn(); }, 800);
    setInterval(() => { if (!document.hidden) loadGallery(); }, 120000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) loadGallery(); });
  };
  if (window.__studioReady) start(); else window.addEventListener('studio-ready', start, { once:true });

  // in the calendar, the graphic belongs to the post the dashboard opened
  window.addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || e.data.from !== 'dashboard') return;
    const p = e.data.post;
    if (p && p.iso && (e.data.type === 'open' || e.data.type === 'generate' || e.data.type === 'save')) GALLERY.target = { iso: p.iso, postId: p.id };
    if (e.data.type === 'open' || e.data.type === 'generate' || e.data.type === 'batch' || e.data.type === 'slides') loadGallery();
    if (e.data.type === 'gallery') loadGallery(true);
  });

  if (EMBED) return;
  window.addEventListener('beforeunload', e => { if (!GALLERY.leaving && galleryDirty()) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a.home');
    if (!a || !galleryDirty()) return;
    e.preventDefault(); e.stopPropagation();
    askBeforeLeaving(() => { location.href = a.href; });
  }, true);
})();
