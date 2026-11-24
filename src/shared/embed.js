// ---------- inside the calendar dashboard (shared) ----------
// Opened with ?embed=1, the studio is the graphic workspace for one post in the app's calendar
// dashboard: the dashboard owns the post and its month, and the studio does what it already does
// (build, edit and render graphics) on request. Nothing here saves the month; each finished
// graphic is uploaded and handed back to the dashboard, which attaches it to the post.
//
// Messages from the dashboard:   open · generate · save · batch · slides
// Messages back:                 ready · opened · options · saved · progress · failed · batchDone · error
const EMBED = new URLSearchParams(location.search).get('embed') === '1';
// what the rest of the studio may ask of the post workspace (templates.js: a carousel's other slides)
let EMBED_API = null;

(() => {
  if (!EMBED) return;
  document.documentElement.classList.add('embed');
  const tell = msg => window.parent.postMessage(Object.assign({ from: 'studio' }, msg), location.origin);
  // Each post gets its own canvas: the full studio's saved session isn't touched from here, so
  // nothing from one post (or from someone's own work in the studio) leaks onto another.
  persist = function(){};

  // Its own cover over the canvas while anything is being built or loaded, so nobody watches a
  // graphic assemble piece by piece (the studio's own small loading pill comes and goes mid-build).
  const cover = document.createElement('div');
  cover.id = 'buildCover'; cover.setAttribute('role', 'status'); cover.append(document.createElement('span'));
  (document.querySelector('.canvas-wrap') || document.body).append(cover);
  const coverText = t => { cover.firstChild.textContent = t; };
  // until the first post is on the canvas, the panels wait out of sight and the canvas says
  // it's opening, so nobody sees the studio's blank start-up page and default settings
  document.documentElement.classList.add('opening'); cover.classList.add('show'); coverText('Opening\u2026');
  const opened = () => { document.documentElement.classList.remove('opening'); };
  setTimeout(() => { opened(); if (!busy) cover.classList.remove('show'); }, 20000);

  // Two pieces with the same name confuse selection (the handles land on the other one), so
  // any repeat gets a name of its own and becomes a separate, editable piece.
  function uniqueIds(){
    const seen = new Set(); let n = 0;
    for (const e of S.els) { if (seen.has(e.id)) e.id = e.id + '-' + (++n) + '-' + Date.now().toString(36); seen.add(e.id); }
  }

  // The dashboard's post, in the shape the studio's matching and layouts expect. Its creative
  // direction and description join the photo idea, which steers the photo choice most.
  function postLike(post, slide){
    const [y, m, d] = String(post.iso).split('-').map(Number);
    const sl = slide != null && post.slides && post.slides[slide];
    return Object.assign({}, post, {
      date: new Date(y, m - 1, d), bucket: post.bucket || '',
      hook: post.noHead ? '' : (sl ? sl.title : (post.hook || post.title || '')),
      post: post.post || '', noHead: !!post.noHead && !sl,
      photoIdea: [sl && sl.text, post.photoIdea, post.notes, post.description].filter(Boolean).join('. '),
    });
  }

  async function loadDesign(d){
    if (!d || !d.state) return false;
    pushUndo();
    Object.assign(S, clone(d.state)); S.sel = null;
    IMG.bg = null; IMG.src = d.src ? clone(d.src) : null;
    try {
      // a library photo's own kind (outdoor, classroom…) replaces 'lib' on it, so any photo with an address counts
      if (d.src && d.src.url && !['own', 'ground', 'collage'].includes(d.src.kind)) IMG.bg = await libImage(d.src.url);
      await Promise.all(S.els.filter(e => e.type === 'image').map(e => libImage(e.src).catch(() => null)));
      if (S.bg.cells) await Promise.all(S.bg.cells.map(c => libImage(c.url).catch(() => null)));
    } finally {}
    uniqueIds(); hideWelcome(); currentDraftId = null;
    syncControls(); renderInspector(); renderResults(); renderQuickFields(); fitCanvas();
    return true;
  }
  // A studio with more than one business (its Brand switch) always uses the post's own business;
  // in the calendar the switch is hidden and the post's Business setting decides.
  function syncBrand(post){
    if (!post || !post.brand || !document.getElementById('brandSeg') || S.brand === post.brand) return false;
    S.brand = post.brand; S.logoOff = null;
    layout(); syncControls(); renderInspector();
    return true;
  }
  const designOf = (post, slide) => slide != null ? (post.slideGraphics && post.slideGraphics[slide] || {}).design : post.design;

  // Put the post on the canvas: its saved design if it has one, otherwise a clean page with
  // just its headline.
  async function open(post, slide){
    hideWelcome();
    if (await loadDesign(designOf(post, slide))) return 'design';
    const p = postLike(post, slide);
    pushUndo(); S.sel = null;
    if (STUDIO.blank) STUDIO.blank(); else S.els = [];
    if (p.hook) {
      if (STUDIO.applyHeadline) STUDIO.applyHeadline(p.hook, p);
      else { layout(); const el = byId('headline'); if (el) el.text = p.hook; }
    } else layout();
    tidy(); uniqueIds(); currentDraftId = null;
    // the footer's logo starts as its own piece here too, the way generated graphics have it
    if (typeof separateLogo === 'function') separateLogo();
    renderQuickFields(); syncControls(); renderInspector(); renderResults(); fitCanvas(); render();
    return 'headline';
  }

  // ---------- AI art direction ----------
  // Claude sees the approved post and thumbnails of the studio's best-matching photos, and picks
  // the layout, a headline sized for the graphic, the photos and the border. Its choices go
  // through the studio's own templates; if it fails, the studio's own options are used instead.
  const canAI = () => !!(STUDIO.specFromAI && STUDIO.aiCandidates);
  async function thumbB64(ph){
    try { const r = await fetch(ph.tiny || ph.url); if (!r.ok) return null; return await blobToBase64(await r.blob()); } catch { return null; }
  }
  async function aiPlan(post, offered){
    const pl = postLike(post), cands = STUDIO.aiCandidates(pl, offered);
    // a words-first studio (Brilliant Impact) is designed with or without photos
    if (!cands.length && !STUDIO.wordsFirst) throw new Error('No photos to choose from');
    coverText('Choosing the layout and photos\u2026');
    const imgs = await Promise.all(cands.map(thumbB64));
    const c = (window.BI_CLIENTS || []).find(x => x.slug === STUDIO.slug) || {};
    // a studio that turns through its looks is only offered the ones the nearby posts aren't wearing
    const offer = tplOffer(post, true), tpls = offer ? offer.templates.map(t => 'tpl:' + t.id) : STUDIO.aiTemplates || ['headline'];
    const r = await fetch('/api', { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body: JSON.stringify({
      action:'ai.design', client: STUDIO.name, clientFull: c.full || STUDIO.name,
      post: { title: post.title, bucket: post.bucket, format: post.format, hook: post.hook, noHead: !!post.noHead, description: post.description,
              notes: post.notes, photoIdea: post.photoIdea, post: post.post, slides: post.slides || [] },
      candidates: cands.map((ph, i) => ({ id: ph.id, desc: ph.desc || '', tags: ph.tags.filter(t => !/^\d{4}-/.test(t)), image: imgs[i] })),
      templates: tpls, frames: (STUDIO.frames || []).map(f => f.name),
      stickers: STUDIO.aiStickers ? STUDIO.aiStickers() : [], grounds: STUDIO.aiGrounds || [], groundsNote: STUDIO.aiGroundsNote || '',
      templateHints: STUDIO.aiHints, designRules: varietyRules(post, post.format === 'carousel' ? null : offer, STUDIO.aiRules), brandNote: STUDIO.aiBrandNote,
      // a studio whose carousels take a template per slide says so, and how to choose them
      slideTemplates: tplPreferred() && tplActive().length ? tpls.filter(t => /^tpl:/.test(t)) : [],
      carouselRules: tplPreferred() && tplActive().length ? (post.format === 'carousel' ? varietyRules(post, offer, STUDIO.carouselRules) : STUDIO.carouselRules || '') : '' }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'Art direction didn\u2019t answer');
    return j;
  }
  const libPhoto = id => (typeof LIB !== 'undefined' ? LIB : []).find(ph => ph.id === id) || null;

  // ---------- building ----------
  async function swapPhoto(ph){
    if (!ph) return;
    const im = await libImage(ph.url);
    const el = byId('photo');
    if (el && el.type === 'image') addPhoto(ph, im);
    else if (S.bg.kind === 'photo') { IMG.bg = im; IMG.src = Object.assign({ kind:'lib' }, ph); if (STUDIO.photoChanged) STUDIO.photoChanged(); }
  }
  const firstPhoto = specs => (specs.find(s => s.photo) || {}).photo || null;
  // a photo from a shoot not used yet in this set (no two crops of the same moment)
  const groupOf = id => (libPhoto(id) || {}).group || id;
  function freshPhoto(post, i, offered){
    const used = new Set([...offered].map(groupOf));
    const specs = STUDIO.specsFor(postLike(post, i), offered);
    for (const sp of specs) { for (const ph of [sp.photo].concat(sp.photos || [])) if (ph && !offered.has(ph.id) && !used.has(ph.group || ph.id)) return ph; }
    const lib = typeof LIB !== 'undefined' ? LIB : [];
    return lib.find(ph => !offered.has(ph.id) && !used.has(ph.group || ph.id) && !(ph.tags || []).includes('weak')) || firstPhoto(specs);
  }

  // ---------- QA: a cleanup pass, then a designer's look ----------
  // Every generated graphic is tidied (one of each text piece, the headline on its card, text
  // shrunk until nothing runs off the page, out of its card or onto other text). With AI on,
  // Claude then looks at the rendered graphics; one that fails gets a shorter headline or a
  // rebuild and is checked again, and failures are dropped when better options exist.
  const MANAGED = /^(headline|sub|body|quote|attr|item-\d+|num-\d+)$/;
  const overlaps = (a, b) => a.x + 4 < b.x + b.w && b.x + 4 < a.x + a.w && a.y + 4 < b.y + b.h && b.y + 4 < a.y + a.h;
  function tidy(){
    const note = S.els.find(e => e.type === 'note' && (e.kids || []).includes('headline'));
    const inside = (e, box) => { const r = bbox(ctx, e), cx = r.x + r.w / 2, cy = r.y + r.h / 2; return cx >= box.x && cx <= box.x + box.w && cy >= box.y && cy <= box.y + box.h; };
    const groups = {};
    S.els.forEach(e => { if (e.type === 'text' && MANAGED.test(e.id)) (groups[e.id] = groups[e.id] || []).push(e); });
    const keep = new Set(Object.entries(groups).map(([id, list]) => (id === 'headline' && note && list.find(e => inside(e, note))) || list[list.length - 1]));
    S.els = S.els.filter(e => e.type !== 'text' || keep.has(e));
    const W0 = W(), H0 = H(), texts = S.els.filter(e => e.type === 'text');
    for (const el of texts) {
      const onCard = note && el.id === 'headline';
      const tape = onCard ? note.h * 0.14 : 0;
      const box = onCard ? { x: note.x + note.w * 0.05, y: note.y + tape, w: note.w * 0.9, h: note.h - tape - note.h * 0.06 } : { x: 0, y: 0, w: W0, h: H0 };
      for (let i = 0; i < 8; i++) {
        const r = bbox(ctx, el);
        const out = r.x < box.x - 2 || r.y < box.y - 2 || r.x + r.w > box.x + box.w + 2 || r.y + r.h > box.y + box.h + 2;
        const clash = texts.some(o => o !== el && overlaps(r, bbox(ctx, o)));
        if (!out && !clash) break;
        el.size = Math.max(14, el.size * 0.9);
        if (onCard) { const nb = bbox(ctx, el); el.y = box.y + (box.h - nb.h) / 2; }
      }
    }
  }
  function qaImage(){
    const c = document.createElement('canvas'), k = 560 / Math.max(W(), H());
    c.width = Math.round(W() * k); c.height = Math.round(H() * k);
    const g = c.getContext('2d'); g.scale(k, k);
    const sel = S.sel; S.sel = null; drawScene(g, W(), H(), true); S.sel = sel;
    try { return c.toDataURL('image/jpeg', 0.8).split(',')[1]; } catch { return ''; }
  }
  // A headline on the busy paper or a photo gets a soft fade behind it so it reads at a glance:
  // white behind the blue writing on paper, dark behind the white writing on a photo. Words on a
  // note card don't need one, and a fade someone already chose is left alone.
  function shadeText(){
    const note = S.els.find(e => e.type === 'note' && (e.kids || []).includes('headline'));
    const onPhoto = S.bg.kind === 'photo';
    if (!onPhoto && S.bg.ground && S.bg.ground !== 'paper') return;    // a flat brand colour is calm already
    for (const el of S.els) {
      if (el.type !== 'text' || !['headline', 'sub'].includes(el.id) || !el.text || el.noShade) continue;
      if (note && el.id === 'headline') continue;
      if (el.shade && el.shade.style && el.shade.style !== 'none') continue;
      el.shade = onPhoto ? { style:'glow', color:'#000000', alpha:0.45, size:0.55 } : { style:'glow', color:'#ffffff', alpha:0.85, size:0.5 };
    }
  }
  // what's on the canvas now, tidied, as one built graphic
  function capture(label, photos){
    tidy(); shadeText(); uniqueIds();
    return { label, state: JSON.parse(snapshot()), bg: IMG.bg, src: IMG.src ? clone(IMG.src) : null, thumb: thumb(),
             photos: photos || [], qaImg: qaImage(), headline: (byId('headline') || {}).text || '' };
  }
  async function buildClean(spec){ const b = await STUDIO.buildOption(spec); return capture(b.label, b.photos); }
  async function aiQA(post, items){
    const c = (window.BI_CLIENTS || []).find(x => x.slug === STUDIO.slug) || {};
    coverText('Checking the design\u2026');
    const r = await fetch('/api', { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body: JSON.stringify({
      action:'ai.qa', client: STUDIO.name, clientFull: c.full || STUDIO.name, carousel: post.format === 'carousel', qaRules: STUDIO.qaRules || '',
      post: { title: post.title, bucket: post.bucket, hook: post.hook, photoIdea: post.photoIdea },
      items: items.map(it => ({ label: it.label, headline: it.headline, image: it.qaImg })) }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'QA didn’t answer');
    return items.map((_, i) => (j.results || []).find(x => x.index === i) || { pass: true, score: 7, problems: [] });
  }
  // a shorter headline in place (the photo re-sits under it), else a rebuild
  async function fixOne(it, r, rebuild){
    if (r.shorterHeadline && it.headline) {
      useBuilt(it);
      const el = byId('headline'); if (!el) return null;
      el.text = r.shorterHeadline; layout();
      const ph = byId('photo'); if (ph && ph.type === 'image' && IMG.lib[ph.src]) addPhoto({ url: ph.src, id: ph.libId }, IMG.lib[ph.src]);
      return capture(it.label, it.photos);
    }
    if (r.rebuild && rebuild) return await rebuild(it);
    return null;
  }
  async function qaRound(post, items, rebuild){
    let results;
    try { results = await aiQA(post, items); } catch (err) { return { items, checked: false, fixed: 0, failed: 0, note: String(err && err.message || err) }; }
    const redo = [];
    for (let i = 0; i < items.length; i++) {
      if (results[i].pass) continue;
      const nb = await fixOne(items[i], results[i], rebuild).catch(() => null);
      if (nb) { items[i] = nb; redo.push(i); }
    }
    if (redo.length) { try { const again = await aiQA(post, redo.map(i => items[i])); redo.forEach((i, k) => { results[i] = again[k]; }); } catch {} }
    items.forEach((it, i) => { it.qa = results[i]; });
    return { items, checked: true, fixed: redo.length, failed: results.filter(r => !r.pass).length };
  }

  // A carousel: every slide shares the first slide's layout, border and colours; each one gets
  // its own words and its own photo, so the set reads as one designed piece.
  async function buildCarousel(post, plan, offered){
    offered = offered || new Set();
    // saved templates: each slide can wear its own (a headline first, the photos after it)
    { const own = await tplCarousel(post, plan, offered, { buildClean, freshPhoto, libPhoto, groupOf, postLike }); if (own) return own; }
    const slides = (post.slides && post.slides.length) ? post.slides : [{ title: post.hook || post.title || '', text: '' }];
    const built = [];
    const aiSlides = plan && plan.slides && plan.slides.length ? plan.slides : null;
    const headOf = i => (aiSlides && aiSlides[i] && aiSlides[i].headline) || slides[i].title || '';
    let base = null;
    if (aiSlides && plan.options && plan.options[0]) {
      const o = Object.assign({}, plan.options[0], { template: ['headline', 'photo'].includes(plan.options[0].template) ? plan.options[0].template : 'headline',
        headline: headOf(0), photoIds: [aiSlides[0].photoId] });
      base = STUDIO.specFromAI(o, postLike(post, 0));
    }
    if (!base) {
      const specs0 = STUDIO.specsFor(postLike(post, 0), offered);
      base = Object.assign({}, specs0.find(s => s.template === 'headline') || specs0.find(s => s.photo) || specs0[0]);
      base.headline = headOf(0);
    }
    if (!base.frame) { const order = frameOrder(); if (order.length) base.frame = order[0]; }
    const first = await buildClean(base);
    first.label = 'Slide 1';
    first.photos.forEach(id => offered.add(id));
    built.push(first);
    for (let i = 1; i < slides.length; i++) {
      Object.assign(S, clone(first.state)); S.sel = null; IMG.bg = first.bg; IMG.src = first.src ? clone(first.src) : null;
      const el = byId('headline'); if (el) el.text = headOf(i);
      layout();
      const want = aiSlides && aiSlides[i] && libPhoto(aiSlides[i].photoId);
      const usedGroups = new Set([...offered].map(groupOf));
      const ph = want && !offered.has(want.id) && !usedGroups.has(want.group || want.id) ? want : freshPhoto(post, i, offered);
      if (ph) { offered.add(ph.id); await swapPhoto(ph); }
      built.push(capture('Slide ' + (i + 1), ph ? [ph.id] : []));
    }
    return built;
  }
  // a slide that fails QA for its photo gets the next best one, same design
  const slideRebuild = (post, offered) => async it => {
    useBuilt(it);
    const i = Number(String(it.label).replace(/\D/g, '')) - 1;
    const ph = freshPhoto(post, Math.max(0, i), offered);
    if (!ph) return null;
    offered.add(ph.id); await swapPhoto(ph);
    return capture(it.label, [ph.id]);
  };
  async function carouselWithQA(post, plan, ai){
    const offered = new Set();
    let built = await buildCarousel(post, plan, offered), qa = null;
    if (ai) { qa = await qaRound(post, built, slideRebuild(post, offered)); built = qa.items; }
    return { built, qa };
  }
  // A photo that shows the post beats a plain card: photo layouts rank ahead unless QA scores
  // the card clearly higher.
  const PHOTO_T = ['headline', 'photo', 'collage', 'logo'].concat(STUDIO.photoTemplates || []);
  const worth = b => ((b.qa && b.qa.score) || 6) + (PHOTO_T.includes(b.state && b.state.template) ? 2 : 0);
  const rank = (x, y) => worth(y) - worth(x);
  // static: build the specs, check them, and put the passing ones first
  async function staticWithQA(post, specs, spare, ai, offered){
    let built = [];
    for (const o of specs) { const b = await buildClean(o); b.photos.forEach(id => offered.add(id)); built.push(b); }
    let qa = null;
    if (ai && built.length) {
      qa = await qaRound(post, built, async () => { const n = spare.shift(); return n ? buildClean(n) : null; });
      built = qa.items;
      const pass = built.filter(b => !b.qa || b.qa.pass).sort(rank);
      const fail = built.filter(b => b.qa && !b.qa.pass);
      built = pass.length ? pass : fail.sort(rank);
    } else built.sort(rank);
    return { built, qa };
  }

  function useBuilt(b){
    Object.assign(S, clone(b.state)); S.sel = null;
    IMG.bg = b.bg; IMG.src = b.src ? clone(b.src) : null;
    syncControls(); renderInspector(); renderResults(); renderQuickFields(); fitCanvas();
  }

  // Render what's on the canvas, upload it, and hand it back for the post (or one of its slides).
  // A slide's file is named after the slide itself (its id), not its position, so reordering or
  // removing slides can never make two slides share one file.
  const slideKey = (post, slide) => { const sl = post.slides && post.slides[slide]; return (sl && sl.id) || ('s' + slide); };
  async function upload(post, slide){
    await fontsReady();
    // the design is captured at the same moment as the picture, so the two always match
    // (the canvas may change while the file is uploading)
    const snap = snapshot(), src = storableSrc(IMG.src);
    const blob = await renderBlob();
    const [y, m] = String(post.iso).split('-').map(Number);
    const r = await fetch('/api', { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body: JSON.stringify({
      action:'save', client: STUDIO.name, month: MONTHS[m - 1] + ' ' + y,
      // one file per post (or slide), replaced by each save, so autosaves don't pile up
      filename: STUDIO.filePrefix + '_' + post.iso + '_' + post.id + (slide != null ? '_slide-' + slideKey(post, slide) : '') + '.png',
      png: await blobToBase64(blob) }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'The graphic couldn\u2019t be saved');
    return { postId: post.id, slide, slideId: slide != null ? slideKey(post, slide) : null, snap, graphic: { id: j.id, url: j.url + '?v=' + Date.now().toString(36), savedAt: new Date().toISOString() },
             design: { state: JSON.parse(snap), src } };
  }

  // One post's graphic(s), checked and saved: the best option for a static post, every slide
  // for a carousel.
  // A studio with more than one look (STUDIO.styles): the one picked in the dashboard, or with
  // "all", a different look from one post to the next.
  function useStyle(style, post){
    TPL.style = style;
    if (!STUDIO.styles || !style || style === 'team') return;
    S.style = style === 'all' ? STUDIO.styles[Number(String(post.iso).slice(-2)) % STUDIO.styles.length] : style;
  }
  async function makeAndSave(post, offered, i, order, ai){
    let plan = null;
    if (ai && canAI()) { try { plan = await aiPlan(post, offered); } catch (err) { console.warn('art direction', err); } }
    if (post.format === 'carousel') {
      const { built } = await carouselWithQA(post, plan, ai);
      varietyMade(post, built);
      const out = [];
      for (let k = 0; k < built.length; k++) { useBuilt(built[k]); const u = await upload(post, k); delete u.snap; out.push(u); tell(Object.assign({ type:'saved' }, u)); }
      return out;
    }
    const fromAI = plan ? (plan.options || []).map(o => STUDIO.specFromAI(o, postLike(post))).filter(Boolean) : [];
    const own = STUDIO.specsFor(postLike(post), offered);
    // anything already made this quarter (same layout and photo) goes to the back
    const all = varietyOnly(preferFresh(fromAI.length ? fromAI.concat(own) : own.slice(i % Math.min(3, own.length || 1)).concat(own), post.iso, post.id), post, fromAI.length > 0);
    if (!all.length) throw new Error('No layout fits this post yet');
    const first = Object.assign({}, all[0]);
    if (!first.frame && order.length) first.frame = order[i % order.length];
    const { built } = await staticWithQA(post, [first], all.slice(1), ai, offered);
    varietyMade(post, built.slice(0, 1));
    useBuilt(built[0]);
    const saved = await upload(post, null); delete saved.snap;
    tell(Object.assign({ type:'saved' }, saved));
    return [saved];
  }

  // ---------- autosave ----------
  // The post (or slide) on the canvas saves itself a couple of seconds after the last change,
  // and before anything else replaces it on the canvas (another slide, another post, closing).
  // A save in flight is remembered, and anything that replaces the canvas waits for it. The save
  // belongs to the post and slide it started on, and only marks clean what it actually saved, so
  // edits made while it uploads are saved next.
  let CUR = null, cleanSnap = null, seenSnap = null, changedAt = 0, saveP = null;
  const markClean = () => { cleanSnap = seenSnap = snapshot(); };
  function autosave(){
    if (saveP) return saveP;
    if (!CUR) return Promise.resolve();
    const target = CUR;
    saveP = (async () => {
      try {
        const out = await upload(target.post, target.slide);
        if (CUR === target) { cleanSnap = out.snap; if (seenSnap !== snapshot()) seenSnap = out.snap; }
        delete out.snap;
        tell(Object.assign({ type:'saved', auto: true }, out));
      } catch (err) { tell({ type:'error', request:'autosave', postId: target.post.id, error: String(err && err.message || err) }); }
      finally { saveP = null; }
    })();
    return saveP;
  }
  async function flush(){
    if (saveP) await saveP;
    if (CUR && cleanSnap != null && snapshot() !== cleanSnap) await autosave();
  }
  setInterval(() => {
    if (!CUR || busy || saveP || cleanSnap == null) return;
    const now = snapshot();
    if (now === cleanSnap) return;
    if (now !== seenSnap) { if (seenSnap === cleanSnap) tell({ type:'dirty', postId: CUR.post.id }); seenSnap = now; changedAt = Date.now(); return; }
    if (Date.now() - changedAt >= 2000) autosave();
  }, 600);

  // ---------- requests from the dashboard ----------
  let busy = false;
  // The design on this carousel slide, carried to the slides after it or to every slide: each keeps
  // its own photo and its own words (none, when this design has no headline), and is saved.
  async function restyle(scope){
    if (!CUR || CUR.slide == null || busy) return;
    const post = CUR.post, at = CUR.slide, n = (post.slides || []).length;
    const targets = [...Array(n).keys()].filter(k => k !== at && (scope === 'all' || k > at));
    if (!targets.length) return;
    busy = true; cover.classList.add('show'); coverText('Updating the other slides\u2026');
    try {
      if (saveP) await saveP;
      const own = await upload(post, at); cleanSnap = seenSnap = own.snap; delete own.snap; tell(Object.assign({ type:'saved', manual: true }, own));
      const keep = tplOn() ? clone(S.bg.tpl) : null;
      const t = { id: keep ? keep.id : '_slide', name: keep ? keep.name : '', data: tplCapture() };
      const mine = { state: JSON.parse(snapshot()), bg: IMG.bg, src: IMG.src ? clone(IMG.src) : null };
      const photoOf = d => { if (!d || !d.state) return null; const id = (d.src && d.src.id) || ((d.state.els || []).find(e => e.type === 'image' && e.libId) || {}).libId; return id ? libPhoto(id) : null; };
      const offered = new Set((post.slideGraphics || []).map(sg => (photoOf(sg && sg.design) || {}).id).filter(Boolean));
      if (mine.src && mine.src.id) offered.add(mine.src.id);
      for (const k of targets) {
        let ph = photoOf(designOf(post, k));
        if (!ph) { ph = freshPhoto(post, k, offered); if (ph) offered.add(ph.id); }
        await tplApply(t, { photos: ph ? [ph] : [], headline: t.data.slots.headline ? (postLike(post, k).hook || '') : undefined, brand: post.brand });
        if (keep) S.bg.tpl = clone(keep); else delete S.bg.tpl;
        uniqueIds();
        const u = await upload(post, k); delete u.snap; tell(Object.assign({ type:'saved' }, u));
      }
      useBuilt(mine); CUR = { post, slide: at }; markClean();
      toast(targets.length + ' other slide' + (targets.length === 1 ? '' : 's') + ' updated with this design');
    } finally { busy = false; cover.classList.remove('show'); }
  }
  EMBED_API = { restyle, carousel: () => CUR && CUR.slide != null && CUR.post.format === 'carousel' ? { total: (CUR.post.slides || []).length, after: (CUR.post.slides || []).length - 1 - CUR.slide } : null };
  async function handle(msg){
    const post = msg.post;
    if (['generate', 'batch', 'slides'].includes(msg.type)) { await tplLoad(); varietyContext(msg); if (varietyOn()) await loadGallery(); }
    switch (msg.type) {
      case 'flush': {
        await flush();
        tell({ type:'flushed' });
        break;
      }
      case 'open': {
        await flush();
        const how = await open(post, msg.slide);
        CUR = { post, slide: msg.slide }; markClean();
        // a graphic made for the other business takes this post's: it counts as a change, so it saves
        if (syncBrand(post)) render();
        tell({ type:'opened', postId: post.id, slide: msg.slide, how });
        break;
      }
      case 'generate': {
        if (!STUDIO.specsFor) throw new Error('This studio can\u2019t build graphics on its own yet. Design it here, then save.');
        await flush(); CUR = null;              // finish saving what's there before replacing it
        hideWelcome(); useStyle(msg.style, post);
        let plan = null, aiNote = '';
        if (msg.ai && canAI()) { try { plan = await aiPlan(post, post.format === 'carousel' ? new Set() : (CTX.iso === post.iso ? CTX.offered : new Set())); } catch (err) { aiNote = String(err && err.message || err); } }
        if (post.format === 'carousel') {
          const { built, qa } = await carouselWithQA(post, plan, !!msg.ai);
          const saved = [];
          for (let k = 0; k < built.length; k++) { useBuilt(built[k]); const u = await upload(post, k); delete u.snap; saved.push(u); tell(Object.assign({ type:'saved' }, u)); }
          useBuilt(built[msg.slide || 0] || built[0]);
          CUR = { post, slide: msg.slide || 0 }; markClean();
          tell({ type:'options', postId: post.id, count: built.length, carousel: true, ai: !!(plan && plan.slides && plan.slides.length), aiError: aiNote,
                 qa: qa && { checked: qa.checked, fixed: qa.fixed, failed: qa.failed, note: qa.note || '' } });
        } else {
          // three options in the studio's Options panel, the first one on the canvas
          if (CTX.iso !== post.iso) { CTX.iso = post.iso; CTX.offered = new Set(); }
          // the art director's options first, then the studio's own to make three
          const fromAI = plan ? varietySpread((plan.options || []).map(o => STUDIO.specFromAI(o, postLike(post))).filter(Boolean)) : [];
          const all = varietyOnly(preferFresh(fromAI.concat(STUDIO.specsFor(postLike(post), CTX.offered)), post.iso, post.id), post, fromAI.length > 0);
          const specs = all.slice(0, 3);
          assignFrames(specs);
          // "all": one option in each look, to compare them on the same post
          if (msg.style === 'all' && STUDIO.styles) specs.forEach((sp, k) => { sp.style = STUDIO.styles[k % STUDIO.styles.length]; });
          if (STUDIO.optionLabel) specs.forEach(sp => { sp.label = STUDIO.optionLabel(sp); });
          const { built, qa } = await staticWithQA(post, specs, all.slice(3), !!msg.ai, CTX.offered);
          CTX.options = built;
          currentDraftId = null; applyOption(0, false); renderOptions();
          // the first option counts as a change, so it saves itself unless another is picked
          CUR = { post, slide: null }; cleanSnap = seenSnap = ''; changedAt = 0;
          tell({ type:'options', postId: post.id, count: CTX.options.length, ai: fromAI.length, aiError: aiNote,
                 qa: qa && { checked: qa.checked, fixed: qa.fixed, failed: qa.failed, note: qa.note || '' } });
        }
        break;
      }
      case 'save': {
        if (saveP) await saveP;
        CUR = { post, slide: msg.slide };
        const out = await upload(post, msg.slide);
        cleanSnap = seenSnap = out.snap; delete out.snap;
        tell(Object.assign({ type:'saved', manual: true }, out));
        break;
      }
      // Graphics for some of a carousel's slides only (a slide that was added, or left empty).
      // They match a slide that already has a design: same layout, border and colours, with the
      // slide's own words and a photo the other slides don't use.
      case 'slides': {
        if (!STUDIO.specsFor) throw new Error('This studio can\u2019t build graphics on its own yet.');
        await flush(); CUR = null; hideWelcome();
        const only = (msg.only || []).filter(k => post.slides && post.slides[k]);
        const sgs = post.slideGraphics || [];
        const offered = new Set();
        sgs.forEach((sg, i) => { if (!sg || !sg.design || !sg.design.state || only.includes(i)) return;
          (sg.design.state.els || []).forEach(e => { if (e.type === 'image' && e.libId) offered.add(e.libId); });
          if (sg.design.src && sg.design.src.id) offered.add(sg.design.src.id); });
        const t = sgs.findIndex((sg, i) => sg && sg.design && sg.design.state && !only.includes(i));
        if (t < 0) {
          let plan = null;
          useStyle(msg.style, post);
          if (msg.ai && canAI()) { try { plan = await aiPlan(post, offered); } catch {} }
          const { built } = await carouselWithQA(post, plan, !!msg.ai);
          for (const k of only) if (built[k]) { useBuilt(built[k]); const u = await upload(post, k); delete u.snap; tell(Object.assign({ type:'saved' }, u)); }
        } else {
          for (const k of only) {
            await loadDesign(sgs[t].design);
            const h = byId('headline'); if (h) h.text = postLike(post, k).hook || '';
            layout();
            const ph = freshPhoto(post, k, offered);
            if (ph) { offered.add(ph.id); await swapPhoto(ph); }
            useBuilt(capture('Slide ' + (k + 1), ph ? [ph.id] : []));
            const u = await upload(post, k); delete u.snap; tell(Object.assign({ type:'saved' }, u));
          }
        }
        tell({ type:'batchDone', postId: post.id });
        break;
      }
      case 'batch': {
        if (!STUDIO.specsFor) throw new Error('This studio can’t build graphics on its own yet.');
        const offered = new Set(), order = frameOrder();
        for (let i = 0; i < msg.posts.length; i++) {
          const p = msg.posts[i];
          tell({ type:'progress', postId: p.id, index: i, total: msg.posts.length });
          useStyle(msg.style, p);
          try { await makeAndSave(p, offered, i, order, msg.ai); }
          catch (err) { tell({ type:'failed', postId: p.id, error: String(err && err.message || err) }); }
        }
        tell({ type:'batchDone' });
        break;
      }
    }
  }
  // Requests run one at a time, in order. Two slides opened in quick succession would otherwise
  // load at once, and the slower one (often the first) would land on the canvas last, under
  // the slide that's highlighted, and could then be autosaved into the wrong slide. An open
  // that's been overtaken by a newer one is skipped.
  let queue = Promise.resolve(), openSeq = 0;
  async function run(msg){
    busy = true; cover.classList.add('show'); coverText(msg.type === 'generate' ? 'Building the graphic\u2026' : msg.type === 'batch' || msg.type === 'slides' ? 'Building graphics\u2026' : 'Loading\u2026');
    try { await handle(msg); }
    catch (err) { console.error(err); tell({ type:'error', request: msg.type, postId: msg.post && msg.post.id, error: String(err && err.message || err) }); }
    finally { busy = false; cover.classList.remove('show'); opened(); }
  }
  window.addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || e.data.from !== 'dashboard') return;
    const msg = e.data;
    // the team changed the photo library: load it again, whatever else is going on
    if (msg.type === 'library') { if (typeof loadLibrary === 'function') loadLibrary(); return; }
    // the gallery's repeat count started over (gallery.js loads it again)
    if (msg.type === 'gallery') return;
    if (msg.type === 'open') { const mine = ++openSeq; queue = queue.then(() => mine === openSeq ? run(msg) : null); }
    else { if (msg.type === 'generate' || msg.type === 'batch' || msg.type === 'slides') openSeq++; queue = queue.then(() => run(msg)); }
  });

  // Say hello once start-up is done (fonts, photo library, the saved session).
  const ready = () => { hideWelcome(); tell({ type:'ready', canGenerate: !!STUDIO.specsFor, slug: STUDIO.slug }); };
  if (window.__studioReady) ready(); else window.addEventListener('studio-ready', ready, { once:true });
})();
