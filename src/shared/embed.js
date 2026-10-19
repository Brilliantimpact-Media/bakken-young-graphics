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
    hideWelcome(); currentDraftId = null;
    syncControls(); renderInspector(); renderResults(); renderQuickFields(); fitCanvas();
    return true;
  }
  const designOf = (post, slide) => slide != null ? (post.slideGraphics && post.slideGraphics[slide] || {}).design : post.design;

  // Put the post on the canvas: its saved design if it has one, otherwise its headline.
  async function open(post, slide){
    hideWelcome();
    if (await loadDesign(designOf(post, slide))) return 'design';
    const p = postLike(post, slide);
    if (p.hook) {
      if (STUDIO.applyHeadline) STUDIO.applyHeadline(p.hook);
      else { layout(); const el = byId('headline'); if (el) el.text = p.hook; }
      renderQuickFields(); syncControls(); renderInspector(); render();
    }
    return 'headline';
  }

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
  async function buildCarousel(post){
    const slides = (post.slides && post.slides.length) ? post.slides : [{ title: post.hook || post.title || '', text: '' }];
    const offered = new Set(), built = [];
    const specs0 = STUDIO.specsFor(postLike(post, 0), offered);
    const base = Object.assign({}, specs0.find(s => s.template === 'headline') || specs0.find(s => s.photo) || specs0[0]);
    if (!base.frame) { const order = frameOrder(); if (order.length) base.frame = order[0]; }
    const first = await STUDIO.buildOption(base);
    first.photos.forEach(id => offered.add(id));
    built.push(first);
    for (let i = 1; i < slides.length; i++) {
      Object.assign(S, clone(first.state)); S.sel = null; IMG.bg = first.bg; IMG.src = first.src ? clone(first.src) : null;
      const el = byId('headline'); if (el) el.text = slides[i].title || '';
      layout();
      const ph = firstPhoto(STUDIO.specsFor(postLike(post, i), offered));
      if (ph) { offered.add(ph.id); await swapPhoto(ph); }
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
      filename: STUDIO.filePrefix + '_' + post.iso + (slide != null ? '_slide' + (slide + 1) : '') + '_' + Date.now().toString(36) + '.png',
      png: await blobToBase64(blob) }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'The graphic couldn’t be saved');
    return { postId: post.id, slide, graphic: { id: j.id, url: j.url, savedAt: new Date().toISOString() },
             design: { state: JSON.parse(snapshot()), src: storableSrc(IMG.src) } };
  }

  // One post's graphic(s), saved: the first option for a static post, every slide for a carousel.
  async function makeAndSave(post, offered, i, order){
    if (post.format === 'carousel') {
      const built = await buildCarousel(post);
      const out = [];
      for (let k = 0; k < built.length; k++) { useBuilt(built[k]); out.push(await upload(post, k)); tell(Object.assign({ type:'saved' }, out[k])); }
      return out;
    }
    const specs = STUDIO.specsFor(postLike(post), offered);
    if (!specs.length) throw new Error('No layout fits this post yet');
    const s = Object.assign({}, specs[i % Math.min(3, specs.length)]);
    if (!s.frame && order.length) s.frame = order[i % order.length];
    const b = await STUDIO.buildOption(s);
    b.photos.forEach(id => offered.add(id));
    useBuilt(b);
    const saved = await upload(post, null);
    tell(Object.assign({ type:'saved' }, saved));
    return [saved];
  }

  // ---------- requests from the dashboard ----------
  let busy = false;
  async function handle(msg){
    const post = msg.post;
    switch (msg.type) {
      case 'open': {
        const how = await open(post, msg.slide);
        tell({ type:'opened', postId: post.id, slide: msg.slide, how });
        break;
      }
      case 'generate': {
        if (!STUDIO.specsFor) throw new Error('This studio can’t build graphics on its own yet. Design it here, then save.');
        hideWelcome();
        if (post.format === 'carousel') {
          const built = await buildCarousel(post);
          const saved = [];
          for (let k = 0; k < built.length; k++) { useBuilt(built[k]); saved.push(await upload(post, k)); tell(Object.assign({ type:'saved' }, saved[k])); }
          useBuilt(built[msg.slide || 0] || built[0]);
          tell({ type:'options', postId: post.id, count: built.length, carousel: true });
        } else {
          // three options in the studio's Options panel, the first one on the canvas
          if (CTX.iso !== post.iso) { CTX.iso = post.iso; CTX.offered = new Set(); }
          const specs = STUDIO.specsFor(postLike(post), CTX.offered);
          assignFrames(specs.slice(0, 3));
          CTX.options = [];
          for (const o of specs.slice(0, 3)) { const b = await STUDIO.buildOption(o); b.photos.forEach(id => CTX.offered.add(id)); CTX.options.push(b); }
          currentDraftId = null; applyOption(0, false); renderOptions();
          tell({ type:'options', postId: post.id, count: CTX.options.length });
        }
        break;
      }
      case 'save': {
        tell(Object.assign({ type:'saved', manual: true }, await upload(post, msg.slide)));
        break;
      }
      case 'batch': {
        if (!STUDIO.specsFor) throw new Error('This studio can’t build graphics on its own yet.');
        const offered = new Set(), order = frameOrder();
        for (let i = 0; i < msg.posts.length; i++) {
          const p = msg.posts[i];
          tell({ type:'progress', postId: p.id, index: i, total: msg.posts.length });
          try { await makeAndSave(p, offered, i, order); }
          catch (err) { tell({ type:'failed', postId: p.id, error: String(err && err.message || err) }); }
        }
        tell({ type:'batchDone' });
        break;
      }
    }
  }
  window.addEventListener('message', async e => {
    if (e.origin !== location.origin || !e.data || e.data.from !== 'dashboard') return;
    if (busy && e.data.type !== 'open') { tell({ type:'error', request: e.data.type, error:'Still working on the last request' }); return; }
    busy = true; $('#loading').classList.add('show');
    try { await handle(e.data); }
    catch (err) { console.error(err); tell({ type:'error', request: e.data.type, postId: e.data.post && e.data.post.id, error: String(err && err.message || err) }); }
    finally { busy = false; $('#loading').classList.remove('show'); $('#loading').textContent = 'Loading photo…'; }
  });

  // Say hello once start-up is done (fonts, photo library, the saved session).
  const ready = () => { hideWelcome(); tell({ type:'ready', canGenerate: !!STUDIO.specsFor, slug: STUDIO.slug }); };
  if (window.__studioReady) ready(); else window.addEventListener('studio-ready', ready, { once:true });
})();
