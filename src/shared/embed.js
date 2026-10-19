// ---------- inside the calendar dashboard (shared) ----------
// Opened with ?embed=1, the studio is the graphic workspace for one post in the app's calendar
// dashboard: the dashboard owns the post and its month, and the studio does what it already does
// (build, edit and render graphics) on request. Nothing here saves the month; each finished
// graphic is uploaded and handed back to the dashboard, which attaches it to the post.
//
// Messages from the dashboard:   open · generate · save · batch
// Messages back:                 ready · opened · options · saved · progress · failed · batchDone · error
const EMBED = new URLSearchParams(location.search).get('embed') === '1';

(() => {
  if (!EMBED) return;
  document.documentElement.classList.add('embed');
  const tell = msg => window.parent.postMessage(Object.assign({ from: 'studio' }, msg), location.origin);
  // Each post gets its own canvas: the full studio's saved session isn't touched from here, so
  // nothing from one post (or from someone's own work in the studio) leaks onto another.
  persist = function(){};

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
    $('#loading').classList.add('show');
    try {
      if (d.src && d.src.kind === 'lib') IMG.bg = await libImage(d.src.url);
      await Promise.all(S.els.filter(e => e.type === 'image').map(e => libImage(e.src).catch(() => null)));
      if (S.bg.cells) await Promise.all(S.bg.cells.map(c => libImage(c.url).catch(() => null)));
    } finally { $('#loading').classList.remove('show'); }
    uniqueIds(); hideWelcome(); currentDraftId = null;
    syncControls(); renderInspector(); renderResults(); renderQuickFields(); fitCanvas();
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
      if (STUDIO.applyHeadline) STUDIO.applyHeadline(p.hook);
      else { layout(); const el = byId('headline'); if (el) el.text = p.hook; }
    } else layout();
    uniqueIds(); currentDraftId = null;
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
    if (!cands.length) throw new Error('No photos to choose from');
    $('#loading').textContent = 'Art direction\u2026';
    const imgs = await Promise.all(cands.map(thumbB64));
    const c = (window.BI_CLIENTS || []).find(x => x.slug === STUDIO.slug) || {};
    const r = await fetch('/api', { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body: JSON.stringify({
      action:'ai.design', client: STUDIO.name, clientFull: c.full || STUDIO.name,
      post: { title: post.title, bucket: post.bucket, format: post.format, hook: post.hook, noHead: !!post.noHead, description: post.description,
              notes: post.notes, photoIdea: post.photoIdea, post: post.post, slides: post.slides || [] },
      candidates: cands.map((ph, i) => ({ id: ph.id, tags: ph.tags.filter(t => !/^\d{4}-/.test(t)), image: imgs[i] })),
      templates: STUDIO.aiTemplates || ['headline'], frames: (STUDIO.frames || []).map(f => f.name) }) });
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
    else if (S.bg.kind === 'photo') { IMG.bg = im; IMG.src = Object.assign({ kind:'lib' }, ph); }
  }
  const firstPhoto = specs => (specs.find(s => s.photo) || {}).photo || null;

  // A carousel: every slide shares the first slide's layout, border and colours; each one gets
  // its own words and its own photo, so the set reads as one designed piece.
  async function buildCarousel(post, plan){
    const slides = (post.slides && post.slides.length) ? post.slides : [{ title: post.hook || post.title || '', text: '' }];
    const offered = new Set(), built = [];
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
      if (aiSlides) base.headline = headOf(0);
    }
    if (!base.frame) { const order = frameOrder(); if (order.length) base.frame = order[0]; }
    const first = await STUDIO.buildOption(base);
    first.photos.forEach(id => offered.add(id));
    built.push(first);
    for (let i = 1; i < slides.length; i++) {
      Object.assign(S, clone(first.state)); S.sel = null; IMG.bg = first.bg; IMG.src = first.src ? clone(first.src) : null;
      const el = byId('headline'); if (el) el.text = headOf(i);
      layout();
      const want = aiSlides && aiSlides[i] && libPhoto(aiSlides[i].photoId);
      const ph = want && !offered.has(want.id) ? want : firstPhoto(STUDIO.specsFor(postLike(post, i), offered));
      if (ph) { offered.add(ph.id); await swapPhoto(ph); }
      uniqueIds();
      built.push({ label: 'Slide ' + (i + 1), state: JSON.parse(snapshot()), bg: IMG.bg, src: IMG.src ? clone(IMG.src) : null, thumb: thumb(), photos: ph ? [ph.id] : [] });
    }
    return built;
  }

  function useBuilt(b){
    Object.assign(S, clone(b.state)); S.sel = null;
    IMG.bg = b.bg; IMG.src = b.src ? clone(b.src) : null;
    syncControls(); renderInspector(); renderResults(); renderQuickFields(); fitCanvas();
  }

  // Render what's on the canvas, upload it, and hand it back for the post (or one of its slides).
  async function upload(post, slide){
    await fontsReady();
    const blob = await renderBlob();
    const [y, m] = String(post.iso).split('-').map(Number);
    const r = await fetch('/api', { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body: JSON.stringify({
      action:'save', client: STUDIO.name, month: MONTHS[m - 1] + ' ' + y,
      // one file per post (or slide), replaced by each save, so autosaves don't pile up
      filename: STUDIO.filePrefix + '_' + post.iso + '_' + post.id + (slide != null ? '_slide' + (slide + 1) : '') + '.png',
      png: await blobToBase64(blob) }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'The graphic couldn’t be saved');
    return { postId: post.id, slide, graphic: { id: j.id, url: j.url + '?v=' + Date.now().toString(36), savedAt: new Date().toISOString() },
             design: { state: JSON.parse(snapshot()), src: storableSrc(IMG.src) } };
  }

  // One post's graphic(s), saved: the first option for a static post, every slide for a carousel.
  async function makeAndSave(post, offered, i, order, ai){
    let plan = null;
    if (ai && canAI()) { try { plan = await aiPlan(post, offered); } catch (err) { console.warn('art direction', err); } }
    if (post.format === 'carousel') {
      const built = await buildCarousel(post, plan);
      const out = [];
      for (let k = 0; k < built.length; k++) { useBuilt(built[k]); out.push(await upload(post, k)); tell(Object.assign({ type:'saved' }, out[k])); }
      return out;
    }
    const fromAI = plan ? (plan.options || []).map(o => STUDIO.specFromAI(o, postLike(post))).filter(Boolean) : [];
    const specs = fromAI.length ? fromAI : STUDIO.specsFor(postLike(post), offered);
    if (!specs.length) throw new Error('No layout fits this post yet');
    const s = Object.assign({}, fromAI.length ? specs[0] : specs[i % Math.min(3, specs.length)]);
    if (!s.frame && order.length) s.frame = order[i % order.length];
    const b = await STUDIO.buildOption(s);
    b.photos.forEach(id => offered.add(id));
    useBuilt(b);
    const saved = await upload(post, null);
    tell(Object.assign({ type:'saved' }, saved));
    return [saved];
  }

  // ---------- autosave ----------
  // The post (or slide) on the canvas saves itself a couple of seconds after the last change,
  // and before anything else replaces it on the canvas (another slide, another post, closing).
  let CUR = null, cleanSnap = null, seenSnap = null, changedAt = 0, saving = false;
  const markClean = () => { cleanSnap = seenSnap = snapshot(); };
  async function autosave(){
    if (!CUR || saving) return;
    saving = true;
    try { const out = await upload(CUR.post, CUR.slide); markClean(); tell(Object.assign({ type:'saved', auto: true }, out)); }
    catch (err) { tell({ type:'error', request:'autosave', postId: CUR.post.id, error: String(err && err.message || err) }); }
    finally { saving = false; }
  }
  async function flush(){ if (CUR && cleanSnap != null && snapshot() !== cleanSnap) await autosave(); }
  setInterval(() => {
    if (!CUR || busy || saving || cleanSnap == null) return;
    const now = snapshot();
    if (now === cleanSnap) return;
    if (now !== seenSnap) { if (seenSnap === cleanSnap) tell({ type:'dirty', postId: CUR.post.id }); seenSnap = now; changedAt = Date.now(); return; }
    if (Date.now() - changedAt >= 2000) autosave();
  }, 600);

  // ---------- requests from the dashboard ----------
  let busy = false;
  async function handle(msg){
    const post = msg.post;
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
        tell({ type:'opened', postId: post.id, slide: msg.slide, how });
        break;
      }
      case 'generate': {
        if (!STUDIO.specsFor) throw new Error('This studio can’t build graphics on its own yet. Design it here, then save.');
        hideWelcome();
        let plan = null, aiNote = '';
        if (msg.ai && canAI()) { try { plan = await aiPlan(post, post.format === 'carousel' ? new Set() : (CTX.iso === post.iso ? CTX.offered : new Set())); } catch (err) { aiNote = String(err && err.message || err); } }
        if (post.format === 'carousel') {
          const built = await buildCarousel(post, plan);
          const saved = [];
          for (let k = 0; k < built.length; k++) { useBuilt(built[k]); saved.push(await upload(post, k)); tell(Object.assign({ type:'saved' }, saved[k])); }
          useBuilt(built[msg.slide || 0] || built[0]);
          CUR = { post, slide: msg.slide || 0 }; markClean();
          tell({ type:'options', postId: post.id, count: built.length, carousel: true, ai: !!(plan && plan.slides && plan.slides.length), aiError: aiNote });
        } else {
          // three options in the studio's Options panel, the first one on the canvas
          if (CTX.iso !== post.iso) { CTX.iso = post.iso; CTX.offered = new Set(); }
          // the art director's options first, then the studio's own to make three
          const fromAI = plan ? (plan.options || []).map(o => STUDIO.specFromAI(o, postLike(post))).filter(Boolean) : [];
          const specs = fromAI.concat(STUDIO.specsFor(postLike(post), CTX.offered)).slice(0, 3);
          assignFrames(specs);
          CTX.options = [];
          for (const o of specs) { const b = await STUDIO.buildOption(o); b.photos.forEach(id => CTX.offered.add(id)); uniqueIds(); b.state = JSON.parse(snapshot()); CTX.options.push(b); }
          currentDraftId = null; applyOption(0, false); renderOptions();
          // the first option counts as a change, so it saves itself unless another is picked
          CUR = { post, slide: null }; cleanSnap = seenSnap = ''; changedAt = 0;
          tell({ type:'options', postId: post.id, count: CTX.options.length, ai: fromAI.length, aiError: aiNote });
        }
        break;
      }
      case 'save': {
        CUR = { post, slide: msg.slide };
        tell(Object.assign({ type:'saved', manual: true }, await upload(post, msg.slide)));
        markClean();
        break;
      }
      case 'batch': {
        if (!STUDIO.specsFor) throw new Error('This studio can’t build graphics on its own yet.');
        const offered = new Set(), order = frameOrder();
        for (let i = 0; i < msg.posts.length; i++) {
          const p = msg.posts[i];
          tell({ type:'progress', postId: p.id, index: i, total: msg.posts.length });
          try { await makeAndSave(p, offered, i, order, msg.ai); }
          catch (err) { tell({ type:'failed', postId: p.id, error: String(err && err.message || err) }); }
        }
        tell({ type:'batchDone' });
        break;
      }
    }
  }
  window.addEventListener('message', async e => {
    if (e.origin !== location.origin || !e.data || e.data.from !== 'dashboard') return;
    if (busy && e.data.type !== 'open' && e.data.type !== 'flush') { tell({ type:'error', request: e.data.type, error:'Still working on the last request' }); return; }
    busy = true; $('#loading').classList.add('show');
    try { await handle(e.data); }
    catch (err) { console.error(err); tell({ type:'error', request: e.data.type, postId: e.data.post && e.data.post.id, error: String(err && err.message || err) }); }
    finally { busy = false; $('#loading').classList.remove('show'); $('#loading').textContent = 'Loading photo…'; }
  });

  // Say hello once start-up is done (fonts, photo library, the saved session).
  const ready = () => { hideWelcome(); tell({ type:'ready', canGenerate: !!STUDIO.specsFor, slug: STUDIO.slug }); };
  if (window.__studioReady) ready(); else window.addEventListener('studio-ready', ready, { once:true });
})();
